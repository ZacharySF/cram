//! FSRS-6 scheduler.
//!
//! Formulas and the 21 default weights follow the open-spaced-repetition reference implementation:
//! <https://github.com/open-spaced-repetition/py-fsrs/blob/main/fsrs/scheduler.py> (FSRS-6) and
//! <https://github.com/open-spaced-repetition/fsrs4anki/wiki/The-Algorithm>.
//!
//! - Forgetting curve `R(t, S) = (1 + F·t/S)^(−w20)` with `F = 0.9^(−1/w20) − 1`, so `R(S, S) = 0.9`.
//! - Initial stability `S0(G) = w[G−1]`; initial difficulty `D0(G) = w4 − e^(w5·(G−1)) + 1`, clamped to 1–10.
//! - Difficulty update: `ΔD = −w6·(G−3)`, linear damping `D' = D + ΔD·(10−D)/9`, mean reversion
//!   `D'' = w7·D0(Easy) + (1−w7)·D'`, clamped to 1–10.
//! - Recall stability: `S·(1 + e^w8·(11−D)·S^(−w9)·(e^(w10·(1−R))−1)·hard·easy)` (hard = w15, easy = w16).
//! - Forget stability: `min(w11·D^(−w12)·((S+1)^w13−1)·e^(w14·(1−R)), S / e^(w17·w18))`.
//! - Same-day (short-term) stability: `S·max(e^(w17·(G−3+w18))·S^(−w19), 1 if G ≥ Hard)`.
//! - Interval for target retention `r`: `S/F·(r^(1/decay)−1)` days, rounded, at least 1, at most the maximum.
//!
//! Learning steps are 1 min and 10 min, relearning is 10 min. The current step is derived from the scheduled gap
//! (`due − last_review`): `Memory` stores no step index and the two learning steps have distinct gaps.

use crate::{DAY, HOUR, MINUTE, Memory, Ms, NextDue, Phase, Rating};

/// FSRS-6 default weights (py-fsrs `DEFAULT_PARAMETERS`).
pub const DEFAULT_WEIGHTS: [f64; 21] = [
    0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629,
    1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542,
];

/// Reference default maximum interval, days.
const MAX_INTERVAL_DAYS: f64 = 36_500.0;
const STABILITY_MIN: f64 = 0.001;
const MIN_DIFFICULTY: f64 = 1.0;
const MAX_DIFFICULTY: f64 = 10.0;
/// Every card is reviewed at least once in this window before the exam.
const EXAM_WINDOW: Ms = 36 * HOUR;

const LEARNING_STEPS: [Ms; 2] = [MINUTE, 10 * MINUTE];
const RELEARNING_STEP: Ms = 10 * MINUTE;

/// Reference fuzz ranges: (start days, end days, factor).
const FUZZ_RANGES: [(f64, f64, f64); 3] = [(2.5, 7.0, 0.15), (7.0, 20.0, 0.1), (20.0, f64::INFINITY, 0.05)];

#[derive(Debug, Clone, PartialEq)]
pub struct Params {
    pub w: [f64; 21],
    /// Desired retention (target recall at the due date).
    pub retention: f64,
    pub max_interval_days: f64,
}

impl Params {
    /// FSRS-6 default weights with the given desired retention (clamped to the supported 0.70–0.97).
    pub fn new(retention: f64) -> Self {
        let retention = if retention.is_finite() { retention.clamp(0.70, 0.97) } else { 0.9 };
        Self { w: DEFAULT_WEIGHTS, retention, max_interval_days: MAX_INTERVAL_DAYS }
    }

    fn decay(&self) -> f64 {
        -self.w[20]
    }

    /// Chosen so that `R(S, S) = 0.9`.
    fn factor(&self) -> f64 {
        0.9f64.powf(1.0 / self.decay()) - 1.0
    }

    fn retrievability(&self, elapsed_days: f64, stability: f64) -> f64 {
        (1.0 + self.factor() * elapsed_days.max(0.0) / stability.max(STABILITY_MIN)).powf(self.decay())
    }

    /// Unrounded days until recall falls to `retention`.
    fn raw_interval(&self, stability: f64) -> f64 {
        stability / self.factor() * (self.retention.powf(1.0 / self.decay()) - 1.0)
    }

    fn next_interval_days(&self, stability: f64) -> f64 {
        self.raw_interval(stability).round().max(1.0).min(self.max_interval_days)
    }

    fn initial_stability(&self, rating: Rating) -> f64 {
        self.w[grade(rating) as usize - 1].max(STABILITY_MIN)
    }

    fn initial_difficulty_raw(&self, rating: Rating) -> f64 {
        self.w[4] - (self.w[5] * (grade(rating) - 1.0)).exp() + 1.0
    }

    fn initial_difficulty(&self, rating: Rating) -> f64 {
        self.initial_difficulty_raw(rating).clamp(MIN_DIFFICULTY, MAX_DIFFICULTY)
    }

    fn next_difficulty(&self, d: f64, rating: Rating) -> f64 {
        let delta = -(self.w[6] * (grade(rating) - 3.0));
        let damped = d + (10.0 - d) * delta / 9.0;
        let reverted = self.w[7] * self.initial_difficulty_raw(Rating::Easy) + (1.0 - self.w[7]) * damped;
        reverted.clamp(MIN_DIFFICULTY, MAX_DIFFICULTY)
    }

    fn short_term_stability(&self, s: f64, rating: Rating) -> f64 {
        let w = &self.w;
        let mut increase = (w[17] * (grade(rating) - 3.0 + w[18])).exp() * s.powf(-w[19]);
        if rating != Rating::Again {
            increase = increase.max(1.0);
        }
        (s * increase).max(STABILITY_MIN)
    }

    fn recall_stability(&self, d: f64, s: f64, r: f64, rating: Rating) -> f64 {
        let w = &self.w;
        let hard = if rating == Rating::Hard { w[15] } else { 1.0 };
        let easy = if rating == Rating::Easy { w[16] } else { 1.0 };
        s * (1.0 + w[8].exp() * (11.0 - d) * s.powf(-w[9]) * ((w[10] * (1.0 - r)).exp() - 1.0) * hard * easy)
    }

    fn forget_stability(&self, d: f64, s: f64, r: f64) -> f64 {
        let w = &self.w;
        let long_term = w[11] * d.powf(-w[12]) * ((s + 1.0).powf(w[13]) - 1.0) * (w[14] * (1.0 - r)).exp();
        let post_lapse_max = s / (w[17] * w[18]).exp();
        long_term.min(post_lapse_max)
    }

    fn next_stability(&self, d: f64, s: f64, r: f64, rating: Rating) -> f64 {
        let next = match rating {
            Rating::Again => self.forget_stability(d, s, r),
            _ => self.recall_stability(d, s, r, rating),
        };
        next.max(STABILITY_MIN)
    }
}

fn grade(rating: Rating) -> f64 {
    match rating {
        Rating::Again => 1.0,
        Rating::Hard => 2.0,
        Rating::Good => 3.0,
        Rating::Easy => 4.0,
    }
}

/// A card never seen: phase New, due now.
pub fn new_memory(now: Ms) -> Memory {
    Memory { phase: Phase::New, stability: 0.0, difficulty: 0.0, due: now, last_review: None, reps: 0, lapses: 0 }
}

/// Predicted recall probability at `at` (FSRS-6 power forgetting curve, default decay). 1.0 for New cards.
pub fn recall(mem: &Memory, at: Ms) -> f64 {
    recall_with(&Params::new(0.9), mem, at)
}

fn recall_with(p: &Params, mem: &Memory, at: Ms) -> f64 {
    match (mem.phase, mem.last_review) {
        (Phase::New, _) | (_, None) => 1.0,
        (_, Some(last)) => p.retrievability(elapsed_days(last, at), mem.stability),
    }
}

fn elapsed_days(from: Ms, to: Ms) -> f64 {
    (to - from).max(0) as f64 / DAY as f64
}

/// Applies one review.
///
/// `exam`: when Some and in the future, intervals are capped so the card is reviewed at least once in the
/// 36 h before the exam, and never scheduled so that recall on exam day falls below `retention`.
pub fn review(mem: &Memory, rating: Rating, now: Ms, p: &Params, exam: Option<Ms>, fuzz_seed: u64) -> Memory {
    let mut next = *mem;
    next.reps = mem.reps.saturating_add(1);
    next.last_review = Some(now);

    let (stability, difficulty) = match mem.phase {
        Phase::New => (p.initial_stability(rating), p.initial_difficulty(rating)),
        Phase::Learning | Phase::Review | Phase::Relearning => {
            let s = mem.stability.max(STABILITY_MIN);
            let d = if mem.difficulty > 0.0 { mem.difficulty } else { p.initial_difficulty(Rating::Good) };
            let same_day = mem.last_review.is_some_and(|last| elapsed_days(last, now) < 1.0);
            let s = if same_day {
                p.short_term_stability(s, rating)
            } else {
                p.next_stability(d, s, recall_with(p, mem, now), rating)
            };
            (s, p.next_difficulty(d, rating))
        }
    };
    next.stability = stability;
    next.difficulty = difficulty;

    // `None`: graduate to Review with a day interval.
    let step: Option<Ms> = match mem.phase {
        Phase::New | Phase::Learning => {
            let step = if mem.phase == Phase::Learning { learning_step(mem) } else { 0 };
            match (rating, step) {
                (Rating::Again, _) => Some(LEARNING_STEPS[0]),
                (Rating::Hard, 0) => Some((LEARNING_STEPS[0] + LEARNING_STEPS[1]) / 2),
                (Rating::Hard, _) => Some(LEARNING_STEPS[1]),
                (Rating::Good, 0) => Some(LEARNING_STEPS[1]),
                (Rating::Good, _) | (Rating::Easy, _) => None,
            }
        }
        Phase::Review => match rating {
            Rating::Again => {
                next.lapses = mem.lapses.saturating_add(1);
                Some(RELEARNING_STEP)
            }
            _ => None,
        },
        Phase::Relearning => match rating {
            Rating::Again => Some(RELEARNING_STEP),
            Rating::Hard => Some(RELEARNING_STEP * 3 / 2),
            Rating::Good | Rating::Easy => None,
        },
    };

    let due = match step {
        Some(gap) => {
            next.phase = match mem.phase {
                Phase::New | Phase::Learning => Phase::Learning,
                Phase::Review | Phase::Relearning => Phase::Relearning,
            };
            now + gap
        }
        None => {
            next.phase = Phase::Review;
            let days = fuzz(p.next_interval_days(stability), p.max_interval_days, mix(fuzz_seed, next.reps, now));
            now + (days * DAY as f64) as Ms
        }
    };
    next.due = exam_cap(&next, due, now, p, exam);
    next
}

/// A never-reviewed card in a unit the learner already knows (priming): the memory after one Good review at `now`,
/// graduated straight to Review so it comes back spaced, not in learning steps. Cards with `reps > 0` keep their
/// memory.
pub fn seed_known(mem: &Memory, now: Ms, p: &Params, exam: Option<Ms>, fuzz_seed: u64) -> Memory {
    if mem.reps > 0 {
        return *mem;
    }
    let stability = p.initial_stability(Rating::Good);
    let next = Memory {
        phase: Phase::Review,
        stability,
        difficulty: p.initial_difficulty(Rating::Good),
        due: now,
        last_review: Some(now),
        reps: 1,
        lapses: mem.lapses,
    };
    let days = fuzz(p.next_interval_days(stability), p.max_interval_days, mix(fuzz_seed, next.reps, now));
    Memory { due: exam_cap(&next, now + (days * DAY as f64) as Ms, now, p, exam), ..next }
}

/// Learning step index of a card in the Learning phase, from its scheduled gap.
fn learning_step(mem: &Memory) -> usize {
    match mem.last_review {
        Some(last) if mem.due - last >= LEARNING_STEPS[1] => 1,
        _ => 0,
    }
}

fn exam_cap(mem: &Memory, due: Ms, now: Ms, p: &Params, exam: Option<Ms>) -> Ms {
    let Some(exam) = exam.filter(|&e| e > now) else {
        return due;
    };
    let window_start = exam - EXAM_WINDOW;
    if now < window_start {
        // Comes back no later than the start of the final 36 h, so it is reviewed inside the window.
        return due.min(window_start);
    }
    if due > exam && recall_with(p, mem, exam) < p.retention {
        // Inside the window: never let recall on exam day fall below the target.
        let until_target = (p.raw_interval(mem.stability) * DAY as f64) as Ms;
        return due.min(now + until_target.max(0));
    }
    due
}

/// Deterministic version of the reference fuzz: a whole number of days in the reference range, picked by `hash`.
fn fuzz(days: f64, max_days: f64, hash: u64) -> f64 {
    if days < 2.5 {
        return days;
    }
    let delta =
        FUZZ_RANGES.iter().fold(1.0, |acc, &(start, end, factor)| acc + factor * (days.min(end) - start).max(0.0));
    let max_ivl = (days + delta).round().min(max_days);
    let min_ivl = (days - delta).round().max(2.0).min(max_ivl);
    let span = (max_ivl - min_ivl) as u64 + 1;
    (min_ivl + (hash % span) as f64).min(max_days)
}

fn mix(seed: u64, reps: u32, now: Ms) -> u64 {
    splitmix(seed ^ splitmix(u64::from(reps) ^ splitmix(now as u64)))
}

fn splitmix(x: u64) -> u64 {
    let mut z = x.wrapping_add(0x9E37_79B9_7F4A_7C15);
    z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
    z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
    z ^ (z >> 31)
}

/// When the card would come back for each grade.
pub fn preview(mem: &Memory, now: Ms, p: &Params, exam: Option<Ms>, fuzz_seed: u64) -> NextDue {
    let due = |rating| review(mem, rating, now, p, exam, fuzz_seed).due;
    NextDue { again: due(Rating::Again), hard: due(Rating::Hard), good: due(Rating::Good), easy: due(Rating::Easy) }
}

/// Stable 64-bit FNV-1a hash of an id, for fuzz.
pub fn seed(id: &str) -> u64 {
    id.bytes().fold(0xcbf2_9ce4_8422_2325, |h, b| (h ^ u64::from(b)).wrapping_mul(0x0000_0100_0000_01b3))
}

#[cfg(test)]
mod tests {
    use super::*;

    const T0: Ms = 1_800_000_000_000;

    fn p() -> Params {
        Params::new(0.9)
    }

    /// New → Good → Good (graduates), returning the first Review-phase memory.
    fn graduated(now: Ms) -> Memory {
        let m = review(&new_memory(now), Rating::Good, now, &p(), None, 1);
        assert_eq!(m.phase, Phase::Learning);
        assert_eq!(m.due, now + 10 * MINUTE);
        let m = review(&m, Rating::Good, m.due, &p(), None, 1);
        assert_eq!(m.phase, Phase::Review);
        m
    }

    #[test]
    fn first_review_stabilities_are_w0_to_w3() {
        let p = p();
        for (i, rating) in [Rating::Again, Rating::Hard, Rating::Good, Rating::Easy].into_iter().enumerate() {
            let m = review(&new_memory(T0), rating, T0, &p, None, 7);
            assert_eq!(m.stability, p.w[i], "{rating:?}");
            assert!((1.0..=10.0).contains(&m.difficulty));
            assert_eq!(m.reps, 1);
            assert_eq!(m.last_review, Some(T0));
        }
        // Harder first grades mean harder cards.
        let d = |r| review(&new_memory(T0), r, T0, &p, None, 7).difficulty;
        assert!(d(Rating::Again) > d(Rating::Good) && d(Rating::Good) > d(Rating::Easy));
    }

    #[test]
    fn learning_steps() {
        let p = p();
        let again = review(&new_memory(T0), Rating::Again, T0, &p, None, 1);
        assert_eq!((again.phase, again.due), (Phase::Learning, T0 + MINUTE));
        let hard = review(&new_memory(T0), Rating::Hard, T0, &p, None, 1);
        assert_eq!(hard.due, T0 + 5 * MINUTE + 30_000);
        // Hard on the first step stays on the first step: Good then goes to 10 min, not Review.
        let good = review(&hard, Rating::Good, hard.due, &p, None, 1);
        assert_eq!((good.phase, good.due - hard.due), (Phase::Learning, 10 * MINUTE));
        let easy = review(&new_memory(T0), Rating::Easy, T0, &p, None, 1);
        assert_eq!(easy.phase, Phase::Review);
        assert!(easy.due >= T0 + DAY);
        // Same-day Good never lowers stability; same-day Again does.
        let second = review(&good, Rating::Good, good.due, &p, None, 1);
        assert!(second.stability >= good.stability);
        let lapse = review(&good, Rating::Again, good.due, &p, None, 1);
        assert!(lapse.stability < good.stability);
        assert_eq!((lapse.phase, lapse.due - good.due, lapse.lapses), (Phase::Learning, MINUTE, 0));
    }

    #[test]
    fn good_after_good_grows_interval() {
        let p = p();
        let mut m = graduated(T0);
        let mut last_gap = m.due - m.last_review.unwrap();
        for _ in 0..6 {
            let at = m.due;
            let r = recall(&m, at);
            assert!((r - 0.9).abs() < 0.03, "due at the forgetting point, recall {r}");
            m = review(&m, Rating::Good, at, &p, None, 99);
            let gap = m.due - at;
            assert!(gap > last_gap, "{gap} <= {last_gap}");
            last_gap = gap;
        }
        assert_eq!(m.lapses, 0);
    }

    #[test]
    fn again_on_review_relearns() {
        let p = p();
        let m = graduated(T0);
        let m = review(&m, Rating::Good, m.due, &p, None, 3);
        let lapsed = review(&m, Rating::Again, m.due, &p, None, 3);
        assert_eq!(lapsed.phase, Phase::Relearning);
        assert_eq!(lapsed.lapses, m.lapses + 1);
        assert_eq!(lapsed.due, m.due + 10 * MINUTE);
        // Post-lapse stability never exceeds S / e^(w17·w18) and is far below the old stability.
        assert!(lapsed.stability <= m.stability / (p.w[17] * p.w[18]).exp() + 1e-12);
        assert!(lapsed.stability < m.stability / 2.0);
        assert!(lapsed.difficulty > m.difficulty);
        // Relearning: Hard waits 15 min, Good returns to Review with a day interval.
        let hard = review(&lapsed, Rating::Hard, lapsed.due, &p, None, 3);
        assert_eq!((hard.phase, hard.due - lapsed.due), (Phase::Relearning, 15 * MINUTE));
        let back = review(&lapsed, Rating::Good, lapsed.due, &p, None, 3);
        assert_eq!(back.phase, Phase::Review);
        assert!(back.due >= lapsed.due + DAY);
        assert_eq!(back.lapses, lapsed.lapses);
    }

    /// Stability/difficulty after each review, from py-fsrs `Scheduler(enable_fuzzing=False)` run on the same
    /// ratings at the same times (review at each due date).
    #[test]
    fn matches_py_fsrs_reference_sequence() {
        let reference: [(Rating, Phase, f64, f64, Ms); 8] = [
            (Rating::Good, Phase::Learning, 2.3065, 2.118104, 600),
            (Rating::Good, Phase::Review, 2.3065, 2.111214, 172_800),
            (Rating::Good, Phase::Review, 10.971048, 2.104331, 950_400),
            (Rating::Again, Phase::Relearning, 1.539013, 7.389976, 600),
            (Rating::Good, Phase::Review, 1.571842, 7.377814, 172_800),
            (Rating::Good, Phase::Review, 4.934769, 7.365665, 432_000),
            (Rating::Hard, Phase::Review, 9.430763, 8.236434, 777_600),
            (Rating::Easy, Phase::Review, 26.92844, 7.632361, 2_332_800),
        ];
        let p = p();
        let mut m = new_memory(T0);
        let mut at = T0;
        for (i, (rating, phase, s, d, next_secs)) in reference.into_iter().enumerate() {
            m = review(&m, rating, at, &p, None, 0);
            assert_eq!(m.phase, phase, "step {i}");
            assert!((m.stability - s).abs() < 1e-5, "step {i}: S {} vs {s}", m.stability);
            assert!((m.difficulty - d).abs() < 1e-5, "step {i}: D {} vs {d}", m.difficulty);
            // Our intervals are fuzzed; only the unfuzzed ones (< 2.5 days) must match exactly.
            if next_secs < 216_000 {
                assert_eq!(m.due - at, next_secs * 1000, "step {i}");
            }
            at += next_secs * 1000;
        }
    }

    #[test]
    fn recall_at_stability_is_ninety_percent() {
        for s in [0.5, 3.0, 17.0, 400.0] {
            let m = Memory {
                phase: Phase::Review,
                stability: s,
                difficulty: 5.0,
                due: T0,
                last_review: Some(T0),
                reps: 3,
                lapses: 0,
            };
            assert!((recall(&m, T0 + (s * DAY as f64) as Ms) - 0.9).abs() < 1e-6, "S = {s}");
            assert_eq!(recall(&m, T0), 1.0);
            assert!(recall(&m, T0 + 2 * (s * DAY as f64) as Ms) < 0.9);
        }
        assert_eq!(recall(&new_memory(T0), T0 + 100 * DAY), 1.0);
    }

    #[test]
    fn interval_matches_target_retention() {
        let p = p();
        assert_eq!(p.next_interval_days(10.0), 10.0, "R(S) = 0.9 = target");
        assert!(Params::new(0.8).next_interval_days(10.0) > 10.0);
        assert!(Params::new(0.95).next_interval_days(10.0) < 10.0);
        assert_eq!(p.next_interval_days(0.01), 1.0);
        assert_eq!(p.next_interval_days(1e9), MAX_INTERVAL_DAYS);
    }

    #[test]
    fn fuzz_is_deterministic_and_bounded() {
        assert_eq!(fuzz(2.0, 100.0, 12345), 2.0);
        let picks: Vec<f64> = (0..200).map(|h| fuzz(30.0, 36_500.0, splitmix(h))).collect();
        // delta = 1 + 0.15·4.5 + 0.1·13 + 0.05·10 = 3.475 → 27..=33
        assert!(picks.iter().all(|d| (27.0..=33.0).contains(d)));
        assert!(picks.iter().any(|&d| d != 30.0));
        assert_eq!(fuzz(30.0, 36_500.0, 77), fuzz(30.0, 36_500.0, 77));
        let m = graduated(T0);
        let m = review(&m, Rating::Good, m.due, &p(), None, 1);
        let a = preview(&m, m.due, &p(), None, seed("card-a"));
        assert_eq!(a, preview(&m, m.due, &p(), None, seed("card-a")));
    }

    #[test]
    fn seed_is_stable() {
        assert_eq!(seed(""), 0xcbf2_9ce4_8422_2325);
        assert_eq!(seed("a"), 0xaf63_dc4c_8601_ec8c);
        assert_ne!(seed("01J0000000000000000000000A"), seed("01J0000000000000000000000B"));
    }

    #[test]
    fn exam_cap_reviews_in_final_window_and_keeps_target() {
        for retention in [0.8, 0.9, 0.95] {
            let p = Params::new(retention);
            let exam = T0 + 40 * DAY + 9 * HOUR;
            let mut m = graduated(T0);
            m = review(&m, Rating::Good, m.due, &p, Some(exam), 5);
            let mut reviews_in_window = 0;
            let mut steps = 0;
            while m.due < exam {
                let at = m.due;
                if at < exam - EXAM_WINDOW {
                    // Every review scheduled before the window comes back no later than the window start.
                    assert!(m.due <= exam - EXAM_WINDOW);
                } else {
                    reviews_in_window += 1;
                }
                m = review(&m, Rating::Good, at, &p, Some(exam), 5);
                if at < exam - EXAM_WINDOW {
                    assert!(m.due <= exam - EXAM_WINDOW, "due after exam-36h at {at}");
                }
                steps += 1;
                assert!(steps < 100);
            }
            assert!(reviews_in_window >= 1);
            let r = recall(&m, exam);
            assert!(r >= retention - 1e-9, "retention {retention}: exam recall {r}");
        }
    }

    #[test]
    fn exam_cap_inside_window_keeps_recall_on_exam() {
        let p = Params::new(0.95);
        let exam = T0 + 20 * HOUR;
        // A weak card reviewed inside the window: the 1-day minimum interval would land after the exam with recall
        // below target, so it comes back before the exam, when recall reaches the target.
        let m = Memory {
            phase: Phase::Review,
            stability: 0.3,
            difficulty: 9.0,
            due: T0,
            last_review: Some(T0 - 2 * DAY),
            reps: 4,
            lapses: 2,
        };
        let uncapped = review(&m, Rating::Hard, T0, &p, None, 1);
        assert!(uncapped.due > exam && recall(&uncapped, exam) < 0.95);
        let next = review(&m, Rating::Hard, T0, &p, Some(exam), 1);
        assert!(next.due > T0 && next.due < exam);
        assert!((recall(&next, next.due) - 0.95).abs() < 1e-3);
        // Past exams do not cap anything.
        let free = review(&m, Rating::Easy, T0, &p, Some(T0 - DAY), 1);
        let none = review(&m, Rating::Easy, T0, &p, None, 1);
        assert_eq!(free.due, none.due);
    }

    #[test]
    fn seed_known_graduates_unseen_cards_and_leaves_reviewed_ones() {
        let p = p();
        let seeded = seed_known(&new_memory(T0 - DAY), T0, &p, None, 7);
        assert_eq!(seeded.phase, Phase::Review);
        assert_eq!((seeded.reps, seeded.lapses, seeded.last_review), (1, 0, Some(T0)));
        assert!(seeded.due > T0 + DAY, "comes back spaced, not in learning steps: {}", seeded.due - T0);
        // Same memory a Good first review leads to, without the learning step.
        let good = review(&new_memory(T0), Rating::Good, T0, &p, None, 7);
        assert_eq!((seeded.stability, seeded.difficulty), (good.stability, good.difficulty));
        // An exam soon still caps the interval, and the card stays due after now.
        let exam = T0 + DAY;
        let capped = seed_known(&new_memory(T0), T0, &p, Some(exam), 7);
        assert!(capped.due > T0 && capped.due <= seeded.due);
        // Cards with any review keep their memory.
        let reviewed = graduated(T0 - 5 * DAY);
        assert_eq!(seed_known(&reviewed, T0, &p, None, 7), reviewed);
    }
}
