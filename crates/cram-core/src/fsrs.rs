//! FSRS-7 scheduler.
//!
//! Formulas and the 34 default weights follow the open-spaced-repetition reference implementation, the `fsrs` crate
//! 7.0.0 (`src/model_v7.rs`, BSD-3-Clause, <https://github.com/open-spaced-repetition/fsrs-rs>), described at
//! <https://open-spaced-repetition.github.io/ts-fsrs/guide/model/fsrs-7>. Computed here in `f64`; the reference runs
//! in `f32` and the test below replays its output.
//!
//! - Memory is a slow trace `S`, a fast trace `Sf` and a difficulty `D`. Elapsed time is fractional days, so a review
//!   ten minutes after the last one and one a week later go through the same formulas.
//! - Forgetting curve: a mixture of two power curves, `R(t) = (a·R1 + b·R2)/(a + b)` with
//!   `R1 = (1 + f1·t/Sf)^(−d1)`, `d1 = clamp(w23·Sf^(w33−0.3), 0.01, 0.95)`, `f1 = w25^(−1/d1) − 1`,
//!   `R2 = (1 + f2·e^((D−5)(w32−0.3))·t/S)^(−d2)`, `d2 = clamp(w24, 0.01, 0.95)`, `f2 = w26^(−1/d2) − 1`, and
//!   state-dependent weights `a = w27·Sf^(−w29)`, `b = w28·S^w30·e^((D−5)(w31−0.5))`; squeezed into `[1e−5, 1−1e−5]`.
//! - First review: `S = w[G−1]`, `Sf = 0.8·S`, `D = w4 − e^(w5·(G−1)) + 1`, clamped to 1–10.
//! - Each trace updates with its own weight set (`k` = 7 for `S` at the mixture recall, 15 for `Sf` at `R1`):
//!   lapse `PLS = min(S, w[k+3]·((S+1)^w[k+4] − 1)·e^((1−R)·w[k+5]))`; success
//!   `max(PLS, S·(1 + e^(w[k]−1.5)·(11−D)·S^(−w[k+1])·(e^((1−R)·w[k+2]) − 1)·hard·easy))` (hard = `w[k+6]`, easy =
//!   `w[k+7]`). Again caps `Sf` at `0.8·S`.
//! - Difficulty: `ΔD = −w6·(G−3)`, times `R + 0.1` on Again, linear damping `D' = D + ΔD·(10−D)/9`, mean reversion
//!   `0.01·D0(Easy) + 0.99·D'`, clamped to 1–10.
//! - Interval for target retention `r`: the `t` where `R(t) = r`, solved numerically; review intervals are rounded to
//!   whole days, at least 1, at most the maximum.
//!
//! Memories saved by the FSRS-6 scheduler (`model == 6`) keep FSRS-6's single power curve in [`recall`] until the
//! server rebuilds them from their review logs; reviewing one converts it to FSRS-7 (`Sf = 0.8·S`, the reference's
//! bridge from single-trace states).
//!
//! Learning steps are 1 min and 10 min, relearning is 10 min. The current step is derived from the scheduled gap
//! (`due − last_review`): `Memory` stores no step index and the two learning steps have distinct gaps.

use crate::{CourseView, DAY, HOUR, MINUTE, Memory, Ms, NextDue, Phase, Rating};

/// FSRS-7 weights.
pub type Weights = [f64; 34];

/// FSRS-7 default weights (`fsrs` 7.0.0 `DEFAULT_PARAMETERS`).
pub const DEFAULT_WEIGHTS: Weights = [
    0.1104, 2.2395, 3.9221, 11.7841, 6.1686, 0.6457, 3.6807, 1.9795, 0.0, 1.3826, 0.7024, 0.5999, 0.8146, 0.6398, 1.0,
    1.3207, 0.6707, 3.8668, 0.4416, 0.0934, 1.8631, 0.6162, 1.0869, 0.1567, 0.0801, 0.2421, 0.9464, 0.1433, 0.7145,
    0.0, 0.5667, 0.3734, 0.5333, 0.3048,
];

/// The scheduler model new and updated memories are written with.
pub const MODEL: u8 = 7;

/// FSRS-6's default decay (`w20`), the only weight its forgetting curve reads. FSRS-6 memories were always scheduled
/// with the default weights.
const FSRS6_DECAY: f64 = 0.1542;

/// Reference maximum interval and stability, days.
const MAX_INTERVAL_DAYS: f64 = 36_500.0;
const S_MIN: f64 = 0.0001;
const S_MAX: f64 = 36_500.0;
const MIN_DIFFICULTY: f64 = 1.0;
const MAX_DIFFICULTY: f64 = 10.0;
/// Shortest interval the solver considers: one second.
const MIN_T: f64 = 1.0 / 86_400.0;
/// Every card is reviewed at least once in this window before the exam.
const EXAM_WINDOW: Ms = 36 * HOUR;

const LEARNING_STEPS: [Ms; 2] = [MINUTE, 10 * MINUTE];
const RELEARNING_STEP: Ms = 10 * MINUTE;

/// Reference fuzz ranges: (start days, end days, factor).
const FUZZ_RANGES: [(f64, f64, f64); 3] = [(2.5, 7.0, 0.15), (7.0, 20.0, 0.1), (20.0, f64::INFINITY, 0.05)];

#[derive(Debug, Clone, PartialEq)]
pub struct Params {
    pub w: Weights,
    /// Desired retention (target recall at the due date).
    pub retention: f64,
    pub max_interval_days: f64,
}

/// One memory state: slow trace, fast trace, difficulty.
#[derive(Debug, Clone, Copy, PartialEq)]
struct State {
    s: f64,
    s_fast: f64,
    d: f64,
}

impl State {
    fn of(mem: &Memory) -> State {
        let s_fast = if mem.model < MODEL { 0.8 * mem.stability } else { mem.stability_fast };
        State { s: mem.stability, s_fast, d: mem.difficulty }
    }

    fn clamped(self) -> State {
        State {
            s: self.s.clamp(S_MIN, S_MAX),
            s_fast: self.s_fast.clamp(S_MIN, S_MAX),
            d: self.d.clamp(MIN_DIFFICULTY, MAX_DIFFICULTY),
        }
    }
}

impl Params {
    /// FSRS-7 default weights with the given desired retention (clamped to the supported 0.70–0.97).
    pub fn new(retention: f64) -> Self {
        Self::with_weights(DEFAULT_WEIGHTS, retention)
    }

    /// The given weights (fitted to the learner's reviews) with the given desired retention.
    pub fn with_weights(w: Weights, retention: f64) -> Self {
        let retention = if retention.is_finite() { retention.clamp(0.70, 0.97) } else { 0.9 };
        Self { w, retention, max_interval_days: MAX_INTERVAL_DAYS }
    }

    /// Predicted recall probability at `at`. 1.0 for New cards; FSRS-6 memories use FSRS-6's curve.
    pub fn recall(&self, mem: &Memory, at: Ms) -> f64 {
        match (mem.phase, mem.last_review) {
            (Phase::New, _) | (_, None) => 1.0,
            (_, Some(last)) if mem.model < MODEL => fsrs6_recall(elapsed_days(last, at), mem.stability),
            (_, Some(last)) => self.curve(elapsed_days(last, at), State::of(mem)),
        }
    }

    fn curve(&self, t: f64, st: State) -> f64 {
        let w = &self.w;
        let t = t.max(0.0);
        let s = st.s.max(S_MIN);
        let s_fast = st.s_fast.max(S_MIN);
        let d = st.d.clamp(MIN_DIFFICULTY, MAX_DIFFICULTY);
        let r1 = self.fast_recall(t, s_fast);
        let decay2 = -w[24].clamp(0.01, 0.95);
        let factor2 = w[26].powf(1.0 / decay2) - 1.0;
        let timescale = ((d - 5.0) * (w[32] - 0.3)).exp();
        let r2 = (1.0 + factor2 * timescale * t / s).powf(decay2);
        let weight1 = w[27] * s_fast.powf(-w[29]);
        let weight2 = w[28] * s.powf(w[30]) * ((d - 5.0) * (w[31] - 0.5)).exp();
        let r = (weight1 * r1 + weight2 * r2) / (weight1 + weight2);
        r.mul_add(1.0 - 2e-5, 1e-5)
    }

    /// The fast component `R1` alone.
    fn fast_recall(&self, t: f64, s_fast: f64) -> f64 {
        let w = &self.w;
        let s_fast = s_fast.clamp(S_MIN, S_MAX);
        let decay1 = -(w[23] * s_fast.powf(w[33] - 0.3)).clamp(0.01, 0.95);
        let factor1 = (w[25].ln() / decay1).min(60.0).exp() - 1.0;
        (1.0 + factor1 * t.max(0.0) / s_fast).powf(decay1)
    }

    /// Unrounded days after the review until recall falls to `retention` (bisection on log time; the curve falls
    /// monotonically).
    fn interval(&self, st: State, retention: f64) -> f64 {
        let r = retention.clamp(0.0001, 0.9999);
        if r >= 0.9999 {
            return 0.0;
        }
        let st = st.clamped();
        let (mut lo, mut hi) = (MIN_T.ln(), S_MAX.ln());
        if self.curve(S_MAX, st) > r {
            return S_MAX;
        }
        if self.curve(MIN_T, st) <= r {
            return MIN_T;
        }
        for _ in 0..80 {
            let mid = 0.5 * (lo + hi);
            if self.curve(mid.exp(), st) > r {
                lo = mid;
            } else {
                hi = mid;
            }
        }
        (0.5 * (lo + hi)).exp()
    }

    fn next_interval_days(&self, st: State) -> f64 {
        self.interval(st, self.retention).round().max(1.0).min(self.max_interval_days)
    }

    fn initial(&self, rating: Rating) -> State {
        let s = self.w[grade(rating) as usize - 1].clamp(S_MIN, S_MAX);
        State { s, s_fast: (0.8 * s).clamp(S_MIN, S_MAX), d: self.initial_difficulty(rating) }
    }

    fn initial_difficulty_raw(&self, rating: Rating) -> f64 {
        self.w[4] - (self.w[5] * (grade(rating) - 1.0)).exp() + 1.0
    }

    fn initial_difficulty(&self, rating: Rating) -> f64 {
        self.initial_difficulty_raw(rating).clamp(MIN_DIFFICULTY, MAX_DIFFICULTY)
    }

    fn next_difficulty(&self, d: f64, rating: Rating, r: f64) -> f64 {
        let mut delta = -(self.w[6] * (grade(rating) - 3.0));
        if rating == Rating::Again {
            delta *= r + 0.1;
        }
        let damped = d + (10.0 - d) * delta / 9.0;
        (0.01 * self.initial_difficulty_raw(Rating::Easy) + 0.99 * damped).clamp(MIN_DIFFICULTY, MAX_DIFFICULTY)
    }

    /// One trace's next stability, with the weight set starting at `k`.
    fn trace_stability(&self, s: f64, d: f64, r: f64, rating: Rating, k: usize) -> f64 {
        let w = &self.w;
        let hard = if rating == Rating::Hard { w[k + 6] } else { 1.0 };
        let easy = if rating == Rating::Easy { w[k + 7] } else { 1.0 };
        let lapse = w[k + 3] * ((s + 1.0).powf(w[k + 4]) - 1.0) * ((1.0 - r) * w[k + 5]).exp();
        let post_lapse = s.min(lapse);
        let next = match rating {
            Rating::Again => post_lapse,
            _ => {
                let increase = (w[k] - 1.5).exp()
                    * (11.0 - d)
                    * s.powf(-w[k + 1])
                    * (((1.0 - r) * w[k + 2]).exp() - 1.0)
                    * hard
                    * easy;
                post_lapse.max(s * (1.0 + increase))
            }
        };
        next.clamp(S_MIN, S_MAX)
    }

    /// The state after a review `elapsed` days after the previous one.
    fn next_state(&self, st: State, elapsed: f64, rating: Rating) -> State {
        let st = st.clamped();
        let elapsed = elapsed.max(0.0);
        let r = self.curve(elapsed, st);
        let s = self.trace_stability(st.s, st.d, r, rating, 7);
        let mut s_fast = self.trace_stability(st.s_fast, st.d, self.fast_recall(elapsed, st.s_fast), rating, 15);
        if rating == Rating::Again {
            s_fast = s_fast.min(0.8 * s);
        }
        State { s, s_fast: s_fast.clamp(S_MIN, S_MAX), d: self.next_difficulty(st.d, rating, r) }
    }
}

/// FSRS-6's forgetting curve at its default decay: `R(S, S) = 0.9`.
fn fsrs6_recall(elapsed_days: f64, stability: f64) -> f64 {
    let decay = -FSRS6_DECAY;
    let factor = 0.9f64.powf(1.0 / decay) - 1.0;
    (1.0 + factor * elapsed_days.max(0.0) / stability.max(S_MIN)).powf(decay)
}

impl CourseView<'_> {
    /// The scheduler parameters for this course: the learner's weights and the course's desired retention.
    pub fn params(&self) -> Params {
        Params::with_weights(*self.weights, self.course.settings.target_retention)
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
    Memory {
        phase: Phase::New,
        stability: 0.0,
        difficulty: 0.0,
        due: now,
        last_review: None,
        reps: 0,
        lapses: 0,
        stability_fast: 0.0,
        model: MODEL,
    }
}

/// Predicted recall probability at `at` under the default weights (see [`Params::recall`]). 1.0 for New cards.
pub fn recall(mem: &Memory, at: Ms) -> f64 {
    Params::new(0.9).recall(mem, at)
}

fn elapsed_days(from: Ms, to: Ms) -> f64 {
    (to - from).max(0) as f64 / DAY as f64
}

fn with_state(mem: Memory, st: State) -> Memory {
    Memory { stability: st.s, stability_fast: st.s_fast, difficulty: st.d, model: MODEL, ..mem }
}

/// Applies one review.
///
/// `exam`: when Some and in the future, intervals are capped so the card is reviewed at least once in the
/// 36 h before the exam, and never scheduled so that recall on exam day falls below `retention`.
pub fn review(mem: &Memory, rating: Rating, now: Ms, p: &Params, exam: Option<Ms>, fuzz_seed: u64) -> Memory {
    let st = match (mem.phase, mem.last_review) {
        (Phase::New, _) | (_, None) => p.initial(rating),
        (_, Some(last)) => p.next_state(State::of(mem), elapsed_days(last, now), rating),
    };
    let mut next = with_state(*mem, st);
    next.reps = mem.reps.saturating_add(1);
    next.last_review = Some(now);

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
            let days = fuzz(p.next_interval_days(st), p.max_interval_days, mix(fuzz_seed, next.reps, now));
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
    let st = p.initial(Rating::Good);
    let next = with_state(
        Memory { phase: Phase::Review, due: now, last_review: Some(now), reps: 1, lapses: mem.lapses, ..*mem },
        st,
    );
    let days = fuzz(p.next_interval_days(st), p.max_interval_days, mix(fuzz_seed, next.reps, now));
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
    if due > exam && p.recall(mem, exam) < p.retention {
        // Inside the window: never let recall on exam day fall below the target.
        let until_target = (p.interval(State::of(mem), p.retention) * DAY as f64) as Ms;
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

    fn review_memory(stability: f64, stability_fast: f64, difficulty: f64, last: Ms) -> Memory {
        Memory {
            phase: Phase::Review,
            stability,
            difficulty,
            due: last,
            last_review: Some(last),
            reps: 4,
            lapses: 0,
            stability_fast,
            model: MODEL,
        }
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
            assert_eq!(m.stability_fast, 0.8 * p.w[i], "{rating:?}");
            assert_eq!(m.model, MODEL);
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
        // Post-lapse stability never exceeds the old one, and Again caps the fast trace at 0.8× the slow one.
        assert!(lapsed.stability < m.stability / 2.0);
        assert!(lapsed.stability_fast <= 0.8 * lapsed.stability + 1e-12);
        assert!(lapsed.difficulty > m.difficulty);
        // Relearning: Hard waits 15 min, Good returns to Review with a day interval.
        let hard = review(&lapsed, Rating::Hard, lapsed.due, &p, None, 3);
        assert_eq!((hard.phase, hard.due - lapsed.due), (Phase::Relearning, 15 * MINUTE));
        let back = review(&lapsed, Rating::Good, lapsed.due, &p, None, 3);
        assert_eq!(back.phase, Phase::Review);
        assert!(back.due >= lapsed.due + DAY);
        assert_eq!(back.lapses, lapsed.lapses);
    }

    /// Generated with the reference, `fsrs` = "=7.0.0" (fsrs-rs, `FSRS::new(&DEFAULT_PARAMETERS)`), on the same
    /// ratings at the same fractional elapsed days (`elapsed_ms / 86_400_000` as f32), including same-day reviews:
    /// `current_retrievability(state, t)` before the review, then `next_states_with_elapsed_days(state, 0.9, t)` for
    /// the rating: stability, difficulty, fast stability, interval at 0.9, and `next_interval_for_state(.., 0.85)`.
    #[allow(clippy::type_complexity)]
    const FSRS_RS_7_0_0: [(Rating, Ms, Option<f64>, f64, f64, f64, f64, f64); 12] = [
        (Rating::Good, 0, None, 3.9221, 3.5307243, 3.13768, 4.7777247, 15.017434),
        (Rating::Good, 600_000, Some(0.97344846), 5.691488, 3.4977171, 32.238174, 10.071415, 28.171625),
        (Rating::Again, 397_440_000, Some(0.9278455), 1.5850035, 8.876904, 0.59555393, 0.0052383407, 0.12218802),
        (Rating::Hard, 600_000, Some(0.8954827), 2.1256704, 9.245151, 6.4337096, 0.07723855, 0.531526),
        (Rating::Good, 25_920_000, Some(0.8683144), 3.328905, 9.155, 32.044884, 0.49841684, 1.8593317),
        (Rating::Good, 151_200_000, Some(0.852801), 5.568069, 9.06575, 79.38403, 1.6002953, 4.9068985),
        (Rating::Easy, 535_680_000, Some(0.83767307), 9.945252, 8.599136, 158.75943, 4.9226313, 13.672656),
        (Rating::Hard, 1_200_960_000, Some(0.84910005), 15.669904, 9.082623, 230.77434, 8.152876, 21.927622),
        (Rating::Again, 3_568_320_000, Some(0.8136834), 3.603642, 9.672827, 1.0408031, 0.08343301, 0.9291529),
        (Rating::Good, 900_000, Some(0.9244521), 4.454214, 9.578399, 7.768922, 0.44785494, 2.050549),
        (Rating::Good, 216_000_000, Some(0.8411685), 6.966009, 9.484915, 41.825157, 1.719737, 5.47844),
        (Rating::Easy, 788_400_000, Some(0.8229799), 11.693319, 9.18382, 105.3097, 4.8612127, 13.713278),
    ];

    #[test]
    fn matches_fsrs_rs_7_reference_sequence() {
        let p = p();
        let mut m = new_memory(T0);
        let mut at = T0;
        for (i, (rating, gap, r, s, d, s_fast, ivl90, ivl85)) in FSRS_RS_7_0_0.into_iter().enumerate() {
            at += gap;
            if let Some(r) = r {
                assert!((p.recall(&m, at) - r).abs() < 1e-4, "step {i}: R {} vs {r}", p.recall(&m, at));
            }
            m = review(&m, rating, at, &p, None, 0);
            let close = |a: f64, b: f64| (a - b).abs() < 1e-4;
            assert!(close(m.stability, s), "step {i}: S {} vs {s}", m.stability);
            assert!(close(m.difficulty, d), "step {i}: D {} vs {d}", m.difficulty);
            assert!(close(m.stability_fast, s_fast), "step {i}: Sf {} vs {s_fast}", m.stability_fast);
            let st = State::of(&m);
            assert!(close(p.interval(st, 0.9), ivl90), "step {i}: interval {} vs {ivl90}", p.interval(st, 0.9));
            assert!(close(p.interval(st, 0.85), ivl85), "step {i}: interval {} vs {ivl85}", p.interval(st, 0.85));
            assert_eq!(m.model, MODEL);
        }
    }

    #[test]
    fn interval_solves_the_curve_for_target_recall() {
        let p = p();
        for (s, s_fast, d) in [(0.5, 0.4, 7.0), (3.9221, 3.13768, 3.5), (17.0, 60.0, 5.0), (400.0, 900.0, 9.5)] {
            let m = review_memory(s, s_fast, d, T0);
            assert!(recall(&m, T0) > 0.9999);
            for target in [0.8, 0.9, 0.95] {
                let st = State::of(&m);
                let days = p.interval(st, target);
                assert!((p.curve(days, st) - target).abs() < 1e-9, "S = {s}, target {target}");
                // Through the millisecond timestamps a card is scheduled with.
                let at = T0 + (days * DAY as f64) as Ms;
                assert!((recall(&m, at) - target).abs() < 1e-4, "S = {s}, target {target}");
                assert!(recall(&m, at + DAY) < target);
            }
        }
        assert_eq!(recall(&new_memory(T0), T0 + 100 * DAY), 1.0);
    }

    #[test]
    fn fsrs6_memories_keep_fsrs6_recall_until_reviewed() {
        for s in [0.5, 3.0, 17.0, 400.0] {
            let m = Memory { model: 6, stability_fast: 0.0, ..review_memory(s, 0.0, 5.0, T0) };
            assert!((recall(&m, T0 + (s * DAY as f64) as Ms) - 0.9).abs() < 1e-6, "S = {s}");
            assert_eq!(recall(&m, T0), 1.0);
        }
        // Reviewing converts it: model 7 with a fast trace from the reference's single-trace bridge (Sf = 0.8·S).
        let old = Memory { model: 6, stability_fast: 0.0, ..review_memory(10.0, 0.0, 5.0, T0) };
        let bridged = review_memory(10.0, 8.0, 5.0, T0);
        let at = T0 + 9 * DAY;
        let next = review(&old, Rating::Good, at, &p(), None, 1);
        assert_eq!(next.model, MODEL);
        assert_eq!(next, review(&bridged, Rating::Good, at, &p(), None, 1));
    }

    #[test]
    fn interval_matches_target_retention() {
        let p = p();
        let st = State { s: 10.0, s_fast: 8.0, d: 5.0 };
        assert!(Params::new(0.8).next_interval_days(st) > p.next_interval_days(st));
        assert!(Params::new(0.95).next_interval_days(st) < p.next_interval_days(st));
        assert_eq!(p.next_interval_days(State { s: 0.01, s_fast: 0.01, d: 5.0 }), 1.0);
        assert_eq!(p.next_interval_days(State { s: S_MAX, s_fast: S_MAX, d: 1.0 }), MAX_INTERVAL_DAYS);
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
            let r = p.recall(&m, exam);
            assert!(r >= retention - 1e-9, "retention {retention}: exam recall {r}");
        }
    }

    #[test]
    fn exam_cap_inside_window_keeps_recall_on_exam() {
        let p = Params::new(0.95);
        let exam = T0 + 20 * HOUR;
        // A weak card reviewed inside the window: the 1-day minimum interval would land after the exam with recall
        // below target, so it comes back before the exam, when recall reaches the target.
        let m = Memory { lapses: 2, ..review_memory(0.3, 0.2, 9.0, T0 - 2 * DAY) };
        let uncapped = review(&m, Rating::Hard, T0, &p, None, 1);
        assert!(uncapped.due > exam && p.recall(&uncapped, exam) < 0.95);
        let next = review(&m, Rating::Hard, T0, &p, Some(exam), 1);
        assert!(next.due > T0 && next.due < exam);
        assert!((p.recall(&next, next.due) - 0.95).abs() < 1e-3);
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
        assert_eq!((seeded.reps, seeded.lapses, seeded.last_review, seeded.model), (1, 0, Some(T0), MODEL));
        assert!(seeded.due > T0 + DAY, "comes back spaced, not in learning steps: {}", seeded.due - T0);
        // Same memory a Good first review leads to, without the learning step.
        let good = review(&new_memory(T0), Rating::Good, T0, &p, None, 7);
        assert_eq!(
            (seeded.stability, seeded.stability_fast, seeded.difficulty),
            (good.stability, good.stability_fast, good.difficulty)
        );
        // An exam soon still caps the interval, and the card stays due after now.
        let exam = T0 + DAY;
        let capped = seed_known(&new_memory(T0), T0, &p, Some(exam), 7);
        assert!(capped.due > T0 && capped.due <= seeded.due);
        // Cards with any review keep their memory.
        let reviewed = graduated(T0 - 5 * DAY);
        assert_eq!(seed_known(&reviewed, T0, &p, None, 7), reviewed);
    }

    #[test]
    fn fitted_weights_change_the_schedule() {
        let mut w = DEFAULT_WEIGHTS;
        w[2] = 8.0;
        let fitted = Params::with_weights(w, 0.9);
        let m = review(&new_memory(T0), Rating::Good, T0, &fitted, None, 1);
        assert_eq!(m.stability, 8.0);
        let seeded = seed_known(&new_memory(T0), T0, &fitted, None, 1);
        assert!(seeded.due > seed_known(&new_memory(T0), T0, &p(), None, 1).due);
    }
}
