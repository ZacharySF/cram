//! Day-by-day study plan. See docs/architecture.md § "Planner".

use std::cmp::Reverse;
use std::collections::HashMap;

use crate::fsrs::{self, Params};
use crate::graph::{order_by, topo_order, unit_states};
use crate::{
    Clock, CourseView, DayOverride, HOUR, Memory, Ms, Phase, Plan, PlanDay, PlanFit, PlanItem, PlanItemKind, Rating,
    ReviewLog, Unit, UnitState, UnitStatus, day_string, weekday,
};

const OPEN_DAYS: i64 = 14;
const MOCK_MINUTES: u16 = 45;
const CONSOLIDATE_MINUTES: u16 = 30;
const CHECKPOINT_MINUTES: u16 = 10;
const DEFAULT_LEARN_MINUTES: u16 = 45;
/// Cards assumed for a unit that has none yet.
const ESTIMATED_CARDS_PER_UNIT: u32 = 8;
const DEFAULT_REVIEW_SECONDS: f64 = 15.0;
/// Measured pace is used once this many reviews exist.
const MIN_LOGS_FOR_PACE: usize = 30;
/// A single review longer than this counts as this (an idle tab, not thinking).
const MAX_REVIEW_MS: u32 = 5 * 60_000;
/// No new learning on the last this many days before the exam.
const NO_NEW_LEARNING_DAYS: i64 = 2;
/// Learning chunks shorter than this are not worth starting.
const MIN_LEARN_CHUNK: i64 = 10;
/// Simulated reviews per card are bounded (a Good streak quickly outgrows any horizon).
const MAX_SIMULATED_REVIEWS: usize = 200;

/// Day-by-day plan from today to the exam (exam day included, marked), or a rolling 14 days without one.
/// See "Planner" in docs/architecture.md.
pub fn build(view: &CourseView, overrides: &[DayOverride], logs: &[ReviewLog], clock: Clock) -> Plan {
    let course = view.course;
    let settings = &course.settings;
    let now = clock.now;
    let today = clock.day_number(now);
    let exam_day = course.exam_at.map(|at| clock.day_number(at)).filter(|&d| d >= today);
    let last_day = exam_day.unwrap_or(today + OPEN_DAYS - 1);
    let n_days = (last_day - today + 1) as usize;
    let exam = exam_day.and(course.exam_at);
    let params = Params::new(settings.target_retention);
    let mut notes = Vec::new();

    let available: Vec<u16> = (0..n_days)
        .map(|i| {
            let n = today + i as i64;
            if Some(n) == exam_day {
                return 0;
            }
            let day = day_string(n);
            overrides.iter().find(|o| o.day == day).map_or(settings.daily_minutes[weekday(n)], |o| o.minutes)
        })
        .collect();

    // Rule 2: fixed slots.
    let mut fixed: Vec<Vec<PlanItem>> = vec![Vec::new(); n_days];
    let states = unit_states(view, clock);
    let state_of: HashMap<&str, &UnitState> = states.iter().map(|s| (s.unit_id.as_str(), s)).collect();
    let learn_last = match exam_day {
        Some(e) => e - NO_NEW_LEARNING_DAYS - 1,
        None => last_day,
    };
    if let Some(e) = exam_day {
        let days_before = i64::from(settings.mock_exam_days_before);
        let mock = e - days_before;
        if days_before > 0 && mock >= today {
            fixed[(mock - today) as usize].push(item(PlanItemKind::Mock, None, "Mock exam".into(), MOCK_MINUTES));
            notes.push(format!("Mock exam on {}, {} days before the exam.", day_string(mock), days_before));
        }
        if e > today {
            let title = consolidate_title(view.units, &states);
            fixed[(e - 1 - today) as usize].push(item(PlanItemKind::Consolidate, None, title, CONSOLIDATE_MINUTES));
            notes.push(format!(
                "{} is a light consolidation day; no new learning in the last {NO_NEW_LEARNING_DAYS} days before the exam.",
                day_string(e - 1)
            ));
        }
    } else if course.exam_at.is_some() {
        notes.push("The exam date has passed: this is a rolling 14-day plan.".into());
    } else {
        notes.push("No exam date set: this is a rolling 14-day plan.".into());
    }

    // Rule 3: review forecast for cards already being reviewed.
    let review_seconds = review_pace(logs, &mut notes);
    let horizon = Horizon { clock, today, last_day, exam_day, exam, params: &params };
    let mut reviews = vec![0u32; n_days];
    for card in view.cards.iter().filter(|c| !c.suspended && c.memory.phase != Phase::New) {
        horizon.simulate(card.memory, now.max(card.memory.due), fsrs::seed(&card.id), &mut reviews);
    }

    // Rule 4: learning, in topological order (units touched today first, so today's items stay visible).
    let touched_today = |u: &Unit| {
        u.started_at.is_some_and(|at| clock.day_number(at) == today)
            || u.mastered_at.is_some_and(|at| clock.day_number(at) == today)
    };
    let to_learn: Vec<Unit> = view
        .units
        .iter()
        .filter(|u| {
            let done = state_of
                .get(u.id.as_str())
                .is_some_and(|s| matches!(s.status, UnitStatus::Mastered | UnitStatus::Fading));
            !done || u.mastered_at.is_some_and(|at| clock.day_number(at) == today)
        })
        .cloned()
        .collect();
    let topo: HashMap<String, usize> =
        topo_order(view.units, view.prereqs).into_iter().enumerate().map(|(i, id)| (id, i)).collect();
    let topo_first = order_by(&to_learn, view.prereqs, |u| (!touched_today(u), topo[&u.id]));
    let packer = Packer {
        view,
        horizon: &horizon,
        available: &available,
        fixed: &fixed,
        review_seconds,
        learn_last,
        units: to_learn.iter().map(|u| (u.id.as_str(), u)).collect(),
    };
    let mut packed = packer.pack(&topo_first, reviews.clone());
    let mut fit = None;
    if !packed.dropped.is_empty() {
        // Rule 5: does not fit. Re-pack with heavy units first so the dropped ones are the low-weight ones.
        let weight_first = order_by(&to_learn, view.prereqs, |u| (!touched_today(u), Reverse(u.weight), topo[&u.id]));
        packed = packer.pack(&weight_first, reviews);
        let short_minutes: u32 = packed
            .dropped
            .iter()
            .map(|id| u32::from(learn_minutes(packer.units[id.as_str()]) + CHECKPOINT_MINUTES))
            .sum();
        let titles: Vec<&str> = packed.dropped.iter().map(|id| packer.units[id.as_str()].title.as_str()).collect();
        notes.push(format!(
            "Not enough time: {} ({}) do not fit before {}; about {short_minutes} more minutes are needed. \
             Lower-weight units were moved last.",
            plural(titles.len(), "unit"),
            titles.join(", "),
            day_string(learn_last.max(today)),
        ));
        fit = Some(PlanFit::Over { short_minutes });
    } else if let Some(last) = packed.slots.iter().map(|&(d, _)| d).max() {
        notes.push(format!(
            "All {} are learned by {}.",
            plural(to_learn.len(), "unit"),
            day_string(today + last as i64)
        ));
    } else if !view.units.is_empty() {
        notes.push("Every unit is mastered: the plan is reviews only.".into());
    }

    // Rule 6: done flags for today.
    let nothing_due = !view.cards.iter().any(|c| !c.suspended && c.memory.phase != Phase::New && c.memory.due <= now);
    let started_today = |id: &str| {
        packer.units.get(id).is_some_and(|u| u.started_at.is_some_and(|at| clock.day_number(at) == today))
            && state_of.get(id).is_some_and(|s| s.status != UnitStatus::Locked)
    };
    let passed_today =
        |id: &str| view.checkpoints.iter().any(|r| r.unit_id == id && r.passed && clock.day_number(r.at) == today);

    let mut days: Vec<PlanDay> = (0..n_days)
        .map(|i| PlanDay {
            day: day_string(today + i as i64),
            available: available[i],
            items: Vec::new(),
            is_exam_day: Some(today + i as i64) == exam_day,
        })
        .collect();
    for (i, day) in days.iter_mut().enumerate() {
        if packed.reviews[i] > 0 {
            let minutes = review_minutes(packed.reviews[i], review_seconds) as u16;
            let mut review = item(
                PlanItemKind::Review,
                None,
                format!("Review {}", plural(packed.reviews[i] as usize, "card")),
                minutes,
            );
            review.done = i == 0 && nothing_due;
            day.items.push(review);
        }
    }
    for (i, mut slot) in packed.slots {
        if i == 0 {
            let id = slot.unit_id.as_deref().unwrap_or_default();
            slot.done = match slot.kind {
                PlanItemKind::Learn => started_today(id),
                PlanItemKind::Checkpoint => passed_today(id),
                _ => false,
            };
        }
        days[i].items.push(slot);
    }
    for (day, fixed) in days.iter_mut().zip(fixed) {
        day.items.extend(fixed);
        if day.items.is_empty() && day.available == 0 && !day.is_exam_day {
            day.items.push(item(PlanItemKind::Rest, None, "Rest".into(), 0));
        }
    }

    let fit = fit.unwrap_or_else(|| {
        if exam_day.is_none() {
            return PlanFit::Open;
        }
        let total: u32 = days.iter().map(|d| u32::from(d.available)).sum();
        let used: u32 = days.iter().flat_map(|d| &d.items).map(|it| u32::from(it.minutes)).sum();
        if used > 0 && f64::from(used) >= 0.85 * f64::from(total) { PlanFit::Tight } else { PlanFit::Comfortable }
    });

    Plan { course_id: course.id.clone(), generated_at: now, days, fit, notes }
}

fn item(kind: PlanItemKind, unit_id: Option<String>, title: String, minutes: u16) -> PlanItem {
    PlanItem { kind, unit_id, title, minutes, done: false }
}

fn plural(n: usize, word: &str) -> String {
    if n == 1 { format!("1 {word}") } else { format!("{n} {word}s") }
}

fn learn_minutes(unit: &Unit) -> u16 {
    if unit.est_minutes == 0 { DEFAULT_LEARN_MINUTES } else { unit.est_minutes }
}

fn review_minutes(count: u32, seconds: f64) -> i64 {
    (f64::from(count) * seconds / 60.0).ceil() as i64
}

/// Seconds per review: measured from logs when there are enough, else 15 s.
fn review_pace(logs: &[ReviewLog], notes: &mut Vec<String>) -> f64 {
    if logs.len() < MIN_LOGS_FOR_PACE {
        return DEFAULT_REVIEW_SECONDS;
    }
    let total_ms: u64 = logs.iter().map(|l| u64::from(l.elapsed_ms.min(MAX_REVIEW_MS))).sum();
    let seconds = (total_ms as f64 / logs.len() as f64 / 1000.0).max(1.0);
    notes.push(format!("Reviews are estimated at {seconds:.0} s per card from your last {} reviews.", logs.len()));
    seconds
}

/// Fading units first, then the weakest by mastery; at most three.
fn consolidate_title(units: &[Unit], states: &[UnitState]) -> String {
    let title: HashMap<&str, &str> = units.iter().map(|u| (u.id.as_str(), u.title.as_str())).collect();
    let mut weak: Vec<&UnitState> = states.iter().filter(|s| s.status != UnitStatus::Locked).collect();
    weak.sort_by(|a, b| {
        (b.status == UnitStatus::Fading)
            .cmp(&(a.status == UnitStatus::Fading))
            .then(a.mastery.total_cmp(&b.mastery))
            .then(a.unit_id.cmp(&b.unit_id))
    });
    let names: Vec<&str> = weak.iter().take(3).filter_map(|s| title.get(s.unit_id.as_str()).copied()).collect();
    if names.is_empty() { "Consolidate: light review".into() } else { format!("Consolidate: {}", names.join(", ")) }
}

/// The planning window and how reviews are simulated within it.
struct Horizon<'a> {
    clock: Clock,
    today: i64,
    last_day: i64,
    exam_day: Option<i64>,
    exam: Option<Ms>,
    params: &'a Params,
}

impl Horizon<'_> {
    /// Counts the reviews of one card, graded Good every time, from `first` on (exam day excluded).
    fn simulate(&self, mut mem: Memory, first: Ms, seed: u64, reviews: &mut [u32]) {
        let mut at = first;
        for _ in 0..MAX_SIMULATED_REVIEWS {
            let day = self.clock.day_number(at).max(self.today);
            if day > self.last_day || self.exam_day.is_some_and(|e| day >= e) {
                return;
            }
            reviews[(day - self.today) as usize] += 1;
            mem = fsrs::review(&mem, Rating::Good, at, self.params, self.exam, seed);
            at = mem.due.max(at);
        }
    }
}

struct Packer<'a> {
    view: &'a CourseView<'a>,
    horizon: &'a Horizon<'a>,
    available: &'a [u16],
    fixed: &'a [Vec<PlanItem>],
    review_seconds: f64,
    learn_last: i64,
    units: HashMap<&'a str, &'a Unit>,
}

struct Packed {
    /// (day index, item) in placement order.
    slots: Vec<(usize, PlanItem)>,
    /// Review counts per day index, including cards of units planned here.
    reviews: Vec<u32>,
    dropped: Vec<String>,
}

impl Packer<'_> {
    /// Greedy packing in `order`. A unit starts no earlier than the previous unit and than its prerequisites'
    /// checkpoints, and splits across days when longer than a day's room; units that cannot finish (with their
    /// checkpoint) inside the learning window are dropped, as are units depending on dropped ones.
    fn pack(&self, order: &[String], mut reviews: Vec<u32>) -> Packed {
        let h = self.horizon;
        let n_days = self.available.len();
        let fixed_minutes: Vec<i64> =
            self.fixed.iter().map(|items| items.iter().map(|it| i64::from(it.minutes)).sum()).collect();
        let mut learn_used = vec![0i64; n_days];
        let room = |d: usize, reviews: &[u32], learn_used: &[i64]| {
            i64::from(self.available[d])
                - fixed_minutes[d]
                - review_minutes(reviews[d], self.review_seconds)
                - learn_used[d]
        };
        let learn_last_idx = self.learn_last - h.today;
        let checkpoint_last_idx = h.exam_day.map_or(n_days as i64 - 1, |e| e - 1 - h.today);

        let mut slots = Vec::new();
        let mut dropped = Vec::new();
        let mut checkpoint_day: HashMap<&str, usize> = HashMap::new();
        let mut cursor = 0usize;

        for id in order {
            let unit = self.units[id.as_str()];
            let prereqs: Vec<&str> = self
                .view
                .prereqs
                .iter()
                .filter(|p| p.to == unit.id && self.units.contains_key(p.from.as_str()))
                .map(|p| p.from.as_str())
                .collect();
            // A prerequisite still to learn that did not fit blocks this unit too.
            let blocked = prereqs.iter().any(|p| !checkpoint_day.contains_key(p));
            let earliest = prereqs.iter().filter_map(|p| checkpoint_day.get(p)).max().copied().unwrap_or(0);

            let total = i64::from(learn_minutes(unit));
            let mut remaining = total;
            let mut parts: Vec<(usize, i64)> = Vec::new();
            let mut d = cursor.max(earliest);
            while !blocked && remaining > 0 && (d as i64) <= learn_last_idx {
                let r = room(d, &reviews, &learn_used);
                if r >= remaining.min(MIN_LEARN_CHUNK) {
                    let take = r.min(remaining);
                    parts.push((d, take));
                    learn_used[d] += take;
                    remaining -= take;
                }
                if remaining > 0 {
                    d += 1;
                }
            }
            let checkpoint = if remaining == 0 && !blocked {
                let last = parts.last().map_or(d, |&(day, _)| day);
                (last..n_days)
                    .take_while(|&c| (c as i64) <= checkpoint_last_idx)
                    .find(|&c| room(c, &reviews, &learn_used) >= i64::from(CHECKPOINT_MINUTES))
            } else {
                None
            };
            let Some(ck) = checkpoint else {
                for &(day, take) in &parts {
                    learn_used[day] -= take;
                }
                dropped.push(unit.id.clone());
                continue;
            };
            learn_used[ck] += i64::from(CHECKPOINT_MINUTES);

            let n = parts.len();
            for (i, &(day, take)) in parts.iter().enumerate() {
                let title = if n > 1 {
                    format!("Learn: {} ({}/{n})", unit.title, i + 1)
                } else {
                    format!("Learn: {}", unit.title)
                };
                slots.push((day, item(PlanItemKind::Learn, Some(unit.id.clone()), title, take as u16)));
            }
            slots.push((
                ck,
                item(
                    PlanItemKind::Checkpoint,
                    Some(unit.id.clone()),
                    format!("Checkpoint: {}", unit.title),
                    CHECKPOINT_MINUTES,
                ),
            ));
            checkpoint_day.insert(unit.id.as_str(), ck);
            let last_learn = parts.last().map_or(cursor, |&(day, _)| day);
            cursor = last_learn;

            // Its cards enter review on the last learning day.
            let start = if last_learn == 0 {
                h.clock.now
            } else {
                h.clock.start_of_day_number(h.today + last_learn as i64) + 18 * HOUR
            };
            let unit_cards: Vec<_> = self.view.cards.iter().filter(|c| c.unit_id == unit.id && !c.suspended).collect();
            let new_cards = if unit_cards.is_empty() {
                ESTIMATED_CARDS_PER_UNIT
            } else {
                unit_cards.iter().filter(|c| c.memory.phase == Phase::New).count() as u32
            };
            for i in 0..new_cards {
                let seed = fsrs::seed(&format!("{}#{i}", unit.id));
                h.simulate(fsrs::new_memory(start), start, seed, &mut reviews);
            }
        }
        Packed { slots, reviews, dropped }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::testutil::*;
    use crate::{CheckpointResult, Course, DAY, Prereq};

    fn plan(course: &Course, units: &[Unit], prereqs: &[Prereq], cards: &[crate::Card]) -> Plan {
        let view = CourseView { course, units, prereqs, cards, checkpoints: &[] };
        build(&view, &[], &[], clock())
    }

    fn learn_days(p: &Plan, id: &str) -> Vec<usize> {
        p.days
            .iter()
            .enumerate()
            .filter(|(_, d)| {
                d.items.iter().any(|it| it.kind == PlanItemKind::Learn && it.unit_id.as_deref() == Some(id))
            })
            .map(|(i, _)| i)
            .collect()
    }

    fn day_of_kind(p: &Plan, kind: PlanItemKind, id: Option<&str>) -> Option<usize> {
        p.days.iter().position(|d| d.items.iter().any(|it| it.kind == kind && it.unit_id.as_deref() == id))
    }

    #[test]
    fn prerequisites_are_learned_first_and_fixed_slots_placed() {
        let exam_at = NOW + 20 * DAY - HOUR;
        let course = course(Some(exam_at));
        assert_eq!(clock().day_number(exam_at) - clock().day_number(NOW), 20);
        // Created in reverse so that creation order alone would get it wrong.
        let units = vec![
            Unit { est_minutes: 90, ..unit("c", "M", 3, NOW + 3) },
            unit("b", "M", 2, NOW + 2),
            unit("a", "M", 1, NOW + 1),
            unit("x", "M", 3, NOW),
        ];
        let prereqs = [edge("a", "b"), edge("b", "c")];
        let p = plan(&course, &units, &prereqs, &[]);

        assert_eq!(p.days.len(), 21);
        assert_eq!(p.days[0].day, "2026-12-07");
        let exam = p.days.last().unwrap();
        assert!(exam.is_exam_day && exam.available == 0 && exam.items.is_empty());
        assert!(p.days[..20].iter().all(|d| !d.is_exam_day));

        for (before, after) in [("a", "b"), ("b", "c")] {
            let before_last = *learn_days(&p, before).last().unwrap();
            let after_first = learn_days(&p, after)[0];
            assert!(before_last <= after_first, "{before} on {before_last}, {after} on {after_first}");
            let ck = day_of_kind(&p, PlanItemKind::Checkpoint, Some(before)).unwrap();
            assert!(ck <= after_first);
        }
        // 90 minutes on 60-minute days splits.
        let c_days = learn_days(&p, "c");
        assert_eq!(c_days.len(), 2);
        let c_titles: Vec<&str> = p
            .days
            .iter()
            .flat_map(|d| &d.items)
            .filter(|it| it.unit_id.as_deref() == Some("c") && it.kind == PlanItemKind::Learn)
            .map(|it| it.title.as_str())
            .collect();
        assert_eq!(c_titles, ["Learn: Unit c (1/2)", "Learn: Unit c (2/2)"]);
        let c_minutes: u16 = p
            .days
            .iter()
            .flat_map(|d| &d.items)
            .filter(|it| it.unit_id.as_deref() == Some("c") && it.kind == PlanItemKind::Learn)
            .map(|it| it.minutes)
            .sum();
        assert_eq!(c_minutes, 90);

        // Mock 3 days out, consolidate the day before, no learning in the last 2 days before the exam.
        assert_eq!(day_of_kind(&p, PlanItemKind::Mock, None), Some(17));
        assert_eq!(day_of_kind(&p, PlanItemKind::Consolidate, None), Some(19));
        for d in &p.days[18..] {
            assert!(d.items.iter().all(|it| it.kind != PlanItemKind::Learn));
        }
        // Cards of learned units are forecast for review (8 estimated per unit without cards).
        assert!(p.days.iter().flat_map(|d| &d.items).any(|it| it.kind == PlanItemKind::Review));
        assert!(matches!(p.fit, PlanFit::Comfortable | PlanFit::Tight));
        assert!(p.notes.iter().any(|n| n.contains("Mock exam on 2026-12-24")));
        // No day packs more learning than it has room for.
        for d in &p.days {
            let learn: u16 = d
                .items
                .iter()
                .filter(|it| matches!(it.kind, PlanItemKind::Learn | PlanItemKind::Checkpoint))
                .map(|it| it.minutes)
                .sum();
            assert!(learn <= d.available, "{}: {learn} > {}", d.day, d.available);
        }
        // Deterministic.
        assert_eq!(p, plan(&course, &units, &prereqs, &[]));
    }

    #[test]
    fn over_when_too_little_time_drops_low_weight() {
        let mut course = course(Some(NOW + 5 * DAY));
        course.settings.daily_minutes = [60; 7];
        course.settings.mock_exam_days_before = 0;
        // Learning window: days 0..=2 → 180 minutes. Five 45-minute units need 5 × 55 = 275. Module "A" (light
        // units) comes first in topological order, so only the weight-first re-pack keeps the heavy units.
        let units: Vec<Unit> = [("w1a", "A", 1), ("w3a", "B", 3), ("w1b", "A", 1), ("w3b", "B", 3), ("w2", "B", 2)]
            .iter()
            .enumerate()
            .map(|(i, &(id, module, w))| unit(id, module, w, NOW + i as i64))
            .collect();
        assert_eq!(topo_order(&units, &[])[..2], ["w1a", "w1b"]);
        let p = plan(&course, &units, &[], &[]);
        let PlanFit::Over { short_minutes } = p.fit else { panic!("expected Over, got {:?}", p.fit) };
        assert!(short_minutes >= 55, "{short_minutes}");
        for heavy in ["w3a", "w3b", "w2"] {
            assert!(!learn_days(&p, heavy).is_empty(), "{heavy} should be planned");
        }
        assert!(learn_days(&p, "w1a").is_empty() || learn_days(&p, "w1b").is_empty());
        let dropped = ["w1a", "w1b"].iter().filter(|id| learn_days(&p, id).is_empty()).count() as u32;
        assert_eq!(short_minutes, dropped * 55);
        assert!(p.notes.iter().any(|n| n.starts_with("Not enough time")));
    }

    #[test]
    fn open_without_exam_and_overrides() {
        let mut course = course(None);
        course.settings.daily_minutes = [60, 60, 60, 60, 60, 0, 0];
        // No units: weekends are rest days.
        let empty = CourseView { course: &course, units: &[], prereqs: &[], cards: &[], checkpoints: &[] };
        let overrides = [DayOverride { day: "2026-12-08".into(), minutes: 15 }];
        let p = build(&empty, &overrides, &[], clock());
        assert_eq!(p.fit, PlanFit::Open);
        assert_eq!(p.days.len(), 14);
        assert!(p.days.iter().all(|d| !d.is_exam_day));
        assert_eq!(p.days[1].available, 15);
        // 2026-12-12/13 are a weekend.
        for d in [5, 6, 12, 13] {
            assert_eq!(p.days[d].available, 0);
            assert_eq!(p.days[d].items.len(), 1);
            assert_eq!(p.days[d].items[0].kind, PlanItemKind::Rest);
        }
        assert!(p.days[0].items.is_empty());
        assert!(p.notes[0].contains("rolling 14-day"));

        let units = vec![Unit { est_minutes: 100, ..unit("a", "M", 2, NOW) }];
        let view = CourseView { units: &units, ..empty };
        let p = build(&view, &overrides, &[], clock());
        assert_eq!(p.fit, PlanFit::Open);
        // 60 today, then the 15-minute override day, then the rest.
        let minutes: Vec<u16> = p
            .days
            .iter()
            .flat_map(|d| &d.items)
            .filter(|it| it.kind == PlanItemKind::Learn)
            .map(|it| it.minutes)
            .collect();
        assert_eq!(learn_days(&p, "a"), [0, 1, 2]);
        assert_eq!(minutes.iter().sum::<u16>(), 100);
        assert_eq!(minutes[0], 60);
    }

    #[test]
    fn reviews_forecast_and_measured_pace() {
        let course = course(Some(NOW + 10 * DAY));
        let mut units = vec![unit("a", "M", 2, NOW)];
        units[0].mastered_at = Some(NOW - 5 * DAY);
        let cards: Vec<_> = (0..40).map(|i| reviewed_card(&format!("c{i}"), "a", 2.0, 3.0)).collect();
        let checkpoints = [CheckpointResult { unit_id: "a".into(), score: 0.9, passed: true, at: NOW - 5 * DAY }];
        let view =
            CourseView { course: &course, units: &units, prereqs: &[], cards: &cards, checkpoints: &checkpoints };
        let p = build(&view, &[], &[], clock());
        // All 40 are overdue: reviewed today at 15 s → 10 minutes; not done since they are due.
        let today = &p.days[0].items[0];
        assert_eq!(
            (today.kind, today.title.as_str(), today.minutes, today.done),
            (PlanItemKind::Review, "Review 40 cards", 10, false)
        );
        assert!(p.notes.iter().any(|n| n.contains("Every unit is mastered")));
        // Every card comes back at least once before the exam window closes.
        let total: u32 =
            p.days.iter().flat_map(|d| &d.items).filter(|it| it.kind == PlanItemKind::Review).count() as u32;
        assert!(total >= 2);

        let logs: Vec<ReviewLog> = (0..30)
            .map(|i| ReviewLog {
                id: format!("l{i}"),
                card_id: "c0".into(),
                unit_id: "a".into(),
                at: NOW - DAY,
                rating: Rating::Good,
                confidence: None,
                response: String::new(),
                predicted: 0.9,
                elapsed_ms: 30_000,
                confident_error: false,
            })
            .collect();
        let p = build(&view, &[], &logs, clock());
        assert_eq!(p.days[0].items[0].minutes, 20, "40 × 30 s");
    }

    #[test]
    fn todays_items_are_marked_done() {
        let course = course(Some(NOW + 15 * DAY));
        let mut units = vec![unit("a", "M", 2, NOW - DAY), unit("b", "M", 2, NOW)];
        units[0].started_at = Some(NOW - HOUR);
        units[0].mastered_at = Some(NOW);
        let checkpoints = [CheckpointResult { unit_id: "a".into(), score: 0.9, passed: true, at: NOW }];
        let view = CourseView {
            course: &course,
            units: &units,
            prereqs: &[edge("a", "b")],
            cards: &[],
            checkpoints: &checkpoints,
        };
        let p = build(&view, &[], &[], clock());
        let today = &p.days[0];
        let find = |kind, id: &str| {
            today.items.iter().find(|it| it.kind == kind && it.unit_id.as_deref() == Some(id)).unwrap()
        };
        assert!(find(PlanItemKind::Learn, "a").done);
        assert!(find(PlanItemKind::Checkpoint, "a").done);
        assert!(
            !p.days.iter().flat_map(|d| &d.items).filter(|it| it.unit_id.as_deref() == Some("b")).any(|it| it.done)
        );
        let review = today.items.iter().find(|it| it.kind == PlanItemKind::Review);
        assert!(review.is_none_or(|r| r.done), "nothing is due");
    }

    #[test]
    fn exam_too_close_is_over() {
        let course = course(Some(NOW + DAY));
        let units = vec![unit("a", "M", 2, NOW)];
        let p = plan(&course, &units, &[], &[]);
        assert_eq!(p.days.len(), 2);
        assert!(matches!(p.fit, PlanFit::Over { short_minutes: 55 }));
        assert_eq!(day_of_kind(&p, PlanItemKind::Consolidate, None), Some(0));
    }
}
