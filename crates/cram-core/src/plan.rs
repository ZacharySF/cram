//! Day-by-day study plan. See docs/architecture.md § "Planner".

use std::cmp::Reverse;
use std::collections::HashMap;

use crate::crunch;
use crate::fsrs::{self, Params};
use crate::graph::{known_unproven, order_by, topo_order, unit_states};
use crate::{
    Clock, CourseView, DayOverride, HOUR, Memory, Ms, Phase, Plan, PlanDay, PlanFit, PlanItem, PlanItemKind, Rating,
    ReviewLog, Unit, UnitState, UnitStatus, day_string, weekday,
};
use contract::{Familiarity, PlanMode, PrimingStatus};

const OPEN_DAYS: i64 = 14;
pub(crate) const MOCK_MINUTES: u16 = 45;
pub(crate) const CONSOLIDATE_MINUTES: u16 = 30;
const CHECKPOINT_MINUTES: u16 = 10;
const DEFAULT_LEARN_MINUTES: u16 = 45;
/// The "Find what you know" suggestion.
pub(crate) const PRIME_MINUTES: u16 = 10;
/// Prove it: this many minutes per Known unit, at least the minimum.
const PROVE_IT_MINUTES_PER_UNIT: u16 = 5;
const PROVE_IT_MIN_MINUTES: u16 = 10;
/// A Partial unit's refresher takes this share of the full learning time, at least the minimum.
const REFRESH_SHARE: f64 = 0.4;
const REFRESH_MIN_MINUTES: u16 = 10;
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

/// The plan from now to the exam. With 4+ nights and a plan that fits (or no exam date), the classic day-by-day
/// plan; otherwise the time-aware plan of docs/crunch.md. The time-aware fields are filled in every mode.
///
/// The course's options filter what is planned: with flashcards off, no card review of any kind (and no review
/// time); with the pretest off, no "Find what you know" or Prove it, and every unit is learned in full whatever its
/// prior says. Nothing is changed: turning an option back on plans as before.
pub fn build(view: &CourseView, overrides: &[DayOverride], logs: &[ReviewLog], clock: Clock) -> Plan {
    let settings = &view.course.settings;
    let unprimed: Vec<Unit>;
    let studied = view.studied();
    let view = if settings.pretest {
        studied
    } else {
        unprimed = view.units.iter().map(|u| Unit { prior: None, ..u.clone() }).collect();
        CourseView { units: &unprimed, ..studied }
    };
    let logs = if settings.flashcards { logs } else { &[] };
    let mut p = planned(&view, overrides, logs, clock);
    if !settings.flashcards {
        for day in &mut p.days {
            day.items.retain(|it| !reviews_cards(it.kind));
        }
    }
    p
}

fn planned(view: &CourseView, overrides: &[DayOverride], logs: &[ReviewLog], clock: Clock) -> Plan {
    let h = crunch::horizon(view.course, overrides, clock);
    if !matches!(h.mode, PlanMode::Full | PlanMode::Open) {
        return crunch::build(view, &h, logs, clock);
    }
    let mut p = classic(view, overrides, logs, clock);
    if h.mode == PlanMode::Full && matches!(p.fit, PlanFit::Over { .. }) {
        return crunch::build(view, &crunch::Horizon { mode: PlanMode::FullOver, ..h }, logs, clock);
    }
    crunch::describe_classic(&mut p, view, &h, clock);
    p
}

/// Classic day-by-day plan from today to the exam (exam day included, marked), or a rolling 14 days without one.
/// See "Planner" in docs/architecture.md.
fn classic(view: &CourseView, overrides: &[DayOverride], logs: &[ReviewLog], clock: Clock) -> Plan {
    let course = view.course;
    let settings = &course.settings;
    let now = clock.now;
    let today = clock.day_number(now);
    let exam_day = course.exam_at.map(|at| clock.day_number(at)).filter(|&d| d >= today);
    let last_day = exam_day.unwrap_or(today + OPEN_DAYS - 1);
    let n_days = (last_day - today + 1) as usize;
    let exam = exam_day.and(course.exam_at);
    let params = view.params();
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
    } else {
        // A passed exam is After mode (crunch), so no exam date here means none was set.
        notes.push("No exam date set: this is a rolling 14-day plan.".into());
    }

    // Rule 3: review forecast for cards already being reviewed.
    let review_seconds = review_pace(logs, &mut notes);
    let horizon = Horizon { clock, today, last_day, exam_day, exam, params: &params };
    let mut reviews = vec![0u32; n_days];
    for card in view.cards.iter().filter(|c| !c.suspended && c.memory.phase != Phase::New) {
        horizon.simulate(card.memory, now.max(card.memory.due), fsrs::seed(&card.id), &mut reviews);
    }

    // Priming: units the learner already knows skip learning; one short Prove it check today, or tomorrow when
    // only tomorrow has room.
    let mut fixed_minutes: Vec<i64> =
        fixed.iter().map(|items| items.iter().map(|it| i64::from(it.minutes)).sum()).collect();
    let known: Vec<&Unit> = view.units.iter().filter(|u| known_unproven(u)).collect();
    let prove_it = (!known.is_empty()).then(|| {
        let minutes = prove_it_minutes(known.len());
        let room = |d: usize| i64::from(available[d]) - fixed_minutes[d] - review_minutes(reviews[d], review_seconds);
        let fits = |d: usize| room(d) >= i64::from(minutes);
        let d = if !fits(0) && n_days > 1 && fits(1) { 1 } else { 0 };
        fixed_minutes[d] += i64::from(minutes);
        notes.push(format!(
            "Prove it on {} checks the {} you already know.",
            day_string(today + d as i64),
            plural(known.len(), "unit")
        ));
        let it = match known.as_slice() {
            [one] => item(PlanItemKind::ProveIt, Some(one.id.clone()), format!("Prove it: {}", one.title), minutes),
            _ => item(PlanItemKind::ProveIt, None, format!("Prove it: {}", plural(known.len(), "unit")), minutes),
        };
        (d, it)
    });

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
            !known_unproven(u) && (!done || u.mastered_at.is_some_and(|at| clock.day_number(at) == today))
        })
        .cloned()
        .collect();
    let topo: HashMap<String, usize> =
        topo_order(view.units, view.prereqs).into_iter().enumerate().map(|(i, id)| (id, i)).collect();
    // Units the learner said they're struggling with come as early as their prerequisites allow.
    let topo_first = order_by(&to_learn, view.prereqs, |u| (!touched_today(u), !u.struggling, topo[&u.id]));
    let packer = Packer {
        view,
        horizon: &horizon,
        available: &available,
        fixed_minutes: &fixed_minutes,
        review_seconds,
        learn_last,
        units: to_learn.iter().map(|u| (u.id.as_str(), u)).collect(),
    };
    let mut packed = packer.pack(&topo_first, reviews.clone());
    let mut fit = None;
    if !packed.dropped.is_empty() {
        // Rule 5: does not fit. Re-pack with heavy units first so the dropped ones are the low-weight ones.
        let weight_first =
            order_by(&to_learn, view.prereqs, |u| (!touched_today(u), !u.struggling, Reverse(u.weight), topo[&u.id]));
        packed = packer.pack(&weight_first, reviews);
        let short_minutes: u32 = packed
            .dropped
            .iter()
            .map(|id| u32::from(unit_learn_minutes(packer.units[id.as_str()]) + CHECKPOINT_MINUTES))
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
    } else if !view.units.is_empty() && known.is_empty() {
        let only = if settings.flashcards { ": the plan is reviews only" } else { "" };
        notes.push(format!("Every unit is mastered{only}."));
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
            bedtime: None,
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
    if let Some((d, it)) = prove_it {
        days[d].items.push(it);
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
    // Never primed and something left to learn: suggest "Find what you know" first, even mid-course (a course from
    // before priming existed, or imported and then partly studied). Proven units stay out of its scope.
    let unproven = view.units.iter().any(|u| u.mastered_at.is_none() && !u.tested_out);
    let prime = settings.pretest && course.priming == PrimingStatus::NotStarted && unproven;
    for (i, (day, fixed)) in days.iter_mut().zip(fixed).enumerate() {
        day.items.extend(fixed);
        if i == 0 && prime {
            day.items.insert(0, item(PlanItemKind::Prime, None, "Find what you know".into(), PRIME_MINUTES));
        }
        if day.items.is_empty() && day.available == 0 && !day.is_exam_day {
            day.items.push(item(PlanItemKind::Rest, None, "Rest".into(), 0));
        }
    }

    let fit = fit.unwrap_or_else(|| {
        if exam_day.is_none() {
            return PlanFit::Open;
        }
        let total: u32 = days.iter().map(|d| u32::from(d.available)).sum();
        // The Prime suggestion replaces learning rather than adding to it, so it doesn't count toward the fit.
        let used: u32 = days
            .iter()
            .flat_map(|d| &d.items)
            .filter(|it| it.kind != PlanItemKind::Prime)
            .map(|it| u32::from(it.minutes))
            .sum();
        if used > 0 && f64::from(used) >= 0.85 * f64::from(total) { PlanFit::Tight } else { PlanFit::Comfortable }
    });

    Plan {
        course_id: course.id.clone(),
        generated_at: now,
        days,
        fit,
        notes,
        mode: PlanMode::Full,
        usable_minutes: 0,
        coverage: 0.0,
        units: Vec::new(),
        headline: String::new(),
        one_more_hour: None,
    }
}

pub(crate) fn item(kind: PlanItemKind, unit_id: Option<String>, title: String, minutes: u16) -> PlanItem {
    PlanItem { kind, unit_id, title, minutes, done: false, depth: None }
}

pub(crate) fn plural(n: usize, word: &str) -> String {
    if n == 1 { format!("1 {word}") } else { format!("{n} {word}s") }
}

/// A plan item done as a review of the course's cards (due reviews, recaps, warm-ups, the consolidation day): none
/// is planned while the course's flashcards are off.
pub fn reviews_cards(kind: PlanItemKind) -> bool {
    matches!(kind, PlanItemKind::Review | PlanItemKind::Recap | PlanItemKind::Warmup | PlanItemKind::Consolidate)
}

fn learn_minutes(unit: &Unit) -> u16 {
    if unit.est_minutes == 0 { DEFAULT_LEARN_MINUTES } else { unit.est_minutes }
}

/// Learning minutes at a familiarity level: New (or never primed) the full time, Partial a refresher, Known none.
pub(crate) fn learn_minutes_at(unit: &Unit, level: Option<Familiarity>) -> u16 {
    let full = learn_minutes(unit);
    match level {
        None | Some(Familiarity::New) => full,
        Some(Familiarity::Partial) => ((REFRESH_SHARE * f64::from(full)).round() as u16).max(REFRESH_MIN_MINUTES),
        Some(Familiarity::Known) => 0,
    }
}

/// Learning minutes for the unit's own prior.
fn unit_learn_minutes(unit: &Unit) -> u16 {
    learn_minutes_at(unit, unit.prior.as_ref().map(|p| p.level))
}

/// Planned minutes of learning a unit at a level, its checkpoint included. Known units take no learning time;
/// they share one Prove it check (see [`prove_it_minutes`]).
pub(crate) fn unit_plan_minutes(unit: &Unit, level: Option<Familiarity>) -> u32 {
    match level {
        Some(Familiarity::Known) => 0,
        _ => u32::from(learn_minutes_at(unit, level) + CHECKPOINT_MINUTES),
    }
}

/// Length of the Prove it check for `units` Known units.
pub(crate) fn prove_it_minutes(units: usize) -> u16 {
    PROVE_IT_MINUTES_PER_UNIT.saturating_mul(u16::try_from(units).unwrap_or(u16::MAX)).max(PROVE_IT_MIN_MINUTES)
}

pub(crate) fn review_minutes(count: u32, seconds: f64) -> i64 {
    (f64::from(count) * seconds / 60.0).ceil() as i64
}

/// Seconds per review: measured from logs when there are enough, else 15 s.
pub(crate) fn review_pace(logs: &[ReviewLog], notes: &mut Vec<String>) -> f64 {
    if logs.len() < MIN_LOGS_FOR_PACE {
        return DEFAULT_REVIEW_SECONDS;
    }
    let total_ms: u64 = logs.iter().map(|l| u64::from(l.elapsed_ms.min(MAX_REVIEW_MS))).sum();
    let seconds = (total_ms as f64 / logs.len() as f64 / 1000.0).max(1.0);
    notes.push(format!("Reviews are estimated at {seconds:.0} s per card from your last {} reviews.", logs.len()));
    seconds
}

/// Fading units first, then the weakest by mastery; at most three.
pub(crate) fn consolidate_title(units: &[Unit], states: &[UnitState]) -> String {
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
    /// Minutes already taken per day by fixed items (mock, consolidation, Prove it).
    fixed_minutes: &'a [i64],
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
        let mut learn_used = vec![0i64; n_days];
        let room = |d: usize, reviews: &[u32], learn_used: &[i64]| {
            i64::from(self.available[d])
                - self.fixed_minutes[d]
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

            let total = i64::from(unit_learn_minutes(unit));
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
            // A Partial unit gets a refresher on what was missed rather than the full lesson.
            let verb =
                if unit.prior.as_ref().is_some_and(|p| p.level == Familiarity::Partial) { "Refresh" } else { "Learn" };
            for (i, &(day, take)) in parts.iter().enumerate() {
                let title = if n > 1 {
                    format!("{verb}: {} ({}/{n})", unit.title, i + 1)
                } else {
                    format!("{verb}: {}", unit.title)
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
            let new_cards = if !self.view.course.settings.flashcards {
                0
            } else if unit_cards.is_empty() {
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
        let view =
            CourseView { course, units, prereqs, cards, checkpoints: &[], weights: &crate::fsrs::DEFAULT_WEIGHTS };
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
        // The classic packer reports Over, which makes the plan time-aware (Full, over).
        let view = CourseView {
            course: &course,
            units: &units,
            prereqs: &[],
            cards: &[],
            checkpoints: &[],
            weights: &crate::fsrs::DEFAULT_WEIGHTS,
        };
        assert_eq!(build(&view, &[], &[], clock()).mode, PlanMode::FullOver);
        let p = classic(&view, &[], &[], clock());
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
        let empty = CourseView {
            course: &course,
            units: &[],
            prereqs: &[],
            cards: &[],
            checkpoints: &[],
            weights: &crate::fsrs::DEFAULT_WEIGHTS,
        };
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
        let view = CourseView {
            course: &course,
            units: &units,
            prereqs: &[],
            cards: &cards,
            checkpoints: &checkpoints,
            weights: &crate::fsrs::DEFAULT_WEIGHTS,
        };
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
            weights: &crate::fsrs::DEFAULT_WEIGHTS,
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
        let view = CourseView {
            course: &course,
            units: &units,
            prereqs: &[],
            cards: &[],
            checkpoints: &[],
            weights: &crate::fsrs::DEFAULT_WEIGHTS,
        };
        assert_eq!(build(&view, &[], &[], clock()).mode, PlanMode::OneNight);
        let p = classic(&view, &[], &[], clock());
        assert_eq!(p.days.len(), 2);
        assert!(matches!(p.fit, PlanFit::Over { short_minutes: 55 }));
        assert_eq!(day_of_kind(&p, PlanItemKind::Consolidate, None), Some(0));
    }

    /// A mid-course library: chains and a branch, one unit mastered with reviewed cards, one started, cards of
    /// mixed phases, an exam in 18 days and one day override.
    fn compat_fixture() -> (Course, Vec<Unit>, Vec<Prereq>, Vec<crate::Card>, Vec<CheckpointResult>) {
        let mut course = course(Some(NOW + 18 * DAY - 2 * HOUR));
        course.settings.daily_minutes = [90, 60, 60, 60, 45, 0, 120];
        course.priming = contract::PrimingStatus::Skipped;
        let mut units = vec![
            Unit { est_minutes: 30, ..unit("limits", "Limits", 3, NOW - 20 * DAY) },
            Unit { est_minutes: 60, ..unit("continuity", "Limits", 2, NOW - 20 * DAY + 1) },
            Unit { est_minutes: 75, ..unit("derivative", "Derivatives", 3, NOW - 20 * DAY + 2) },
            Unit { est_minutes: 45, ..unit("chain", "Derivatives", 3, NOW - 20 * DAY + 3) },
            Unit { est_minutes: 0, ..unit("implicit", "Derivatives", 2, NOW - 20 * DAY + 4) },
            Unit { est_minutes: 50, ..unit("related", "Applications", 1, NOW - 20 * DAY + 5) },
            Unit { est_minutes: 40, ..unit("extrema", "Applications", 3, NOW - 20 * DAY + 6) },
            Unit { est_minutes: 35, ..unit("lhopital", "Applications", 1, NOW - 20 * DAY + 7) },
        ];
        units[0].started_at = Some(NOW - 10 * DAY);
        units[0].mastered_at = Some(NOW - 8 * DAY);
        units[1].started_at = Some(NOW - 2 * DAY);
        let prereqs = vec![
            edge("limits", "continuity"),
            edge("limits", "derivative"),
            edge("derivative", "chain"),
            edge("chain", "implicit"),
            edge("implicit", "related"),
            edge("derivative", "extrema"),
            edge("continuity", "lhopital"),
            edge("derivative", "lhopital"),
        ];
        let mut cards: Vec<crate::Card> =
            (0..6).map(|i| reviewed_card(&format!("lim{i}"), "limits", 3.0 + f64::from(i), 2.0)).collect();
        cards.push(reviewed_card("cont0", "continuity", 1.5, 1.0));
        cards.extend((0..4).map(|i| new_card(&format!("cont{}", i + 1), "continuity")));
        cards.extend((0..5).map(|i| new_card(&format!("der{i}"), "derivative")));
        let checkpoints =
            vec![CheckpointResult { unit_id: "limits".into(), score: 0.85, passed: true, at: NOW - 8 * DAY }];
        (course, units, prereqs, cards, checkpoints)
    }

    fn item_lines(p: &Plan) -> Vec<String> {
        p.days
            .iter()
            .flat_map(|d| {
                d.items.iter().map(move |it| {
                    format!(
                        "{} {:?} {} {} {}{}",
                        d.day,
                        it.kind,
                        it.unit_id.as_deref().unwrap_or("-"),
                        it.title,
                        it.minutes,
                        if it.done { " done" } else { "" }
                    )
                })
            })
            .collect()
    }

    /// Snapshot taken with the planner as it was before priming existed: every prior `None` and priming Skipped
    /// must plan exactly the same. Review counts re-recorded for the FSRS-7 scheduler (the learning items are
    /// unchanged except where review minutes moved them).
    #[test]
    fn unprimed_plan_is_unchanged() {
        let (course, units, prereqs, cards, checkpoints) = compat_fixture();
        let view = CourseView {
            course: &course,
            units: &units,
            prereqs: &prereqs,
            cards: &cards,
            checkpoints: &checkpoints,
            weights: &crate::fsrs::DEFAULT_WEIGHTS,
        };
        let overrides = [DayOverride { day: "2026-12-10".into(), minutes: 20 }];
        let p = build(&view, &overrides, &[], clock());
        assert_eq!(
            item_lines(&p),
            [
                "2026-12-07 Review - Review 9 cards 3 done",
                "2026-12-07 Learn continuity Learn: Unit continuity 60",
                "2026-12-07 Checkpoint continuity Checkpoint: Unit continuity 10",
                "2026-12-07 Learn derivative Learn: Unit derivative (1/2) 17",
                "2026-12-08 Review - Review 11 cards 3",
                "2026-12-08 Learn derivative Learn: Unit derivative (2/2) 58",
                "2026-12-09 Review - Review 17 cards 5",
                "2026-12-09 Checkpoint derivative Checkpoint: Unit derivative 10",
                "2026-12-09 Learn chain Learn: Unit chain 45",
                "2026-12-10 Review - Review 1 card 1",
                "2026-12-10 Checkpoint chain Checkpoint: Unit chain 10",
                "2026-12-11 Review - Review 1 card 1",
                "2026-12-11 Learn implicit Learn: Unit implicit (1/2) 44",
                "2026-12-12 Review - Review 1 card 1",
                "2026-12-13 Review - Review 50 cards 13",
                "2026-12-13 Learn implicit Learn: Unit implicit (2/2) 1",
                "2026-12-13 Checkpoint implicit Checkpoint: Unit implicit 10",
                "2026-12-13 Learn extrema Learn: Unit extrema 40",
                "2026-12-13 Checkpoint extrema Checkpoint: Unit extrema 10",
                "2026-12-13 Learn related Learn: Unit related 50",
                "2026-12-14 Review - Review 16 cards 4",
                "2026-12-14 Checkpoint related Checkpoint: Unit related 10",
                "2026-12-14 Learn lhopital Learn: Unit lhopital 35",
                "2026-12-14 Checkpoint lhopital Checkpoint: Unit lhopital 10",
                "2026-12-15 Review - Review 1 card 1",
                "2026-12-16 Review - Review 1 card 1",
                "2026-12-17 Review - Review 3 cards 1",
                "2026-12-18 Review - Review 2 cards 1",
                "2026-12-19 Review - Review 5 cards 2",
                "2026-12-20 Review - Review 5 cards 2",
                "2026-12-21 Review - Review 5 cards 2",
                "2026-12-22 Review - Review 9 cards 3",
                "2026-12-22 Mock - Mock exam 45",
                "2026-12-23 Review - Review 65 cards 17",
                "2026-12-24 Consolidate - Consolidate: Unit derivative, Unit continuity, Unit limits 30",
            ]
        );
        assert_eq!(p.fit, PlanFit::Comfortable);
        assert_eq!(
            p.notes,
            [
                "Mock exam on 2026-12-22, 3 days before the exam.",
                "2026-12-24 is a light consolidation day; no new learning in the last 2 days before the exam.",
                "All 7 units are learned by 2026-12-14.",
            ]
        );

        // Never primed: the same plan plus one Prime suggestion first on today, with or without progress.
        let mut not_started_course = course.clone();
        not_started_course.priming = contract::PrimingStatus::NotStarted;
        let not_started = CourseView { course: &not_started_course, ..view };
        let primed = build(&not_started, &overrides, &[], clock());
        let mut expected = item_lines(&p);
        expected.insert(0, "2026-12-07 Prime - Find what you know 10".into());
        assert_eq!(item_lines(&primed), expected);
        assert_eq!((&primed.fit, &primed.notes), (&p.fit, &p.notes));

        let mut fresh = units.clone();
        for u in &mut fresh {
            (u.started_at, u.mastered_at) = (None, None);
        }
        let fresh_cards: Vec<_> =
            cards.iter().map(|c| crate::Card { memory: fsrs::new_memory(NOW - DAY), ..c.clone() }).collect();
        let skipped = CourseView { units: &fresh, cards: &fresh_cards, checkpoints: &[], ..view };
        let not_started = CourseView { course: &not_started_course, ..skipped };
        let base = build(&skipped, &overrides, &[], clock());
        let primed = build(&not_started, &overrides, &[], clock());
        assert!(item_lines(&base).iter().all(|l| !l.contains("Prime")));
        let mut expected = item_lines(&base);
        expected.insert(0, "2026-12-07 Prime - Find what you know 10".into());
        assert_eq!(item_lines(&primed), expected);
        assert_eq!((primed.fit, primed.notes), (base.fit, base.notes));

        // Done: unchanged.
        let mut done_course = course.clone();
        done_course.priming = contract::PrimingStatus::Done;
        let done = build(&CourseView { course: &done_course, ..view }, &overrides, &[], clock());
        assert_eq!(item_lines(&done), item_lines(&p));
    }

    fn prior(level: Familiarity) -> Option<contract::Prior> {
        Some(contract::Prior { level, source: contract::PriorSource::Asked, missed_objectives: vec![], at: NOW - HOUR })
    }

    fn learn_total(p: &Plan) -> u32 {
        p.days
            .iter()
            .flat_map(|d| &d.items)
            .filter(|it| it.kind == PlanItemKind::Learn)
            .map(|it| u32::from(it.minutes))
            .sum()
    }

    fn items(p: &Plan, kind: PlanItemKind) -> Vec<(usize, &PlanItem)> {
        p.days
            .iter()
            .enumerate()
            .flat_map(|(i, d)| d.items.iter().filter(move |it| it.kind == kind).map(move |it| (i, it)))
            .collect()
    }

    #[test]
    fn priors_shrink_the_plan() {
        let mut course = course(Some(NOW + 20 * DAY - HOUR));
        course.priming = contract::PrimingStatus::Done;
        let mut units = vec![
            unit("a", "M", 2, NOW),
            unit("b", "M", 2, NOW + 1),
            unit("c", "M", 2, NOW + 2),
            Unit { est_minutes: 0, ..unit("d", "M", 2, NOW + 3) },
        ];
        let prereqs = [edge("a", "b"), edge("b", "c")];
        let base = plan(&course, &units, &prereqs, &[]);
        assert_eq!(learn_total(&base), 180);
        assert!(items(&base, PlanItemKind::ProveIt).is_empty());

        units[0].prior = prior(Familiarity::Known);
        units[1].prior = prior(Familiarity::Partial);
        units[2].prior = prior(Familiarity::New);
        let p = plan(&course, &units, &prereqs, &[]);
        // a: none; b: max(10, round(0.4 × 45)) = 18; c and d (never primed, default 45) in full.
        assert_eq!(learn_total(&p), 18 + 45 + 45);
        assert!(learn_days(&p, "a").is_empty());
        assert_eq!(day_of_kind(&p, PlanItemKind::Checkpoint, Some("a")), None);
        // The Known unit unlocks b right away; b gets a refresher and its usual checkpoint.
        assert_eq!(learn_days(&p, "b"), [0]);
        let titles: Vec<&str> = items(&p, PlanItemKind::Learn)
            .iter()
            .filter(|(_, it)| it.unit_id.as_deref() == Some("b"))
            .map(|(_, it)| it.title.as_str())
            .collect();
        assert_eq!(titles, ["Refresh: Unit b"]);
        assert!(day_of_kind(&p, PlanItemKind::Checkpoint, Some("b")).is_some());
        assert!(
            items(&p, PlanItemKind::Learn)
                .iter()
                .all(|(_, it)| it.title.starts_with("Learn: ") || it.unit_id.as_deref() == Some("b"))
        );
        // One Prove it for the Known unit, today.
        let prove = items(&p, PlanItemKind::ProveIt);
        assert_eq!(prove.len(), 1);
        let (day, it) = prove[0];
        assert_eq!(
            (day, it.unit_id.as_deref(), it.title.as_str(), it.minutes, it.done),
            (0, Some("a"), "Prove it: Unit a", 10, false)
        );
        assert!(p.notes.iter().any(|n| n == "Prove it on 2026-12-07 checks the 1 unit you already know."));
        // Planned minutes agree with the priming estimate.
        let view = CourseView {
            course: &course,
            units: &units,
            prereqs: &prereqs,
            cards: &[],
            checkpoints: &[],
            weights: &crate::fsrs::DEFAULT_WEIGHTS,
        };
        assert_eq!(crate::priming::learning_minutes(&view, &[]), 10 + 28 + 55 + 55);

        // Proven: no more Prove it, and it counts as mastered.
        units[0].tested_out = true;
        let p = plan(&course, &units, &prereqs, &[]);
        assert!(items(&p, PlanItemKind::ProveIt).is_empty());
        assert!(learn_days(&p, "a").is_empty());

        // Everything known: only Prove it, no "every unit is mastered" claim.
        let all_known: Vec<Unit> =
            units.iter().map(|u| Unit { prior: prior(Familiarity::Known), tested_out: false, ..u.clone() }).collect();
        let p = plan(&course, &all_known, &prereqs, &[]);
        assert_eq!(learn_total(&p), 0);
        let prove = items(&p, PlanItemKind::ProveIt);
        assert_eq!(prove.len(), 1);
        assert_eq!(
            (prove[0].1.unit_id.as_deref(), prove[0].1.title.as_str(), prove[0].1.minutes),
            (None, "Prove it: 4 units", 20)
        );
        assert!(!p.notes.iter().any(|n| n.contains("Every unit is mastered")));
    }

    #[test]
    fn prove_it_goes_today_or_tomorrow() {
        let mut course = course(Some(NOW + 20 * DAY - HOUR));
        course.priming = contract::PrimingStatus::Done;
        let units: Vec<Unit> = ["a", "b", "c"]
            .iter()
            .enumerate()
            .map(|(i, id)| Unit { prior: prior(Familiarity::Known), ..unit(id, "M", 2, NOW + i as Ms) })
            .collect();
        let prove_day = |course: &Course| {
            let p = plan(course, &units, &[], &[]);
            let prove = items(&p, PlanItemKind::ProveIt);
            assert_eq!(prove.len(), 1);
            assert_eq!((prove[0].1.title.as_str(), prove[0].1.minutes), ("Prove it: 3 units", 15));
            prove[0].0
        };
        assert_eq!(prove_day(&course), 0);
        // Today (a Monday) has 10 minutes: tomorrow has room.
        course.settings.daily_minutes[0] = 10;
        assert_eq!(prove_day(&course), 1);
        // Neither has room: still today.
        course.settings.daily_minutes[1] = 10;
        assert_eq!(prove_day(&course), 0);
    }

    #[test]
    fn prime_is_offered_while_unproven_units_remain() {
        let course = course(Some(NOW + 20 * DAY - HOUR));
        assert_eq!(course.priming, contract::PrimingStatus::NotStarted);
        let mut units = vec![unit("a", "M", 2, NOW), unit("b", "M", 2, NOW + 1)];
        let p = plan(&course, &units, &[], &[]);
        let first = &p.days[0].items[0];
        assert_eq!(
            (first.kind, first.title.as_str(), first.minutes, first.done),
            (PlanItemKind::Prime, "Find what you know", 10, false)
        );
        assert_eq!(items(&p, PlanItemKind::Prime).len(), 1);
        // No units: nothing to prime.
        assert!(items(&plan(&course, &[], &[], &[]), PlanItemKind::Prime).is_empty());
        // A reviewed card or a started unit doesn't hide it: the rest of the course can still be primed.
        let p = plan(&course, &units, &[], &[reviewed_card("k", "a", 3.0, 1.0)]);
        assert_eq!(p.days[0].items[0].kind, PlanItemKind::Prime);
        assert_eq!(items(&p, PlanItemKind::Prime).len(), 1);
        units[1].started_at = Some(NOW - DAY);
        let p = plan(&course, &units, &[], &[]);
        assert_eq!(p.days[0].items[0].kind, PlanItemKind::Prime);
        // One unit proven, the other not: still offered.
        units[0].mastered_at = Some(NOW - DAY);
        assert_eq!(items(&plan(&course, &units, &[], &[]), PlanItemKind::Prime).len(), 1);
        // Every unit mastered or tested out: nothing left to find.
        units[1].tested_out = true;
        assert!(items(&plan(&course, &units, &[], &[]), PlanItemKind::Prime).is_empty());
        // Skipped, in progress or done: no suggestion.
        units[0].mastered_at = None;
        units[1].tested_out = false;
        for status in
            [contract::PrimingStatus::Skipped, contract::PrimingStatus::InProgress, contract::PrimingStatus::Done]
        {
            let c = Course { priming: status, ..course.clone() };
            assert!(items(&plan(&c, &units, &[], &[]), PlanItemKind::Prime).is_empty(), "{status:?}");
        }
    }

    /// A course that fits with 4+ days left gets exactly the classic plan (days, fit, notes), recorded before
    /// time-aware planning existed (review counts re-recorded for FSRS-7). `CRAM_UPDATE_SNAPSHOT=1` rewrites the
    /// snapshot.
    #[test]
    fn full_mode_plan_matches_the_classic_snapshot() {
        let mut course = course(Some(NOW + 12 * DAY + 4 * HOUR));
        course.priming = contract::PrimingStatus::Done;
        let units = vec![
            Unit { est_minutes: 30, ..unit("a", "M1", 2, NOW) },
            Unit { est_minutes: 40, ..unit("b", "M1", 3, NOW + 1) },
            Unit { est_minutes: 30, ..unit("c", "M2", 1, NOW + 2) },
            Unit { est_minutes: 50, mastered_at: Some(NOW - 3 * DAY), ..unit("d", "M2", 2, NOW + 3) },
            Unit { est_minutes: 30, ..unit("e", "M2", 3, NOW + 4) },
        ];
        let prereqs = [edge("a", "b"), edge("b", "e"), edge("d", "e")];
        let cards = [reviewed_card("k1", "d", 4.0, 2.0), reviewed_card("k2", "d", 10.0, 1.0), new_card("k3", "a")];
        let p = plan(&course, &units, &prereqs, &cards);
        assert_eq!(p.mode, contract::PlanMode::Full);
        let got = serde_json::to_string_pretty(&serde_json::json!({ "days": p.days, "fit": p.fit, "notes": p.notes }))
            .unwrap();
        let path = concat!(env!("CARGO_MANIFEST_DIR"), "/tests/fixtures/full_plan.json");
        if std::env::var_os("CRAM_UPDATE_SNAPSHOT").is_some() {
            std::fs::write(path, &got).unwrap();
        }
        assert_eq!(got, std::fs::read_to_string(path).unwrap());
    }

    /// Card reviews of any kind in the plan: due reviews, recaps, warm-ups and the consolidation day.
    fn reviewing(p: &Plan) -> usize {
        p.days.iter().flat_map(|d| &d.items).filter(|it| reviews_cards(it.kind)).count()
    }

    #[test]
    fn flashcards_off_plans_no_reviews_and_on_brings_them_back() {
        let mut course = course(Some(NOW + 20 * DAY - HOUR));
        course.priming = contract::PrimingStatus::Done;
        let units = vec![unit("a", "M", 2, NOW), unit("b", "M", 2, NOW + 1)];
        let cards = [reviewed_card("k1", "a", 2.0, 3.0), reviewed_card("k2", "a", 5.0, 1.0), new_card("k3", "b")];
        let on = plan(&course, &units, &[], &cards);
        assert!(!items(&on, PlanItemKind::Review).is_empty());

        course.settings.flashcards = false;
        let off = plan(&course, &units, &[], &cards);
        assert_eq!(reviewing(&off), 0);
        assert!(!off.notes.iter().any(|n| n.contains("reviews only")));
        // Learning and checkpoints are planned as before.
        for id in ["a", "b"] {
            assert!(!learn_days(&off, id).is_empty(), "{id}");
            assert!(day_of_kind(&off, PlanItemKind::Checkpoint, Some(id)).is_some(), "{id}");
        }
        // Close to the exam (the time-aware plan) and its cram session, the same.
        let near = Course { exam_at: Some(NOW + 2 * DAY), ..course.clone() };
        let view = CourseView {
            course: &near,
            units: &units,
            prereqs: &[],
            cards: &cards,
            checkpoints: &[],
            weights: &crate::fsrs::DEFAULT_WEIGHTS,
        };
        let p = build(&view, &[], &[], clock());
        assert_ne!(p.mode, PlanMode::Full);
        assert_eq!(reviewing(&p), 0);
        assert!(crunch::session(&view, &p, 120, clock()).iter().all(|b| !reviews_cards(b.kind)));

        course.settings.flashcards = true;
        assert_eq!(plan(&course, &units, &[], &cards).days, on.days, "the same cards plan the same reviews");
    }

    #[test]
    fn flashcards_off_hides_cards_from_unit_states_and_the_review_queue() {
        let mut course = course(None);
        let units = vec![unit("a", "M", 2, NOW)];
        let cards = [reviewed_card("k1", "a", 2.0, 3.0), new_card("k2", "a")];
        let q = crate::ReviewQuery { course_id: "c".into(), unit_ids: vec![], minutes: Some(20), extra: true };
        let seen = |course: &Course| {
            let view = CourseView {
                course,
                units: &units,
                prereqs: &[],
                cards: &cards,
                checkpoints: &[],
                weights: &crate::fsrs::DEFAULT_WEIGHTS,
            };
            let s = &unit_states(&view, clock())[0];
            (s.cards_total, s.cards_due, crate::session::queue(&view, &q, 0, clock()).items.len())
        };
        let on = seen(&course);
        assert_eq!((on.0, on.1), (2, 1));
        assert!(on.2 > 0);
        course.settings.flashcards = false;
        assert_eq!(seen(&course), (0, 0, 0), "nothing due to announce, nothing to review");
        course.settings.flashcards = true;
        assert_eq!(seen(&course), on);
    }

    #[test]
    fn pretest_off_goes_straight_to_learning_and_on_brings_it_back() {
        let mut course = course(Some(NOW + 20 * DAY - HOUR));
        assert_eq!(course.priming, contract::PrimingStatus::NotStarted);
        let units = vec![
            Unit { prior: prior(Familiarity::Known), ..unit("a", "M", 2, NOW) },
            Unit { prior: prior(Familiarity::Partial), ..unit("b", "M", 2, NOW + 1) },
            unit("c", "M", 2, NOW + 2),
        ];
        let on = plan(&course, &units, &[], &[]);
        assert_eq!(on.days[0].items[0].kind, PlanItemKind::Prime);
        assert_eq!(items(&on, PlanItemKind::ProveIt).len(), 1);

        course.settings.pretest = false;
        let off = plan(&course, &units, &[], &[]);
        assert!(items(&off, PlanItemKind::Prime).is_empty());
        assert!(items(&off, PlanItemKind::ProveIt).is_empty());
        let first = off.days[0].items.iter().find(|it| !reviews_cards(it.kind)).map(|it| it.kind);
        assert_eq!(first, Some(PlanItemKind::Learn), "the first thing to do is learning");
        // Every unit is learned in full with its checkpoint, whatever was answered before.
        assert_eq!(learn_total(&off), 3 * 45);
        assert!(items(&off, PlanItemKind::Learn).iter().all(|(_, it)| it.title.starts_with("Learn: ")));
        for id in ["a", "b", "c"] {
            assert!(day_of_kind(&off, PlanItemKind::Checkpoint, Some(id)).is_some(), "{id}");
        }
        let near = Course { exam_at: Some(NOW + 2 * DAY), ..course.clone() };
        let p = plan(&near, &units, &[], &[]);
        assert!(items(&p, PlanItemKind::Prime).is_empty() && items(&p, PlanItemKind::ProveIt).is_empty());
        assert!(p.units.iter().any(|u| u.unit_id == "a" && u.depth.is_some()), "the known unit is taught too");

        course.settings.pretest = true;
        assert_eq!(plan(&course, &units, &[], &[]).days, on.days, "the answers given count again");
    }
}
