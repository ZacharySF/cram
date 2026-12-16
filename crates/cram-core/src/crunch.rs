//! Time-aware planning: usable minutes, the plan's mode, which units to cover how deeply, the rituals around them,
//! and the cram session Begin starts. See docs/crunch.md.
//!
//! One rule: spend every remaining minute where it buys the most exam points. Every unit not yet known gets at least
//! a once-over before the exam; selection only decides how deep each one goes.

use std::collections::{HashMap, HashSet};

use contract::{CramBlock, CramBlockStatus, Depth, Familiarity, PlanMode, PrimingStatus, UnitCoverage, UnitFlag};

use crate::graph::{descendants, known_unproven, order_by, raw_states, topo_order};
use crate::plan::{self, item, plural};
use crate::{
    Clock, Course, CourseView, DAY, Day, DayOverride, Id, MINUTE, Ms, Phase, Plan, PlanDay, PlanFit, PlanItem,
    PlanItemKind, ReviewLog, Unit, day_string, weekday,
};

/// No study in the last minutes before the exam.
const EXAM_BUFFER_MIN: i64 = 15;
/// The night before the exam keeps at least this much sleep.
const PROTECTED_SLEEP_MIN: i64 = 7 * 60;
/// On exam morning the learner is up at least this long before the exam (warm-up, getting there).
const EXAM_MORNING_LEAD_MIN: i64 = 75;
/// Exam-morning learning only when waking leaves at least this long before the exam.
const MORNING_LEARNING_MIN: i64 = 120;
const DEFAULT_WAKE: i64 = 7 * 60 + 30;
const DEFAULT_BEDTIME: i64 = 23 * 60 + 30;
/// Last look: under this many usable minutes, or the exam starts within `LAST_LOOK_LEAD_MIN`.
const LAST_LOOK_USABLE: u32 = 60;
const LAST_LOOK_LEAD_MIN: i64 = 90;
/// Classic planning needs this many nights.
const FULL_MIN_NIGHTS: u32 = 4;
/// Under this many usable minutes every lesson is a once-over.
const ESSENTIALS_ONLY_BELOW: u32 = 120;

const ONCE_OVER_MINUTES: u16 = 6;
const ONCE_OVER_HEAVY_MINUTES: u16 = 8;
/// A condensed lesson takes this share of the full one, within the bounds.
const CONDENSED_SHARE: f64 = 0.45;
const CONDENSED_MIN: u16 = 10;
const CONDENSED_MAX: u16 = 25;
/// A just-in-time refresher on one unmet prerequisite, folded into the lesson.
const REFRESHER_MINUTES: u16 = 3;
/// Learning blocks longer than this split across days only into parts at least this long.
const MIN_LEARN_PART: i64 = 10;
const RECAP_MINUTES: u16 = 10;
const BREAK_MINUTES: u16 = 5;
const BREAK_EVERY: u16 = 50;
const RECALL_MINUTES: u16 = 5;
/// The plan reserves one recall block per this many learning minutes; a session recalls every `SESSION_RECALL_EVERY`.
const RECALL_EVERY: u16 = 50;
const SESSION_RECALL_EVERY: u16 = 25;
const LAST_LOOK_MINUTES: u16 = 20;
const WARMUP_MINUTES: u16 = 20;
const MINI_MOCK_MINUTES: u16 = 15;
const SPACED_REVIEW_MINUTES: u16 = 10;
/// A mini mock runs only when this share of the covered units is learned beyond a once-over by then.
const MINI_MOCK_LEARNED_SHARE: f64 = 0.6;
/// The smallest gap a unit still being learned keeps.
const MIN_GAP: f64 = 0.15;

const WEEKDAYS: [&str; 7] = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/// The study time between now and the exam.
#[derive(Debug, Clone, PartialEq)]
pub struct Horizon {
    pub mode: PlanMode,
    /// Study minutes left: each day's window (sleep removed, the exam buffer removed) clipped to its daily cap.
    pub usable_minutes: u32,
    /// Sleeps between now and the exam.
    pub nights: u32,
    pub days: Vec<DayWindow>,
    pub exam_at: Option<Ms>,
}

/// One day's study window.
#[derive(Debug, Clone, PartialEq)]
pub struct DayWindow {
    pub day: Day,
    pub start: Ms,
    pub end: Ms,
    /// Minutes of study that day: the window, clipped to the daily cap (exam morning is not capped).
    pub minutes: u32,
    pub exam_day: bool,
    /// When sleep starts that evening; `None` on the exam day.
    pub bedtime: Option<Ms>,
    /// The daily cap, not the window, set the minutes.
    pub capped: bool,
}

/// How deep each unit not yet known is covered.
#[derive(Debug, Clone, PartialEq)]
pub struct Selection {
    /// Units not yet known (excluded units left out), in learning order; skipped units last with no depth.
    pub units: Vec<UnitCoverage>,
    /// 0–1: share of weight × gap covered (once-over 0.4, condensed 0.8, full 1.0).
    pub coverage: f64,
    pub one_more_hour: Option<Id>,
    /// Every unit whose cards are reviewed before the exam: all units but excluded and skipped ones.
    pub scope: Vec<Id>,
}

/// Usable minutes, nights and the mode for a course at `clock`.
pub fn horizon(course: &Course, overrides: &[DayOverride], clock: Clock) -> Horizon {
    let empty = |mode| Horizon { mode, usable_minutes: 0, nights: 0, days: Vec::new(), exam_at: course.exam_at };
    let Some(exam) = course.exam_at else { return empty(PlanMode::Open) };
    let now = clock.now;
    if exam <= now {
        return empty(PlanMode::After);
    }
    let settings = &course.settings;
    let wake = parse_hhmm(&settings.wake).unwrap_or(DEFAULT_WAKE);
    let mut bed = parse_hhmm(&settings.bedtime).unwrap_or(DEFAULT_BEDTIME);
    if bed <= wake {
        bed += 24 * 60;
    }
    let stop = exam - EXAM_BUFFER_MIN * MINUTE;
    let today = clock.day_number(now);
    let exam_day = clock.day_number(exam);
    let exam_wake = (clock.start_of_day_number(exam_day) + wake * MINUTE).min(exam - EXAM_MORNING_LEAD_MIN * MINUTE);
    let wake_on = |n: i64| if n == exam_day { exam_wake } else { clock.start_of_day_number(n) + wake * MINUTE };

    let mut days: Vec<DayWindow> = Vec::new();
    let mut nights = 0;
    for n in (today - 1)..=exam_day {
        let start = wake_on(n);
        let bedtime = (n < exam_day).then(|| {
            let usual = clock.start_of_day_number(n) + bed * MINUTE;
            if n + 1 == exam_day { usual.min(exam_wake - PROTECTED_SLEEP_MIN * MINUTE) } else { usual }
        });
        if let Some(b) = bedtime
            && b > now
            && wake_on(n + 1) <= exam
        {
            nights += 1;
        }
        let (from, to) = (start.max(now), bedtime.unwrap_or(stop).min(stop));
        if to <= from {
            continue;
        }
        let window = u32::try_from((to - from) / MINUTE).unwrap_or(0);
        let cap = if n == exam_day {
            window
        } else {
            let day = day_string(n);
            u32::from(overrides.iter().find(|o| o.day == day).map_or(settings.daily_minutes[weekday(n)], |o| o.minutes))
        };
        let label = clock.day_of(from);
        match days.last_mut() {
            // A window running past midnight joins the day it ends up in.
            Some(last) if last.day == label => {
                last.end = to;
                last.minutes += window.min(cap);
                last.bedtime = bedtime;
            }
            _ => days.push(DayWindow {
                day: label,
                start: from,
                end: to,
                minutes: window.min(cap),
                exam_day: n == exam_day,
                bedtime,
                capped: cap < window,
            }),
        }
    }
    days.retain(|d| d.minutes > 0);
    let usable_minutes = days.iter().map(|d| d.minutes).sum();
    let mode = if exam - now < LAST_LOOK_LEAD_MIN * MINUTE || usable_minutes < LAST_LOOK_USABLE {
        PlanMode::LastLook
    } else {
        match nights {
            0 => PlanMode::Sprint,
            1 => PlanMode::OneNight,
            n if n < FULL_MIN_NIGHTS => PlanMode::Short,
            _ => PlanMode::Full,
        }
    };
    Horizon { mode, usable_minutes, nights, days, exam_at: Some(exam) }
}

/// Which units to cover how deeply within `h` (the same choice [`crate::plan::build`] makes).
pub fn select(view: &CourseView, h: &Horizon, clock: Clock) -> Selection {
    match h.mode {
        PlanMode::Full | PlanMode::Open | PlanMode::After => classic_selection(view, h, clock),
        _ => crunch(view, h, &[], clock).selection,
    }
}

/// Units whose cards are reviewed before the exam.
pub fn review_scope(sel: &Selection) -> Vec<Id> {
    sel.scope.clone()
}

/// The review queue's scope right now: `None` when every card is reviewed as usual (classic, open or after the
/// exam), else only cards of these units are scheduled before the exam.
pub fn review_scope_for(view: &CourseView, overrides: &[DayOverride], clock: Clock) -> Option<Vec<Id>> {
    let p = plan::build(view, overrides, &[], clock);
    if matches!(p.mode, PlanMode::Full | PlanMode::Open | PlanMode::After) {
        return None;
    }
    let skipped: HashSet<&str> = p.units.iter().filter(|u| u.depth.is_none()).map(|u| u.unit_id.as_str()).collect();
    Some(
        view.units
            .iter()
            .filter(|u| u.flag != Some(UnitFlag::Excluded) && !skipped.contains(u.id.as_str()))
            .map(|u| u.id.clone())
            .collect(),
    )
}

/// Units Auto gating opens: when time is short, every unit the plan covers is learnable now.
pub(crate) fn auto_unlocked(view: &CourseView, clock: Clock) -> HashSet<Id> {
    let h = horizon(view.course, &[], clock);
    let h = match h.mode {
        PlanMode::Open | PlanMode::After => return HashSet::new(),
        PlanMode::Full if classic_fits(view, &h, clock) => return HashSet::new(),
        PlanMode::Full => Horizon { mode: PlanMode::FullOver, ..h },
        _ => h,
    };
    crunch(view, &h, &[], clock).selection.units.into_iter().filter(|u| u.depth.is_some()).map(|u| u.unit_id).collect()
}

/// Rough fit check for Auto gating with 4+ nights: the classic plan's learning minutes against the study minutes
/// before the no-new-learning window.
fn classic_fits(view: &CourseView, h: &Horizon, clock: Clock) -> bool {
    let Some(exam) = h.exam_at else { return true };
    let last = clock.day_number(exam) - 3;
    let room: u32 = h.days.iter().filter(|d| clock.day_number(d.start) <= last).map(|d| d.minutes).sum();
    let need: u32 = candidates(view, clock).iter().map(|c| plan::unit_plan_minutes(c.unit, c.level)).sum();
    need <= room
}

/// Fills the time-aware fields of a classic (Full or Open) plan.
pub(crate) fn describe_classic(p: &mut Plan, view: &CourseView, h: &Horizon, clock: Clock) {
    let sel = classic_selection(view, h, clock);
    p.mode = h.mode;
    p.usable_minutes = h.usable_minutes;
    p.coverage = sel.coverage;
    p.units = sel.units;
    p.one_more_hour = None;
    p.headline = match (h.mode, h.exam_at) {
        (PlanMode::Full, Some(exam)) => {
            format!("You have about {} before {}; every unit fits.", hours(h.usable_minutes), exam_moment(exam, clock))
        }
        _ => "No exam date: a rolling two-week plan.".into(),
    };
}

fn classic_selection(view: &CourseView, h: &Horizon, clock: Clock) -> Selection {
    let cands = if h.mode == PlanMode::After { Vec::new() } else { candidates(view, clock) };
    let ids: Vec<Id> = cands.iter().map(|c| c.unit.id.clone()).collect();
    let order = learning_order(view, &cands, &ids, &HashSet::new());
    let index: HashMap<&str, &Cand> = cands.iter().map(|c| (c.unit.id.as_str(), c)).collect();
    let units = order
        .iter()
        .map(|id| {
            let c = index[id.as_str()];
            UnitCoverage {
                unit_id: id.clone(),
                depth: Some(Depth::Full),
                minutes: u16::try_from(plan::unit_plan_minutes(c.unit, c.level)).unwrap_or(u16::MAX),
                refreshers: Vec::new(),
                pinned: c.pinned,
            }
        })
        .collect();
    let coverage = if h.mode == PlanMode::Full { 1.0 } else { 0.0 };
    let scope = view.units.iter().filter(|u| u.flag != Some(UnitFlag::Excluded)).map(|u| u.id.clone()).collect();
    Selection { units, coverage, one_more_hour: None, scope }
}

/// A plan for every mode but Full and Open.
pub(crate) fn build(view: &CourseView, h: &Horizon, logs: &[ReviewLog], clock: Clock) -> Plan {
    let c = crunch(view, h, logs, clock);
    Plan {
        course_id: view.course.id.clone(),
        generated_at: clock.now,
        days: c.days,
        fit: c.fit,
        notes: c.notes,
        mode: h.mode,
        usable_minutes: h.usable_minutes,
        coverage: c.selection.coverage,
        units: c.selection.units,
        headline: c.headline,
        one_more_hour: c.selection.one_more_hour,
    }
}

/// What Begin starts for "I have `minutes` right now": today's remaining once-overs and lessons in plan order (then
/// the next days'), a recall block every ~25 minutes, a break every 50, a recap at the end. With the exam under
/// 90 minutes away: the last look and rapid recall instead. With the course's flashcards off, no card review blocks.
pub fn session(view: &CourseView, plan: &Plan, minutes: u16, clock: Clock) -> Vec<CramBlock> {
    let mut blocks = session_blocks(view, plan, minutes, clock);
    if !view.course.settings.flashcards {
        blocks.retain(|b| !plan::reviews_cards(b.kind));
    }
    blocks
}

fn session_blocks(view: &CourseView, plan: &Plan, minutes: u16, clock: Clock) -> Vec<CramBlock> {
    let exam_soon = view.course.exam_at.is_some_and(|e| e > clock.now && e - clock.now < LAST_LOOK_LEAD_MIN * MINUTE);
    if exam_soon || plan.mode == PlanMode::LastLook {
        let look = minutes.min(LAST_LOOK_MINUTES);
        let mut blocks = vec![block(PlanItemKind::LastLook, None, "Last look: the cram sheet".into(), look, None)];
        if minutes > look {
            blocks.push(block(PlanItemKind::Review, None, "Rapid recall".into(), minutes - look, None));
        }
        return blocks;
    }
    if plan.mode == PlanMode::After {
        return vec![block(PlanItemKind::Review, None, "Review".into(), minutes, None)];
    }

    // Lessons in plan order, parts of one unit merged.
    let mut queue: Vec<PlanItem> = Vec::new();
    for it in plan.days.iter().flat_map(|d| &d.items) {
        if it.done || !matches!(it.kind, PlanItemKind::OnceOver | PlanItemKind::Learn) {
            continue;
        }
        match queue.iter_mut().find(|q| q.unit_id == it.unit_id && q.kind == it.kind) {
            Some(q) => q.minutes += it.minutes,
            None => queue.push(PlanItem { title: lesson_title(view, it), ..it.clone() }),
        }
    }

    // Room for the recap: about 1 minute per 6 studied, at most 10; none in a session under 20 minutes.
    let reserve = if minutes >= 20 { (minutes / 7).min(RECAP_MINUTES) } else { 0 };
    let mut left = minutes - reserve;
    let mut blocks = Vec::new();
    let mut studied = 0u16;
    let (mut since_recall, mut since_break) = (0u16, 0u16);
    for it in queue {
        let due_break = since_break >= BREAK_EVERY;
        let due_recall = !due_break && since_recall >= SESSION_RECALL_EVERY;
        let pause = if due_break {
            BREAK_MINUTES
        } else if due_recall {
            RECALL_MINUTES
        } else {
            0
        };
        let room = left.saturating_sub(pause);
        let take = if it.minutes <= room {
            it.minutes
        } else if it.kind == PlanItemKind::Learn && i64::from(room) >= MIN_LEARN_PART {
            room
        } else {
            // Doesn't fit: stop here rather than jump ahead of its prerequisites.
            break;
        };
        if due_break {
            blocks.push(block(PlanItemKind::Break, None, "Break".into(), BREAK_MINUTES, None));
            since_break = 0;
        } else if due_recall {
            blocks.push(block(
                PlanItemKind::Review,
                None,
                "Recall: what you just covered".into(),
                RECALL_MINUTES,
                None,
            ));
            since_recall = 0;
        }
        blocks.push(block(it.kind, it.unit_id, it.title, take, it.depth));
        left -= pause + take;
        studied += take;
        since_recall += take;
        since_break += take;
    }
    // The recap fits what was studied; the rest of the time goes to reviews.
    let recap = reserve.min(studied.div_ceil(6));
    left += reserve - recap;
    if left > 0 {
        blocks.push(block(PlanItemKind::Review, None, "Review due cards".into(), left, None));
    }
    if recap > 0 {
        blocks.push(block(PlanItemKind::Recap, None, "Recap: what you covered".into(), recap, None));
    }
    blocks
}

fn lesson_title(view: &CourseView, it: &PlanItem) -> String {
    let title = it
        .unit_id
        .as_deref()
        .and_then(|id| view.units.iter().find(|u| u.id == id))
        .map_or_else(|| it.title.clone(), |u| u.title.clone());
    match it.depth {
        Some(Depth::OnceOver) | None => format!("Once-over: {title}"),
        Some(Depth::Condensed) => format!("Learn: {title} (condensed)"),
        Some(Depth::Full) => format!("Learn: {title}"),
    }
}

fn block(kind: PlanItemKind, unit_id: Option<Id>, title: String, minutes: u16, depth: Option<Depth>) -> CramBlock {
    CramBlock {
        kind,
        unit_id,
        title,
        minutes,
        depth,
        status: CramBlockStatus::Pending,
        chat_id: None,
        started_at: None,
    }
}

// ───────────────────────────── selection ─────────────────────────────

/// A unit not yet known, scored.
struct Cand<'a> {
    unit: &'a Unit,
    level: Option<Familiarity>,
    /// weight × gap.
    points: f64,
    /// points × (1 + 0.5 × share of the other candidates depending on it).
    worth: f64,
    pinned: bool,
    /// Once-over minutes still needed: 0 when it was already gone over before today.
    floor: u16,
    condensed: u16,
    full: u16,
    /// Candidate prerequisites (indices).
    prereqs: Vec<usize>,
    /// Candidates depending directly on it (indices).
    dependents: Vec<usize>,
}

impl Cand<'_> {
    fn cost(&self, depth: Option<Depth>) -> u16 {
        match depth {
            None => 0,
            Some(Depth::OnceOver) => self.floor,
            Some(Depth::Condensed) => self.condensed,
            Some(Depth::Full) => self.full,
        }
    }
}

fn cover(depth: Option<Depth>) -> f64 {
    match depth {
        None => 0.0,
        Some(Depth::OnceOver) => 0.4,
        Some(Depth::Condensed) => 0.8,
        Some(Depth::Full) => 1.0,
    }
}

fn deeper(depth: Depth) -> Option<Depth> {
    match depth {
        Depth::OnceOver => Some(Depth::Condensed),
        Depth::Condensed => Some(Depth::Full),
        Depth::Full => None,
    }
}

/// Units not yet mastered, not marked Known, not excluded, in `view.units` order.
fn candidates<'a>(view: &CourseView<'a>, clock: Clock) -> Vec<Cand<'a>> {
    let states = raw_states(view, clock);
    let today = clock.day_number(clock.now);
    let picked: Vec<_> = view
        .units
        .iter()
        .zip(&states)
        .filter(|(u, _)| {
            u.flag != Some(UnitFlag::Excluded) && u.mastered_at.is_none() && !u.tested_out && !known_unproven(u)
        })
        .collect();
    let index: HashMap<&str, usize> = picked.iter().enumerate().map(|(i, (u, _))| (u.id.as_str(), i)).collect();
    let others = picked.len().saturating_sub(1).max(1) as f64;
    let mut cands: Vec<Cand> = picked
        .iter()
        .map(|&(u, s)| {
            let level = u.prior.as_ref().map(|p| p.level);
            let base = if level == Some(Familiarity::Partial) { 0.5 } else { 1.0 };
            let gap = if s.mastery > 0.0 { (base * (1.0 - s.mastery)).max(MIN_GAP) } else { base };
            let dependents = descendants(view.prereqs, &u.id).iter().filter(|d| index.contains_key(d.as_str())).count();
            let points = f64::from(u.weight.max(1)) * gap;
            let once = if u.weight >= 3 { ONCE_OVER_HEAVY_MINUTES } else { ONCE_OVER_MINUTES };
            let full = plan::learn_minutes_at(u, level).max(once + 2);
            let condensed = ((CONDENSED_SHARE * f64::from(full)).round() as u16)
                .clamp(CONDENSED_MIN, CONDENSED_MAX)
                .max(once + 1)
                .min(full);
            // Gone over before today, with cards reviewed or a quiz taken: the floor is already met.
            let seen = u.started_at.is_some_and(|at| clock.day_number(at) < today)
                && (s.cards_total > s.cards_new || s.best_checkpoint.is_some());
            Cand {
                unit: u,
                level,
                points,
                // Struggling with it (said during Find what you know): it counts for more, like a weak spot.
                worth: points * (1.0 + 0.5 * dependents as f64 / others) * if u.struggling { 1.5 } else { 1.0 },
                pinned: u.flag == Some(UnitFlag::Pinned),
                floor: if seen { 0 } else { once },
                condensed,
                full,
                prereqs: Vec::new(),
                dependents: Vec::new(),
            }
        })
        .collect();
    for p in view.prereqs {
        if let (Some(&f), Some(&t)) = (index.get(p.from.as_str()), index.get(p.to.as_str()))
            && f != t
            && !cands[t].prereqs.contains(&f)
        {
            cands[t].prereqs.push(f);
            cands[f].dependents.push(t);
        }
    }
    cands
}

/// Unmet prerequisites of candidate `i` at `depth`: candidates not covered beyond a once-over. Only lessons beyond a
/// once-over fold them in.
fn refreshers(cands: &[Cand], depths: &[Option<Depth>], i: usize, depth: Option<Depth>) -> usize {
    if depth < Some(Depth::Condensed) {
        return 0;
    }
    cands[i].prereqs.iter().filter(|&&p| depths[p] < Some(Depth::Condensed)).count()
}

fn refresher_minutes(n: usize) -> i64 {
    i64::from(REFRESHER_MINUTES) * n as i64
}

/// Depth per candidate within `budget` minutes: the once-over floor for all (pinned first, then by density when it
/// doesn't fit, the rest skipped), then upgrades by density up to `max_depth`.
fn choose(cands: &[Cand], budget: i64, max_depth: Depth) -> Vec<Option<Depth>> {
    let n = cands.len();
    let mut depths = vec![None; n];
    let floor_total: i64 = cands.iter().map(|c| i64::from(c.floor)).sum();
    let mut left = budget;
    if floor_total > budget {
        let density = |c: &Cand| c.worth * cover(Some(Depth::OnceOver)) / f64::from(c.floor.max(1));
        let mut order: Vec<usize> = (0..n).collect();
        order.sort_by(|&a, &b| {
            cands[b]
                .pinned
                .cmp(&cands[a].pinned)
                .then(density(&cands[b]).total_cmp(&density(&cands[a])))
                .then(a.cmp(&b))
        });
        for i in order {
            let cost = i64::from(cands[i].floor);
            if cands[i].pinned || cost <= left {
                depths[i] = Some(Depth::OnceOver);
                left -= cost;
            }
        }
        return depths;
    }
    depths.fill(Some(Depth::OnceOver));
    left -= floor_total;

    loop {
        let mut best: Option<(bool, f64, usize, Depth, i64)> = None;
        for (i, c) in cands.iter().enumerate() {
            let Some(next) = depths[i].and_then(deeper).filter(|&d| d <= max_depth) else { continue };
            let now = depths[i];
            let mut dc = i64::from(c.cost(Some(next))) + refresher_minutes(refreshers(cands, &depths, i, Some(next)))
                - i64::from(c.cost(now))
                - refresher_minutes(refreshers(cands, &depths, i, now));
            if now < Some(Depth::Condensed) {
                // Covering it properly saves the refreshers of dependents already deepened.
                dc -= refresher_minutes(c.dependents.iter().filter(|&&d| depths[d] >= Some(Depth::Condensed)).count());
            }
            if dc > left {
                continue;
            }
            let density = c.worth * (cover(Some(next)) - cover(now)) / dc.max(1) as f64;
            let better = best.is_none_or(|(pinned, d, ..)| (c.pinned, density) > (pinned, d));
            if better {
                best = Some((c.pinned, density, i, next, dc));
            }
        }
        let Some((_, _, i, next, dc)) = best else { break };
        depths[i] = Some(next);
        left -= dc;
    }
    depths
}

/// Candidate ids in learning order: prerequisites first, then pinned units, then the ones the learner is struggling
/// with, once-overs before deeper lessons (a deeper lesson moves up when a once-over needs it), then the course order.
fn learning_order(view: &CourseView, cands: &[Cand], ids: &[Id], deep: &HashSet<&str>) -> Vec<Id> {
    let topo: HashMap<Id, usize> =
        topo_order(view.units, view.prereqs).into_iter().enumerate().map(|(i, id)| (id, i)).collect();
    let pinned: HashSet<&str> = cands.iter().filter(|c| c.pinned).map(|c| c.unit.id.as_str()).collect();
    let units: Vec<Unit> = view.units.iter().filter(|u| ids.contains(&u.id)).cloned().collect();
    order_by(&units, view.prereqs, |u| {
        (!pinned.contains(u.id.as_str()), !u.struggling, deep.contains(u.id.as_str()), topo[&u.id])
    })
}

fn selection_of(view: &CourseView, cands: &[Cand], depths: &[Option<Depth>]) -> (Vec<UnitCoverage>, f64, Vec<Id>) {
    let ids_at = |pred: &dyn Fn(Option<Depth>) -> bool| -> Vec<Id> {
        cands.iter().zip(depths).filter(|(_, d)| pred(**d)).map(|(c, _)| c.unit.id.clone()).collect()
    };
    let deep: HashSet<&str> = cands
        .iter()
        .zip(depths)
        .filter(|(_, d)| **d > Some(Depth::OnceOver))
        .map(|(c, _)| c.unit.id.as_str())
        .collect();
    let mut order = learning_order(view, cands, &ids_at(&|d| d.is_some()), &deep);
    order.extend(learning_order(view, cands, &ids_at(&|d| d.is_none()), &HashSet::new()));
    let index: HashMap<&str, usize> = cands.iter().enumerate().map(|(i, c)| (c.unit.id.as_str(), i)).collect();
    let units = order
        .iter()
        .map(|id| {
            let i = index[id.as_str()];
            let c = &cands[i];
            let refresh: Vec<Id> = if depths[i] >= Some(Depth::Condensed) {
                c.prereqs
                    .iter()
                    .filter(|&&p| depths[p] < Some(Depth::Condensed))
                    .map(|&p| cands[p].unit.id.clone())
                    .collect()
            } else {
                Vec::new()
            };
            let minutes = c.cost(depths[i]) + REFRESHER_MINUTES * refresh.len() as u16;
            UnitCoverage { unit_id: id.clone(), depth: depths[i], minutes, refreshers: refresh, pinned: c.pinned }
        })
        .collect();
    let total: f64 = cands.iter().map(|c| c.points).sum();
    let covered: f64 = cands.iter().zip(depths).map(|(c, &d)| c.points * cover(d)).sum();
    let coverage = if total > 0.0 { covered / total } else { 1.0 };
    let skipped: HashSet<&str> =
        cands.iter().zip(depths).filter(|(_, d)| d.is_none()).map(|(c, _)| c.unit.id.as_str()).collect();
    let scope = view
        .units
        .iter()
        .filter(|u| u.flag != Some(UnitFlag::Excluded) && !skipped.contains(u.id.as_str()))
        .map(|u| u.id.clone())
        .collect();
    (units, coverage, scope)
}

/// The unit an extra hour would add or deepen the most.
fn one_more_hour(cands: &[Cand], depths: &[Option<Depth>], budget: i64, max_depth: Depth) -> Option<Id> {
    let more = choose(cands, budget + 60, max_depth);
    cands
        .iter()
        .enumerate()
        .filter(|&(i, _)| more[i] > depths[i])
        .map(|(i, c)| (c.worth * (cover(more[i]) - cover(depths[i])), i))
        .max_by(|a, b| a.0.total_cmp(&b.0).then(b.1.cmp(&a.1)))
        .map(|(_, i)| cands[i].unit.id.clone())
}

// ───────────────────────────── scheduling ─────────────────────────────

struct Crunch {
    selection: Selection,
    days: Vec<PlanDay>,
    fit: PlanFit,
    notes: Vec<String>,
    headline: String,
}

/// A day of the plan while it is assembled.
struct Frame<'a> {
    day: Day,
    window: Option<&'a DayWindow>,
    head: Vec<PlanItem>,
    tail: Vec<PlanItem>,
    /// Due review cards first counted that day.
    reviews: u32,
    learning: bool,
    /// The plan reserves recall blocks and breaks around this day's lessons.
    recall: bool,
    breaks: bool,
    /// Learning minutes that fit after rituals, reviews, recall blocks and breaks.
    cap: i64,
}

fn ritual(kind: PlanItemKind, title: &str, minutes: u16) -> PlanItem {
    item(kind, None, title.into(), minutes)
}

fn recall_minutes(learning: i64) -> i64 {
    if learning <= 0 {
        return 0;
    }
    (learning + i64::from(RECALL_EVERY) - 1) / i64::from(RECALL_EVERY) * i64::from(RECALL_MINUTES)
}

fn break_count(learning: i64) -> i64 {
    learning.max(0) / i64::from(BREAK_EVERY)
}

/// The most learning minutes that fit in `room` with their recall blocks and breaks.
fn learning_cap(room: i64, recall: bool, breaks: bool) -> i64 {
    let overhead = |l: i64| {
        (if recall { recall_minutes(l) } else { 0 })
            + if breaks { break_count(l) * i64::from(BREAK_MINUTES) } else { 0 }
    };
    let mut l = room.max(0);
    while l > 0 && l + overhead(l) > room {
        l -= 1;
    }
    l
}

fn crunch(view: &CourseView, h: &Horizon, logs: &[ReviewLog], clock: Clock) -> Crunch {
    let course = view.course;
    let mode = h.mode;
    let mut notes = Vec::new();
    let review_seconds = plan::review_pace(logs, &mut notes);
    let today = clock.day_number(clock.now);
    let cands = candidates(view, clock);

    if mode == PlanMode::After {
        let due =
            view.cards.iter().filter(|c| !c.suspended && c.memory.phase != Phase::New && c.memory.due <= clock.now);
        let n = due.count();
        let mut day =
            PlanDay { day: day_string(today), available: 0, items: Vec::new(), is_exam_day: false, bedtime: None };
        if n > 0 {
            day.items.push(ritual(
                PlanItemKind::Review,
                &format!("Review {}", plural(n, "card")),
                plan::review_minutes(n as u32, review_seconds) as u16,
            ));
        }
        let cards = view.course.settings.flashcards;
        notes.push(if cards { "The exam is over: reviews only, no new learning." } else { "The exam is over." }.into());
        let scope = view.units.iter().map(|u| u.id.clone()).collect();
        return Crunch {
            selection: Selection { units: Vec::new(), coverage: 0.0, one_more_hour: None, scope },
            days: vec![day],
            fit: PlanFit::Open,
            notes,
            headline: if cards {
                "The exam is over. Reviews keep it fresh; set a new exam date to plan again."
            } else {
                "The exam is over. Set a new exam date to plan again."
            }
            .into(),
        };
    }
    let exam = h.exam_at.unwrap_or(clock.now);
    let exam_day = clock.day_number(exam);

    let max_depth = match mode {
        _ if h.usable_minutes < ESSENTIALS_ONLY_BELOW => Depth::OnceOver,
        PlanMode::LastLook => Depth::OnceOver,
        PlanMode::Sprint | PlanMode::OneNight => Depth::Condensed,
        _ => Depth::Full,
    };

    // Review cards due by the end of each day, each counted once.
    let mut pending: Vec<Ms> = view
        .cards
        .iter()
        .filter(|c| !c.suspended && c.memory.phase != Phase::New)
        .filter(|c| view.units.iter().any(|u| u.id == c.unit_id && u.flag != Some(UnitFlag::Excluded)))
        .map(|c| c.memory.due)
        .collect();
    let mut review_counts: Vec<u32> = Vec::new();
    for n in today..=exam_day {
        let end = clock.start_of_day_number(n + 1).min(exam);
        let before = pending.len();
        pending.retain(|&due| due > end);
        review_counts.push((before - pending.len()) as u32);
    }

    let unproven = view.units.iter().any(|u| u.mastered_at.is_none() && !u.tested_out);
    let prime = course.settings.pretest
        && course.priming == PrimingStatus::NotStarted
        && unproven
        && mode != PlanMode::LastLook;
    let study_days: Vec<&DayWindow> = h.days.iter().filter(|d| !d.exam_day).collect();
    let eve = study_days.last().map(|d| d.day.clone());
    let mock_day = (mode == PlanMode::FullOver && course.settings.mock_exam_days_before > 0)
        .then(|| day_string(exam_day - i64::from(course.settings.mock_exam_days_before)));

    // `squeeze` trims rituals so the once-over floor fits: 1 drops the optional ones (spaced review, mocks,
    // consolidation, Find what you know) and recall blocks (once-overs carry their own recall cards), 2 also
    // shortens the recap and warm-up and lets exam morning hold lessons, 3 keeps only lessons.
    let frames_with = |mini_mock: bool, squeeze: u8| -> Vec<Frame> {
        let mut seen_study_day = false;
        let recap_minutes = if squeeze >= 2 { RECAP_MINUTES / 2 } else { RECAP_MINUTES };
        (today..=exam_day)
            .enumerate()
            .map(|(i, n)| {
                let day = day_string(n);
                let window = h.days.iter().find(|w| w.day == day);
                let mut f = Frame {
                    day,
                    window,
                    head: Vec::new(),
                    tail: Vec::new(),
                    reviews: review_counts[i],
                    learning: false,
                    recall: squeeze == 0,
                    breaks: squeeze < 3,
                    cap: 0,
                };
                let Some(w) = window else { return f };
                if prime && i == 0 && squeeze == 0 {
                    f.head.push(ritual(PlanItemKind::Prime, "Find what you know", plan::PRIME_MINUTES));
                }
                if mode == PlanMode::LastLook {
                    return f;
                }
                let is_eve = eve.as_deref() == Some(f.day.as_str());
                if w.exam_day {
                    let morning = exam - w.start >= MORNING_LEARNING_MIN * MINUTE || squeeze >= 2;
                    let warmup = if squeeze >= 2 { WARMUP_MINUTES / 2 } else { WARMUP_MINUTES };
                    if squeeze >= 3 {
                        f.learning = true;
                    } else if mode == PlanMode::Sprint || morning {
                        if mode != PlanMode::Sprint {
                            f.head.push(ritual(PlanItemKind::Warmup, "Warm-up: recall and the cram sheet", warmup));
                        }
                        f.learning = true;
                        if squeeze == 0 {
                            f.tail.push(ritual(PlanItemKind::Recap, "Recap: what you covered", recap_minutes));
                        }
                        if mode == PlanMode::Sprint || squeeze == 0 {
                            f.tail.push(ritual(PlanItemKind::LastLook, "Last look: the cram sheet", LAST_LOOK_MINUTES));
                        }
                    } else {
                        let minutes = u16::try_from(w.minutes).unwrap_or(u16::MAX).min(warmup);
                        f.head.push(ritual(PlanItemKind::Warmup, "Warm-up: recall and the cram sheet", minutes));
                    }
                    return f;
                }
                f.learning = true;
                if squeeze >= 3 {
                    return f;
                }
                if matches!(mode, PlanMode::Short | PlanMode::FullOver) && seen_study_day && squeeze == 0 {
                    f.head.push(ritual(
                        PlanItemKind::Review,
                        "Spaced review: earlier days' units",
                        SPACED_REVIEW_MINUTES,
                    ));
                }
                seen_study_day = true;
                if squeeze == 0 {
                    if mock_day.as_deref() == Some(f.day.as_str()) && !is_eve {
                        f.tail.push(ritual(PlanItemKind::Mock, "Mock exam", plan::MOCK_MINUTES));
                    }
                    if is_eve && mini_mock {
                        f.tail.push(ritual(PlanItemKind::MiniMock, "Mini mock: covered units", MINI_MOCK_MINUTES));
                    }
                    if is_eve && mode == PlanMode::FullOver {
                        let states = raw_states(view, clock);
                        let title = plan::consolidate_title(view.units, &states);
                        f.tail.push(item(PlanItemKind::Consolidate, None, title, plan::CONSOLIDATE_MINUTES));
                    }
                }
                let recap = if is_eve && mode == PlanMode::OneNight {
                    "Recall tonight's units before bed"
                } else {
                    "Recap: today's units"
                };
                f.tail.push(ritual(PlanItemKind::Recap, recap, recap_minutes));
                f
            })
            .map(|mut f| {
                let Some(w) = f.window else { return f };
                // Drop optional rituals that don't fit the day, least important first.
                let fixed = |f: &Frame| -> i64 { f.head.iter().chain(&f.tail).map(|it| i64::from(it.minutes)).sum() };
                for kind in [
                    PlanItemKind::Review,
                    PlanItemKind::Mock,
                    PlanItemKind::Consolidate,
                    PlanItemKind::MiniMock,
                    PlanItemKind::Prime,
                    PlanItemKind::Recap,
                ] {
                    if fixed(&f) <= i64::from(w.minutes) {
                        break;
                    }
                    f.head.retain(|it| it.kind != kind);
                    f.tail.retain(|it| it.kind != kind);
                }
                let reviews = plan::review_minutes(f.reviews, review_seconds);
                if f.learning {
                    f.cap = learning_cap(i64::from(w.minutes) - fixed(&f) - reviews, f.recall, f.breaks);
                }
                f
            })
            .collect()
    };
    let budget_of = |frames: &[Frame]| -> i64 { frames.iter().map(|f| f.cap).sum() };

    // The floor comes before rituals: trim them until a once-over of every unit fits (or nothing is left to trim).
    let floor: i64 = cands.iter().map(|c| i64::from(c.floor)).sum();
    let try_mini_mock = mode == PlanMode::Short && eve.is_some();
    let mut squeeze = 0;
    let mut frames = frames_with(try_mini_mock, squeeze);
    while mode != PlanMode::LastLook && squeeze < 3 && budget_of(&frames) < floor {
        squeeze += 1;
        frames = frames_with(false, squeeze);
    }
    let mut budget = if mode == PlanMode::LastLook { i64::from(h.usable_minutes) } else { budget_of(&frames) };
    let mut depths = choose(&cands, budget, max_depth);
    // Mini mock (Short): only if enough covered units are learned beyond a once-over by the evening before.
    let mut mini_mock = try_mini_mock && squeeze == 0;
    if mini_mock && learned_share(&depths) < MINI_MOCK_LEARNED_SHARE {
        mini_mock = false;
        frames = frames_with(false, squeeze);
        budget = budget_of(&frames);
        depths = choose(&cands, budget, max_depth);
    }
    if squeeze > 0 {
        notes.push("Time is short: rituals are trimmed so every unit gets a once-over.".into());
    }

    // Place lessons; when whole once-overs leave gaps at the end of a day, plan with that much less.
    let mut placed = place(&cands, &depths, &frames, view);
    for _ in 0..6 {
        if placed.unplaced == 0 || mode == PlanMode::LastLook {
            break;
        }
        budget -= placed.unplaced;
        depths = choose(&cands, budget, max_depth);
        placed = place(&cands, &depths, &frames, view);
    }

    let (units, coverage, scope) = selection_of(view, &cands, &depths);
    let selection =
        Selection { units, coverage, one_more_hour: one_more_hour(&cands, &depths, budget, max_depth), scope };

    // Assemble the days.
    // A lesson is done today once something of it was practiced today (a card reviewed, a quiz taken); merely
    // opening it is not enough.
    let covered_today = |id: &str| {
        view.cards
            .iter()
            .any(|c| c.unit_id == id && c.memory.last_review.is_some_and(|at| clock.day_number(at) == today))
            || view.checkpoints.iter().any(|r| r.unit_id == id && clock.day_number(r.at) == today)
    };
    let nothing_due =
        !view.cards.iter().any(|c| !c.suspended && c.memory.phase != Phase::New && c.memory.due <= clock.now);
    let mut days = Vec::new();
    for (i, f) in frames.into_iter().enumerate() {
        let mut items = f.head;
        let mut learned: i64 = 0;
        for mut it in placed.items.iter().filter(|(d, _)| *d == i).map(|(_, it)| it.clone()) {
            learned += i64::from(it.minutes);
            if i == 0 {
                it.done = it.unit_id.as_deref().is_some_and(covered_today);
            }
            items.push(it);
        }
        if mode == PlanMode::LastLook && f.window.is_some() && i == first_window(&h.days, today, clock) {
            let look = u16::try_from(h.usable_minutes).unwrap_or(u16::MAX).min(LAST_LOOK_MINUTES);
            items.push(ritual(PlanItemKind::LastLook, "Last look: the cram sheet", look));
            let rest = u16::try_from(h.usable_minutes).unwrap_or(u16::MAX) - look;
            if rest > 0 {
                items.push(ritual(PlanItemKind::Review, "Rapid recall: top units and your confident misses", rest));
            }
        } else if f.reviews > 0 || (learned > 0 && f.recall) {
            let recall = if f.recall { recall_minutes(learned) as u16 } else { 0 };
            let review = plan::review_minutes(f.reviews, review_seconds) as u16;
            let title = match (recall > 0, f.reviews > 0) {
                (true, true) => format!("Recall between lessons, review {}", plural(f.reviews as usize, "card")),
                (true, false) => "Recall between lessons".into(),
                _ => format!("Review {}", plural(f.reviews as usize, "card")),
            };
            let mut it = ritual(PlanItemKind::Review, &title, recall + review);
            it.done = i == 0 && learned == 0 && nothing_due;
            items.push(it);
        }
        let breaks = if f.breaks { break_count(learned) } else { 0 };
        if breaks > 0 {
            let title = if breaks == 1 { "Break".to_string() } else { format!("{breaks} short breaks") };
            items.push(ritual(PlanItemKind::Break, &title, (breaks as u16) * BREAK_MINUTES));
        }
        items.extend(f.tail);
        let is_exam_day = f.window.is_some_and(|w| w.exam_day) || today + i as i64 == exam_day;
        if items.is_empty() && !is_exam_day {
            items.push(ritual(PlanItemKind::Rest, "Rest", 0));
        }
        days.push(PlanDay {
            day: f.day,
            available: f.window.map_or(0, |w| u16::try_from(w.minutes).unwrap_or(u16::MAX)),
            items,
            is_exam_day,
            bedtime: f.window.and_then(|w| w.bedtime).map(|b| hhmm(b, clock, true)),
        });
    }

    // Notes, fit and the headline.
    let titles = |pred: &dyn Fn(Option<Depth>) -> bool| -> Vec<&str> {
        cands.iter().zip(&depths).filter(|(_, d)| pred(**d)).map(|(c, _)| c.unit.title.as_str()).collect()
    };
    let skipped = titles(&|d| d.is_none());
    let deep = titles(&|d| d > Some(Depth::OnceOver)).len();
    if cands.is_empty() {
        notes.push("Every unit is learned or known: the plan is reviews and rituals.".into());
    } else if skipped.is_empty() {
        notes.push("Every unit gets at least a once-over before the exam.".into());
    } else {
        notes.push(format!(
            "Even a once-over of every unit doesn't fit: {} skipped ({}).",
            plural(skipped.len(), "unit"),
            skipped.join(", ")
        ));
    }
    for w in h.days.iter().filter(|w| w.capped && !w.exam_day) {
        let n = clock.day_number(w.start);
        notes.push(format!(
            "{} is capped at your {} study minutes; raise it for that day to go deeper.",
            WEEKDAYS[weekday(n)],
            w.minutes
        ));
    }
    if let Some(w) = study_days.last()
        && let Some(b) = w.bedtime
    {
        notes.push(format!(
            "Bed by {} the night before: at least 7 hours of sleep before the exam.",
            hhmm(b, clock, false)
        ));
    }
    if mode == PlanMode::Short {
        if mini_mock {
            notes.push("A mini mock on the evening before: most covered units are learned by then.".into());
        } else {
            notes.push(
                "No mini mock: fewer than 60% of the covered units are learned beyond a once-over by then.".into(),
            );
        }
    }
    let used: u32 = days
        .iter()
        .flat_map(|d| &d.items)
        .filter(|it| it.kind != PlanItemKind::Prime)
        .map(|it| u32::from(it.minutes))
        .sum();
    let fit = if skipped.is_empty() {
        if used > 0 && f64::from(used) >= 0.85 * f64::from(h.usable_minutes) {
            PlanFit::Tight
        } else {
            PlanFit::Comfortable
        }
    } else {
        let short_minutes =
            cands.iter().zip(&depths).filter(|(_, d)| d.is_none()).map(|(c, _)| u32::from(c.floor)).sum();
        PlanFit::Over { short_minutes }
    };
    let when = exam_moment(exam, clock);
    let time = hours(h.usable_minutes);
    let headline = if mode == PlanMode::LastLook {
        format!("You have about {time} before {when}: a last look at the cram sheet and quick recall, no new topics.")
    } else if cands.is_empty() {
        format!("You have about {time} before {when}. Everything is learned; keep it fresh with reviews.")
    } else if !skipped.is_empty() {
        let covered = cands.len() - skipped.len();
        format!(
            "You have about {time} before {when}. Covering these {} gets you the most; the other {} you'll skip.",
            plural(covered, "unit"),
            skipped.len()
        )
    } else if deep == 0 {
        format!(
            "You have about {time} before {when}. Every one of the {} gets a once-over.",
            plural(cands.len(), "unit")
        )
    } else {
        format!(
            "You have about {time} before {when}. Every one of the {} gets at least a once-over; {deep} go deeper.",
            plural(cands.len(), "unit")
        )
    };
    Crunch { selection, days, fit, notes, headline }
}

fn first_window(windows: &[DayWindow], today: i64, clock: Clock) -> usize {
    windows.first().map_or(0, |w| (clock.day_number(w.start) - today) as usize)
}

/// Share of covered units learned beyond a once-over.
fn learned_share(depths: &[Option<Depth>]) -> f64 {
    let covered = depths.iter().filter(|d| d.is_some()).count();
    if covered == 0 {
        return 0.0;
    }
    depths.iter().filter(|&&d| d > Some(Depth::OnceOver)).count() as f64 / covered as f64
}

struct Placed {
    /// (frame index, item) in learning order.
    items: Vec<(usize, PlanItem)>,
    unplaced: i64,
}

/// Lays lessons into the days in learning order; a lesson longer than the room left splits across days.
fn place(cands: &[Cand], depths: &[Option<Depth>], frames: &[Frame], view: &CourseView) -> Placed {
    let (units, ..) = selection_of(view, cands, depths);
    let mut used = vec![0i64; frames.len()];
    let mut d = 0;
    let mut items: Vec<(usize, PlanItem)> = Vec::new();
    let mut unplaced = 0;
    let title_of: HashMap<&str, &str> = cands.iter().map(|c| (c.unit.id.as_str(), c.unit.title.as_str())).collect();
    for u in &units {
        let Some(depth) = u.depth else { continue };
        let mut remaining = i64::from(u.minutes);
        if remaining == 0 {
            continue;
        }
        let mut parts: Vec<(usize, i64)> = Vec::new();
        while remaining > 0 {
            if d >= frames.len() {
                unplaced += remaining;
                break;
            }
            let room = frames[d].cap - used[d];
            let splittable = depth > Depth::OnceOver && room >= MIN_LEARN_PART && remaining - room >= MIN_LEARN_PART;
            if remaining <= room || splittable {
                let take = remaining.min(room);
                parts.push((d, take));
                used[d] += take;
                remaining -= take;
            } else {
                d += 1;
            }
        }
        let title = title_of[u.unit_id.as_str()];
        let n = parts.len();
        for (k, (day, take)) in parts.into_iter().enumerate() {
            let (kind, verb) = if depth == Depth::OnceOver {
                (PlanItemKind::OnceOver, "Once-over")
            } else {
                (PlanItemKind::Learn, "Learn")
            };
            let mut t = format!("{verb}: {title}");
            if n > 1 {
                t.push_str(&format!(" ({}/{n})", k + 1));
            }
            let mut it = item(kind, Some(u.unit_id.clone()), t, take as u16);
            it.depth = Some(depth);
            items.push((day, it));
        }
    }
    Placed { items, unplaced }
}

// ───────────────────────────── time formatting ─────────────────────────────

/// Minutes after midnight of `HH:MM`.
fn parse_hhmm(s: &str) -> Option<i64> {
    let (h, m) = s.trim().split_once(':')?;
    let (h, m): (i64, i64) = (h.parse().ok()?, m.parse().ok()?);
    ((0..24).contains(&h) && (0..60).contains(&m)).then_some(h * 60 + m)
}

/// Local time of day: `23:30` (`padded`) or `8:00`.
fn hhmm(at: Ms, clock: Clock, padded: bool) -> String {
    let minutes = (at + Ms::from(clock.offset_min) * MINUTE).rem_euclid(DAY) / MINUTE;
    if padded {
        format!("{:02}:{:02}", minutes / 60, minutes % 60)
    } else {
        format!("{}:{:02}", minutes / 60, minutes % 60)
    }
}

/// "Thursday 8:00".
fn exam_moment(exam: Ms, clock: Clock) -> String {
    format!("{} {}", WEEKDAYS[weekday(clock.day_number(exam))], hhmm(exam, clock, false))
}

/// "45 min", "1 h", "6 h".
fn hours(minutes: u32) -> String {
    if minutes < 90 { format!("{minutes} min") } else { format!("{} h", (minutes + 30) / 60) }
}

#[cfg(test)]
mod tests;
