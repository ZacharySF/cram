//! Review sessions: what to study now, and applying a grade.

use std::collections::{HashMap, HashSet};

use crate::fsrs::{self, Params, Weights};
use crate::graph::{count, topo_order, unit_states};
use crate::{
    Card, CardKind, Clock, Confidence, Course, CourseView, DAY, Day, GradeInput, GradeResult, Id, Memory, Ms, Phase,
    Rating, ReviewItem, ReviewLog, ReviewQuery, ReviewQueue, ReviewReason, Unit, UnitStatus,
};

/// Lapses at which a card becomes a leech.
pub const LEECH_LAPSES: u32 = 6;

const REVIEW_SECONDS: u32 = 15;
const NEW_SECONDS: u32 = 30;
const LONG_CARD_SECONDS: u32 = 60;

/// Builds a review session: due cards (recall ≤ target) first, ordered by lowest recall and exam weight,
/// interleaved across units (never two cards of the same unit back to back when avoidable), then new cards
/// from units being learned (Learning status, in topo order) up to `new_cards_per_day` minus `new_seen_today`,
/// capped at `minutes` (15 s per review card, 30 s per new, 60 s per Explain/Problem card).
/// `extra`: if nothing is due, fill with the lowest-recall reviewed cards (reason Extra).
///
/// "Due" means the card's scheduled time has come: Review cards at the forgetting point (reason Due) or pulled
/// forward by the exam cap (BeforeExam), Relearning cards (Relearn) and Learning-step cards (New).
/// Suspended cards never appear.
pub fn queue(view: &CourseView, q: &ReviewQuery, new_seen_today: u32, clock: Clock) -> ReviewQueue {
    let view = &view.studied();
    let course = view.course;
    let settings = &course.settings;
    let params = view.params();
    let now = clock.now;
    let scope: HashSet<&str> = q.unit_ids.iter().map(String::as_str).collect();
    let units: HashMap<&str, &Unit> = view
        .units
        .iter()
        .filter(|u| scope.is_empty() || scope.contains(u.id.as_str()))
        .map(|u| (u.id.as_str(), u))
        .collect();
    let cards: Vec<&Card> =
        view.cards.iter().filter(|c| !c.suspended && units.contains_key(c.unit_id.as_str())).collect();
    let weight = |c: &Card| f64::from(units[c.unit_id.as_str()].weight.max(1));

    let mut due: Vec<(&Card, ReviewReason, f64)> = cards
        .iter()
        .filter(|c| c.memory.phase != Phase::New && c.memory.due <= now)
        .map(|&c| {
            let recall = params.recall(&c.memory, now);
            let reason = match c.memory.phase {
                Phase::Relearning => ReviewReason::Relearn,
                Phase::Learning => ReviewReason::New,
                _ if recall <= params.retention => ReviewReason::Due,
                _ => ReviewReason::BeforeExam,
            };
            (c, reason, recall)
        })
        .collect();
    // Most urgent first: low recall on heavily weighted units.
    due.sort_by(|a, b| {
        let urgency = |(c, _, r): &(&Card, ReviewReason, f64)| (1.0 - r) * weight(c);
        urgency(b).total_cmp(&urgency(a)).then(a.0.memory.due.cmp(&b.0.memory.due)).then(a.0.id.cmp(&b.0.id))
    });
    let due_total = due.len();

    let states = unit_states(view, clock);
    let learning: HashSet<&str> =
        states.iter().filter(|s| s.status == UnitStatus::Learning).map(|s| s.unit_id.as_str()).collect();
    let new_room = usize::from(settings.new_cards_per_day).saturating_sub(new_seen_today as usize);
    let mut new: Vec<(&Card, ReviewReason, f64)> = Vec::new();
    for unit_id in topo_order(view.units, view.prereqs) {
        if !learning.contains(unit_id.as_str()) || !units.contains_key(unit_id.as_str()) {
            continue;
        }
        let mut unit_new: Vec<&Card> =
            cards.iter().copied().filter(|c| c.unit_id == unit_id && c.memory.phase == Phase::New).collect();
        unit_new.sort_by(|a, b| (a.created_at, &a.id).cmp(&(b.created_at, &b.id)));
        new.extend(unit_new.into_iter().map(|c| (c, ReviewReason::New, 1.0)));
    }
    new.truncate(new_room);

    let mut extra: Vec<(&Card, ReviewReason, f64)> = Vec::new();
    if q.extra && due.is_empty() {
        extra = cards
            .iter()
            .filter(|c| c.memory.phase != Phase::New)
            .map(|&c| (c, ReviewReason::Extra, params.recall(&c.memory, now)))
            .collect();
        extra.sort_by(|a, b| a.2.total_cmp(&b.2).then(weight(b.0).total_cmp(&weight(a.0))).then(a.0.id.cmp(&b.0.id)));
    }

    let mut ordered = interleave(due, None);
    let last = ordered.last().map(|(c, ..)| c.unit_id.clone());
    ordered.extend(interleave(new, last));
    let last = ordered.last().map(|(c, ..)| c.unit_id.clone());
    ordered.extend(interleave(extra, last));

    let budget = u32::from(q.minutes.unwrap_or(settings.session_minutes)) * 60;
    let exam = course.exam_at;
    let mut used = 0u32;
    let mut due_included = 0usize;
    let mut items = Vec::new();
    for (card, reason, recall) in ordered {
        let cost = seconds(card, reason);
        if used + cost > budget && !items.is_empty() {
            break;
        }
        used += cost;
        if !matches!(reason, ReviewReason::Extra) && card.memory.phase != Phase::New {
            due_included += 1;
        }
        items.push(ReviewItem {
            card: card.clone(),
            unit_title: units[card.unit_id.as_str()].title.clone(),
            reason,
            recall,
            next: fsrs::preview(&card.memory, now, &params, exam, fsrs::seed(&card.id)),
        });
    }

    ReviewQueue {
        items,
        minutes: u16::try_from(used.div_ceil(60)).unwrap_or(u16::MAX),
        more_due: count(due_total - due_included),
    }
}

fn seconds(card: &Card, reason: ReviewReason) -> u32 {
    match (card.kind, reason) {
        (CardKind::Explain | CardKind::Problem, _) => LONG_CARD_SECONDS,
        (_, ReviewReason::New) => NEW_SECONDS,
        _ => REVIEW_SECONDS,
    }
}

/// Keeps priority order but never puts two cards of the same unit back to back when another unit is waiting.
fn interleave<T>(items: Vec<(&Card, ReviewReason, T)>, mut last: Option<Id>) -> Vec<(&Card, ReviewReason, T)> {
    let mut pending = items;
    let mut out = Vec::with_capacity(pending.len());
    while !pending.is_empty() {
        let pick = pending.iter().position(|(c, ..)| last.as_deref() != Some(c.unit_id.as_str())).unwrap_or(0);
        let item = pending.remove(pick);
        last = Some(item.0.unit_id.clone());
        out.push(item);
    }
    out
}

/// Applies a grade: new Memory, the log row, requeue on Again (successive relearning), leech at 6 lapses.
/// `confident_error`: confidence Sure and rating Again → the card's next due is also capped to 1 day.
/// `weights`: the learner's scheduler weights.
///
/// `unit_weight` does not change scheduling: FSRS memory depends only on the card's own history.
pub fn grade(
    card: &Card,
    _unit_weight: u8,
    input: &GradeInput,
    course: &Course,
    weights: &Weights,
    clock: Clock,
    log_id: Id,
) -> (Card, ReviewLog, GradeResult) {
    let now = clock.now;
    let params = Params::with_weights(*weights, course.settings.target_retention);
    let predicted = params.recall(&card.memory, now);
    let confident_error = input.confidence == Some(Confidence::Sure) && input.rating == Rating::Again;
    let memory = apply(&card.memory, input.rating, confident_error, now, &params, course.exam_at, &card.id);
    let became_leech = !card.leech && memory.lapses >= LEECH_LAPSES;
    let updated = Card { memory, leech: card.leech || became_leech, ..card.clone() };
    let log = ReviewLog {
        id: log_id,
        card_id: card.id.clone(),
        unit_id: card.unit_id.clone(),
        at: now,
        rating: input.rating,
        confidence: input.confidence,
        response: input.response.clone(),
        predicted,
        elapsed_ms: input.elapsed_ms,
        confident_error,
    };
    let result = GradeResult { card: updated.clone(), requeue: input.rating == Rating::Again, became_leech };
    (updated, log, result)
}

/// One graded review of a card: the FSRS update, and the 1-day cap after a confident error.
fn apply(
    memory: &Memory,
    rating: Rating,
    confident_error: bool,
    at: Ms,
    params: &Params,
    exam: Option<Ms>,
    card_id: &str,
) -> Memory {
    let mut next = fsrs::review(memory, rating, at, params, exam, fsrs::seed(card_id));
    if confident_error {
        next.due = next.due.min(at + DAY);
    }
    next
}

/// A new card for a quiz answer the learner was sure about and got wrong, at `at`: the memory after a confident
/// error, so it comes back in the next review (within a day) whatever the unit's status, like a lapse in review.
pub fn seed_missed(at: Ms, params: &Params, exam: Option<Ms>, card_id: &str) -> Memory {
    apply(&fsrs::new_memory(at), Rating::Again, true, at, params, exam, card_id)
}

/// The card's memory recomputed with `params` from its review logs (`logs`: this card's, oldest first), as grading
/// them again in order would leave it. Without logs a New card stays New, a card a quiz seeded as a confident miss
/// (still in learning steps) is seeded again that way, and a card priming seeded as Known is seeded again at its
/// seed time (`last_review`, else `now`).
pub fn rebuild(card: &Card, logs: &[&ReviewLog], params: &Params, exam: Option<Ms>, now: Ms) -> Memory {
    let Some(first) = logs.first() else {
        let at = card.memory.last_review.unwrap_or(now);
        return match card.memory.phase {
            _ if card.memory.reps == 0 => Memory { model: fsrs::MODEL, ..card.memory },
            Phase::Learning | Phase::Relearning => seed_missed(at, params, exam, &card.id),
            _ => fsrs::seed_known(&fsrs::new_memory(at), at, params, exam, fsrs::seed(&card.id)),
        };
    };
    logs.iter().fold(fsrs::new_memory(first.at), |memory, log| {
        apply(&memory, log.rating, log.confident_error, log.at, params, exam, &card.id)
    })
}

/// How many of `cards` were seen for the first time on `day`.
pub fn new_seen_on(logs: &[ReviewLog], cards: &[Card], day: &Day, clock: Clock) -> u32 {
    let ids: HashSet<&str> = cards.iter().map(|c| c.id.as_str()).collect();
    let mut first: HashMap<&str, i64> = HashMap::new();
    for log in logs.iter().filter(|l| ids.contains(l.card_id.as_str())) {
        first.entry(log.card_id.as_str()).and_modify(|at| *at = (*at).min(log.at)).or_insert(log.at);
    }
    count(first.values().filter(|&&at| clock.day_of(at) == *day).count())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::testutil::*;
    use crate::{HOUR, MINUTE};

    fn query(minutes: Option<u16>, extra: bool) -> ReviewQuery {
        ReviewQuery { course_id: "c".into(), unit_ids: vec![], minutes, extra }
    }

    fn started(id: &str, created: i64) -> Unit {
        Unit { started_at: Some(NOW - DAY), ..unit(id, "M", 2, created) }
    }

    #[test]
    fn queue_interleaves_caps_new_and_skips_suspended() {
        let course = course(None);
        let units = vec![started("a", NOW), started("b", NOW + 1), unit("c", "M", 2, NOW + 2)];
        let mut cards = vec![
            reviewed_card("a1", "a", 1.0, 7.0),
            reviewed_card("a2", "a", 1.0, 6.5),
            reviewed_card("a3", "a", 1.0, 6.0),
            reviewed_card("b1", "b", 1.0, 5.5),
            reviewed_card("b2", "b", 1.0, 5.0),
            reviewed_card("a4", "a", 1.0, 30.0),
            reviewed_card("b3", "b", 50.0, 1.0),
        ];
        cards[5].suspended = true;
        for i in 0..5 {
            cards.push(new_card(&format!("an{i}"), "a"));
            cards.push(new_card(&format!("bn{i}"), "b"));
        }
        cards.push(new_card("cn0", "c"));
        let view = CourseView {
            course: &course,
            units: &units,
            prereqs: &[],
            cards: &cards,
            checkpoints: &[],
            weights: &crate::fsrs::DEFAULT_WEIGHTS,
        };

        let q = queue(&view, &query(Some(60), false), 17, clock());
        let ids: Vec<&str> = q.items.iter().map(|i| i.card.id.as_str()).collect();
        assert!(!ids.contains(&"a4"), "suspended");
        assert!(!ids.contains(&"b3"), "not due");
        assert!(!ids.contains(&"cn0"), "unit c is not being learned");
        // 5 due (a×3, b×2) interleaved: a b a b a; within a unit, lowest recall first.
        let units_seq: Vec<&str> = q.items[..5].iter().map(|i| i.card.unit_id.as_str()).collect();
        assert_eq!(units_seq, ["a", "b", "a", "b", "a"]);
        assert_eq!(ids[..5], ["a1", "b1", "a2", "b2", "a3"]);
        assert!(q.items[..5].iter().all(|i| i.reason == ReviewReason::Due && i.recall <= 0.9));
        // 20 per day − 17 seen = 3 new, in topo order (a first).
        assert_eq!(ids[5..], ["an0", "an1", "an2"]);
        assert!(q.items[5..].iter().all(|i| i.reason == ReviewReason::New && i.recall == 1.0));
        assert_eq!(q.more_due, 0);
        assert_eq!(q.minutes, 3, "5×15 s + 3×30 s = 165 s");
        let first = &q.items[0];
        assert!(first.next.again < first.next.hard && first.next.hard <= first.next.good);
        assert!(first.next.good <= first.next.easy);

        // New-card cap exhausted.
        let q = queue(&view, &query(Some(60), false), 25, clock());
        assert_eq!(q.items.len(), 5);

        // Minutes cap: 1 minute = 4 reviews; the rest is reported as more due.
        let q = queue(&view, &query(Some(1), false), 0, clock());
        assert_eq!(q.items.len(), 4);
        assert_eq!(q.more_due, 1);

        // Scope to unit b.
        let scoped = ReviewQuery { unit_ids: vec!["b".into()], ..query(Some(60), false) };
        let q = queue(&view, &scoped, 0, clock());
        assert!(q.items.iter().all(|i| i.card.unit_id == "b"));
        assert_eq!(q.items.len(), 2 + 5);
    }

    #[test]
    fn queue_weights_and_extra() {
        let course = course(None);
        let units = vec![Unit { weight: 3, ..started("heavy", NOW) }, Unit { weight: 1, ..started("light", NOW + 1) }];
        // Same recall, different weights: the heavier unit comes first.
        let cards = vec![reviewed_card("l", "light", 1.0, 3.0), reviewed_card("h", "heavy", 1.0, 3.0)];
        let view = CourseView {
            course: &course,
            units: &units,
            prereqs: &[],
            cards: &cards,
            checkpoints: &[],
            weights: &crate::fsrs::DEFAULT_WEIGHTS,
        };
        let q = queue(&view, &query(None, false), 0, clock());
        assert_eq!(q.items.iter().map(|i| i.card.id.as_str()).collect::<Vec<_>>(), ["h", "l"]);

        // Nothing due: empty unless extra, then lowest recall first.
        let cards = vec![reviewed_card("x", "light", 40.0, 10.0), reviewed_card("y", "heavy", 40.0, 2.0)];
        let view = CourseView { cards: &cards, ..view };
        assert!(queue(&view, &query(None, false), 0, clock()).items.is_empty());
        let q = queue(&view, &query(None, true), 0, clock());
        assert_eq!(q.items.iter().map(|i| i.card.id.as_str()).collect::<Vec<_>>(), ["x", "y"]);
        assert!(q.items.iter().all(|i| i.reason == ReviewReason::Extra));
        assert_eq!(q.more_due, 0);
    }

    #[test]
    fn queue_marks_relearn_and_before_exam() {
        let course = course(Some(NOW + 2 * DAY));
        let units = vec![started("a", NOW)];
        let mut relearn = reviewed_card("r", "a", 0.5, 0.01);
        relearn.memory.phase = Phase::Relearning;
        relearn.memory.due = NOW - MINUTE;
        // Strong card pulled forward by the exam cap: due, but recall still above target.
        let mut early = reviewed_card("e", "a", 30.0, 3.0);
        early.memory.due = NOW - HOUR;
        let cards = vec![relearn, early];
        let view = CourseView {
            course: &course,
            units: &units,
            prereqs: &[],
            cards: &cards,
            checkpoints: &[],
            weights: &crate::fsrs::DEFAULT_WEIGHTS,
        };
        let q = queue(&view, &query(None, false), 0, clock());
        let reason = |id: &str| q.items.iter().find(|i| i.card.id == id).unwrap().reason;
        assert_eq!(reason("r"), ReviewReason::Relearn);
        assert_eq!(reason("e"), ReviewReason::BeforeExam);
    }

    fn input(rating: Rating, confidence: Option<Confidence>) -> GradeInput {
        GradeInput { card_id: "a1".into(), rating, confidence, response: "my answer".into(), elapsed_ms: 4200 }
    }

    #[test]
    fn grade_logs_requeues_and_flags_leeches() {
        let course = course(None);
        let mut card = reviewed_card("a1", "a", 3.0, 3.0);
        card.memory.lapses = 5;
        let (updated, log, result) =
            grade(&card, 2, &input(Rating::Again, Some(Confidence::Sure)), &course, W, clock(), "L1".into());
        assert_eq!(updated.memory.phase, Phase::Relearning);
        assert_eq!(updated.memory.lapses, 6);
        assert!(updated.leech && result.became_leech && result.requeue);
        assert!(log.confident_error);
        assert_eq!((log.id.as_str(), log.card_id.as_str(), log.unit_id.as_str()), ("L1", "a1", "a"));
        assert!((log.predicted - fsrs::recall(&card.memory, NOW)).abs() < 1e-12);
        assert!(updated.memory.due <= NOW + DAY);
        assert_eq!(result.card, updated);

        // Already a leech: not "became" again.
        let (_, _, again) = grade(&updated, 2, &input(Rating::Again, None), &course, W, clock(), "L2".into());
        assert!(!again.became_leech);

        let (good, log, result) =
            grade(&card, 2, &input(Rating::Good, Some(Confidence::Sure)), &course, W, clock(), "L3".into());
        assert!(!log.confident_error && !result.requeue && !result.became_leech);
        assert_eq!(good.memory.phase, Phase::Review);
        assert!(good.memory.due > NOW + DAY);
    }

    #[test]
    fn confident_error_caps_due_to_a_day() {
        // A Learning card graded Again comes back in 1 min regardless; the cap only matters when FSRS would
        // schedule further out, which it never does for Again. Verify the cap holds in every phase.
        let course = course(None);
        for card in [new_card("a1", "a"), reviewed_card("a1", "a", 200.0, 100.0)] {
            let (updated, log, _) =
                grade(&card, 1, &input(Rating::Again, Some(Confidence::Sure)), &course, W, clock(), "L".into());
            assert!(log.confident_error);
            assert!(updated.memory.due <= NOW + DAY);
        }
    }

    fn log(card: &str, at: Ms, rating: Rating) -> ReviewLog {
        ReviewLog {
            id: format!("{card}{at}"),
            card_id: card.into(),
            unit_id: "a".into(),
            at,
            rating,
            confidence: None,
            response: String::new(),
            predicted: 1.0,
            elapsed_ms: 1000,
            confident_error: false,
        }
    }

    #[test]
    fn new_seen_counts_first_reviews_only() {
        let cards = vec![new_card("x", "a"), new_card("y", "a"), new_card("z", "a")];
        let logs = vec![
            log("x", NOW - HOUR, Rating::Good),
            log("x", NOW - 2 * HOUR, Rating::Good),
            log("y", NOW - DAY, Rating::Good),
            log("y", NOW, Rating::Good),
            log("z", NOW - 3 * HOUR, Rating::Good),
            log("other", NOW, Rating::Good),
        ];
        assert_eq!(new_seen_on(&logs, &cards, &clock().today(), clock()), 2);
        assert_eq!(new_seen_on(&logs, &cards, &clock().day_of(NOW - DAY), clock()), 1);
    }

    #[test]
    fn rebuild_replays_logs_like_grading_them() {
        let course = course(Some(NOW + 20 * DAY));
        let p = Params::new(course.settings.target_retention);
        let ratings = [
            (NOW - 9 * DAY, Rating::Good, None),
            (NOW - 9 * DAY + 10 * MINUTE, Rating::Good, None),
            (NOW - 4 * DAY, Rating::Again, Some(Confidence::Sure)),
            (NOW - 4 * DAY + 10 * MINUTE, Rating::Hard, None),
            (NOW - 4 * DAY + 25 * MINUTE, Rating::Good, None),
            (NOW - HOUR, Rating::Easy, None),
        ];
        let mut card = new_card("a1", "a");
        let mut logs = Vec::new();
        for (at, rating, confidence) in ratings {
            let clk = Clock { now: at, ..clock() };
            let (updated, log, _) =
                grade(&card, 2, &GradeInput { confidence, ..input(rating, None) }, &course, W, clk, "L".into());
            card = updated;
            logs.push(log);
        }
        let logs: Vec<&ReviewLog> = logs.iter().collect();
        // An FSRS-6 memory rebuilds to exactly what grading under FSRS-7 produced.
        let old = Card { memory: Memory { model: 6, stability_fast: 0.0, ..card.memory }, ..card.clone() };
        assert_eq!(rebuild(&old, &logs, &p, course.exam_at, NOW), card.memory);
        assert_eq!((card.memory.reps, card.memory.lapses, card.memory.model), (6, 1, fsrs::MODEL));

        // No logs: New stays New (and due), priming-seeded cards are seeded again at their seed time.
        let new = Card { memory: Memory { model: 6, ..fsrs::new_memory(NOW - DAY) }, ..new_card("n", "a") };
        assert_eq!(rebuild(&new, &[], &p, course.exam_at, NOW), fsrs::new_memory(NOW - DAY));
        let seeded_at = NOW - 2 * DAY;
        let seed_old = Card {
            memory: Memory { model: 6, stability: 2.3065, last_review: Some(seeded_at), reps: 1, ..new.memory },
            ..new
        };
        let reseeded = rebuild(&seed_old, &[], &p, course.exam_at, NOW);
        let expected = fsrs::seed_known(&fsrs::new_memory(seeded_at), seeded_at, &p, course.exam_at, fsrs::seed("n"));
        assert_eq!(reseeded, expected);
        assert_eq!((reseeded.phase, reseeded.last_review, reseeded.model), (Phase::Review, Some(seeded_at), 7));
    }

    #[test]
    fn a_quiz_answer_they_were_sure_about_comes_back_in_the_next_review() {
        let course = course(None);
        let p = Params::new(course.settings.target_retention);
        let at = NOW - HOUR;
        let memory = seed_missed(at, &p, None, "q");
        assert_eq!((memory.phase, memory.reps, memory.last_review), (Phase::Learning, 1, Some(at)));
        assert!(memory.due <= at + DAY);

        // A mastered unit shows no new cards, but this one is due like any other.
        let units = vec![Unit { mastered_at: Some(at), ..started("a", NOW) }];
        let card = Card { memory, ..new_card("q", "a") };
        let cards = vec![card.clone(), new_card("n", "a")];
        let view = CourseView {
            course: &course,
            units: &units,
            prereqs: &[],
            cards: &cards,
            checkpoints: &[],
            weights: &crate::fsrs::DEFAULT_WEIGHTS,
        };
        let q = queue(&view, &query(None, false), 0, clock());
        let ids: Vec<&str> = q.items.iter().map(|i| i.card.id.as_str()).collect();
        assert_eq!(ids, ["q"]);

        // Without review logs it rebuilds to the same seed, not to a Known one.
        assert_eq!(rebuild(&card, &[], &p, None, NOW), memory);
    }

    const W: &fsrs::Weights = &fsrs::DEFAULT_WEIGHTS;
}
