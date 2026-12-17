//! Readiness: how prepared the learner is for the exam, across every unit on it.
//!
//! A unit's **proficiency** (0–1) blends the evidence it has, each source weighted and the weights renormalised over
//! the sources present:
//! - quiz, 0.5: the mean score of its questions in the latest finished quiz that asked any (where it stands now);
//! - cards, 0.3: the mean predicted recall now of its reviewed cards (cards seeded by priming are not reviews);
//! - tutor checks, 0.2: the share of its graded tutor questions answered right.
//!
//! With no evidence it is 0, or 1 for a unit mastered without a kept quiz (as for mastery).
//!
//! A unit is **strong** at 80% or more on at least 3 pieces of evidence (graded answers, reviewed cards, checks), or
//! when mastered; **not started** with no evidence and no study; **shaky** otherwise.
//!
//! **Readiness** R = Σ wᵤ·pᵤ / Σ wᵤ over every unit on the exam (all but those marked Not on my exam), wᵤ its exam
//! weight (1–3) and pᵤ its proficiency: a unit not started counts as 0.

use std::collections::HashMap;

use contract::UnitFlag;

use crate::graph::{count, unit_states};
use crate::{Clock, CourseView, Ms, Quiz, Readiness, TutorCheck};
use contract::{ReadinessBand, UnitReadiness};

const QUIZ_WEIGHT: f64 = 0.5;
const CARDS_WEIGHT: f64 = 0.3;
const CHECKS_WEIGHT: f64 = 0.2;
/// Proficiency from which a unit is strong.
const STRONG: f64 = 0.8;
/// Pieces of evidence a unit needs before it can be strong.
const STRONG_EVIDENCE: u32 = 3;
/// Float slack at the boundary, so 0.6 + 0.2 is 80%.
const EPS: f64 = 1e-9;

/// One unit on the exam: its proficiency, band and exam weight.
#[derive(Debug, Clone, PartialEq)]
struct UnitReady<'a> {
    unit_id: &'a str,
    score: f64,
    band: ReadinessBand,
    weight: f64,
}

/// The course's readiness for its exam. See the module docs for the formula.
pub fn build(view: &CourseView, quizzes: &[Quiz], checks: &[TutorCheck], clock: Clock) -> Readiness {
    let units = units(view, quizzes, checks, clock);
    let total: f64 = units.iter().map(|u| u.weight).sum();
    let ready = if total > 0.0 { units.iter().map(|u| u.weight * u.score).sum::<f64>() / total } else { 0.0 };
    Readiness {
        ready: ready.clamp(0.0, 1.0),
        units_total: count(units.len()),
        units_strong: count(units.iter().filter(|u| u.band == ReadinessBand::Strong).count()),
        units: units
            .iter()
            .map(|u| UnitReadiness { unit_id: u.unit_id.to_owned(), score: u.score, band: u.band })
            .collect(),
    }
}

/// Every unit on the exam, in `view.units` order.
fn units<'a>(view: &CourseView<'a>, quizzes: &[Quiz], checks: &[TutorCheck], clock: Clock) -> Vec<UnitReady<'a>> {
    let states = unit_states(view, clock);
    let quiz = latest_quiz_scores(view, quizzes);
    let mut tutor: HashMap<&str, (u32, u32)> = HashMap::new();
    for c in checks {
        let t = tutor.entry(c.unit_id.as_str()).or_default();
        t.0 += u32::from(c.correct);
        t.1 += 1;
    }
    view.units
        .iter()
        .zip(&states)
        .filter(|(u, _)| u.flag != Some(UnitFlag::Excluded))
        .map(|(u, s)| {
            let q = quiz.get(u.id.as_str()).copied();
            let t = tutor.get(u.id.as_str()).copied();
            let mut parts = Vec::with_capacity(3);
            if let Some((score, _)) = q {
                parts.push((QUIZ_WEIGHT, score));
            }
            if let Some(r) = s.recall {
                parts.push((CARDS_WEIGHT, r));
            }
            if let Some((right, total)) = t {
                parts.push((CHECKS_WEIGHT, f64::from(right) / f64::from(total)));
            }
            let mastered = u.mastered_at.is_some() || u.tested_out;
            let weights: f64 = parts.iter().map(|p| p.0).sum();
            let score = if weights > 0.0 {
                parts.iter().map(|(w, v)| w * v).sum::<f64>() / weights
            } else if mastered {
                1.0
            } else {
                0.0
            };
            let cards = if s.recall.is_some() { s.cards_total - s.cards_new } else { 0 };
            let evidence = q.map_or(0, |q| q.1) + cards + t.map_or(0, |t| t.1);
            UnitReady {
                unit_id: u.id.as_str(),
                score: score.clamp(0.0, 1.0),
                band: band_of(score, evidence, u.started_at.is_some(), mastered),
                weight: f64::from(u.weight.max(1)),
            }
        })
        .collect()
}

fn band_of(score: f64, evidence: u32, started: bool, mastered: bool) -> ReadinessBand {
    if mastered && evidence == 0 {
        ReadinessBand::Strong
    } else if evidence == 0 && !started && !mastered {
        ReadinessBand::NotStarted
    } else if score + EPS >= STRONG && (evidence >= STRONG_EVIDENCE || mastered) {
        ReadinessBand::Strong
    } else {
        ReadinessBand::Shaky
    }
}

/// Per unit: the mean score of its graded questions (flagged ones left out) in the latest finished quiz of this course
/// that asked any, and how many there were.
fn latest_quiz_scores<'a>(view: &CourseView, quizzes: &'a [Quiz]) -> HashMap<&'a str, (f64, u32)> {
    let mut latest: HashMap<&str, (f64, u32, Ms, &str)> = HashMap::new();
    for q in quizzes.iter().filter(|q| q.course_id == view.course.id) {
        let Some(at) = q.finished_at else { continue };
        let unit_of: HashMap<&str, &str> = q
            .questions
            .iter()
            .filter(|x| crate::quiz::counts(q, &x.id))
            .map(|x| (x.id.as_str(), x.unit_id.as_str()))
            .collect();
        let mut sums: HashMap<&str, (f64, u32)> = HashMap::new();
        for a in &q.answers {
            if let (Some(score), Some(unit)) = (a.score, unit_of.get(a.question_id.as_str())) {
                let s = sums.entry(unit).or_default();
                s.0 += score;
                s.1 += 1;
            }
        }
        for (unit, (sum, n)) in sums {
            if latest.get(unit).is_none_or(|e| (at, q.id.as_str()) > (e.2, e.3)) {
                latest.insert(unit, (sum / f64::from(n), n, at, q.id.as_str()));
            }
        }
    }
    latest.into_iter().map(|(u, (score, n, _, _))| (u, (score, n))).collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::testutil::*;
    use crate::{
        Answer, Card, DAY, GradedBy, HOUR, Question, QuestionKind, QuizKind, QuizStatus, Unit, quiz::default_config,
    };
    use contract::{Familiarity, Prior, PriorSource};

    const W: &crate::fsrs::Weights = &crate::fsrs::DEFAULT_WEIGHTS;

    /// A finished quiz at `at` with one graded question per score, each on the unit given beside it.
    fn quiz(id: &str, at: Ms, scores: &[(&str, f64)]) -> Quiz {
        let course = course(None);
        let qid = |i: usize| format!("{id}-{i}");
        Quiz {
            id: id.into(),
            course_id: "c".into(),
            title: "Practice".into(),
            config: default_config(QuizKind::Practice, vec![], &course),
            status: QuizStatus::Done,
            questions: scores
                .iter()
                .enumerate()
                .map(|(i, (unit, _))| Question {
                    id: qid(i),
                    unit_id: (*unit).into(),
                    kind: QuestionKind::Mcq,
                    prompt: String::new(),
                    choices: vec!["a".into(), "b".into()],
                    answer: "0".into(),
                    tolerance: 0.0,
                    explanation: String::new(),
                    objective: String::new(),
                    difficulty: 2,
                })
                .collect(),
            plan: Vec::new(),
            flagged: Vec::new(),
            answers: scores
                .iter()
                .enumerate()
                .map(|(i, (_, score))| Answer {
                    question_id: qid(i),
                    response: "0".into(),
                    confidence: None,
                    sure: None,
                    score: Some(*score),
                    feedback: String::new(),
                    graded_by: GradedBy::Auto,
                    elapsed_ms: 1000,
                    note: String::new(),
                    pass: None,
                    card_id: None,
                })
                .collect(),
            score: None,
            passed: None,
            created_at: at - HOUR,
            started_at: Some(at - HOUR),
            finished_at: Some(at),
            error: String::new(),
        }
    }

    fn check(unit: &str, correct: bool) -> TutorCheck {
        TutorCheck { unit_id: unit.into(), correct }
    }

    /// Readiness and each unit's (score, band).
    fn run(
        units: &[Unit],
        cards: &[Card],
        quizzes: &[Quiz],
        checks: &[TutorCheck],
    ) -> (Readiness, HashMap<String, (f64, ReadinessBand)>) {
        let course = course(Some(NOW + 30 * DAY));
        let view = CourseView { course: &course, units, prereqs: &[], cards, checkpoints: &[], weights: W };
        let per = super::units(&view, quizzes, checks, clock())
            .into_iter()
            .map(|u| (u.unit_id.to_owned(), (u.score, u.band)))
            .collect();
        (build(&view, quizzes, checks, clock()), per)
    }

    fn close(a: f64, b: f64) -> bool {
        (a - b).abs() < 1e-9
    }

    #[test]
    fn a_course_not_started_is_not_ready() {
        let units = [unit("a", "M", 3, NOW), unit("b", "M", 1, NOW + 1), unit("c", "M", 2, NOW + 2)];
        let (r, per) = run(&units, &[new_card("a1", "a"), new_card("b1", "b")], &[], &[]);
        assert_eq!((r.ready, r.units_total, r.units_strong), (0.0, 3, 0));
        assert!(per.values().all(|&(score, band)| score == 0.0 && band == ReadinessBand::NotStarted), "{per:?}");
        let empty = run(&[], &[], &[], &[]).0;
        assert_eq!((empty.ready, empty.units_total, empty.units_strong, empty.units.len()), (0.0, 0, 0, 0));
    }

    #[test]
    fn a_mixed_course_weights_units_by_exam_importance() {
        let mut units = vec![
            unit("a", "M", 3, NOW),
            unit("b", "M", 1, NOW + 1),
            unit("c", "M", 2, NOW + 2),
            unit("d", "M", 2, NOW + 3),
        ];
        // Not on the exam: left out whatever its evidence.
        units[3].flag = Some(UnitFlag::Excluded);
        let quizzes = [quiz(
            "q",
            NOW - DAY,
            &[
                ("a", 1.0),
                ("a", 1.0),
                ("a", 1.0),
                ("a", 0.6),
                ("b", 0.5),
                ("b", 0.5),
                ("b", 0.5),
                ("b", 0.5),
                ("d", 0.0),
            ],
        )];
        let (r, per) = run(&units, &[], &quizzes, &[]);
        // (3 × 0.9 + 1 × 0.5 + 2 × 0) / (3 + 1 + 2)
        assert!(close(r.ready, 3.2 / 6.0), "{}", r.ready);
        assert_eq!((r.units_total, r.units_strong), (3, 1));
        assert!(!per.contains_key("d"));
        assert_eq!(
            (per["a"].1, per["b"].1, per["c"].1),
            (ReadinessBand::Strong, ReadinessBand::Shaky, ReadinessBand::NotStarted)
        );
        // Each unit on the exam, in map order, with its band: the Exam prep gauge draws one tick per unit.
        let listed: Vec<(&str, ReadinessBand)> = r.units.iter().map(|u| (u.unit_id.as_str(), u.band)).collect();
        assert_eq!(
            listed,
            [("a", ReadinessBand::Strong), ("b", ReadinessBand::Shaky), ("c", ReadinessBand::NotStarted)]
        );
        assert!(close(r.units[1].score, 0.5));
    }

    #[test]
    fn a_flagged_question_is_no_evidence() {
        let units = [unit("a", "M", 2, NOW)];
        let mut q = quiz("q", NOW - DAY, &[("a", 1.0), ("a", 0.0)]);
        q.flagged = vec!["q-1".into()];
        let (_, per) = run(&units, &[], &[q], &[]);
        assert_eq!(per["a"].0, 1.0, "the flagged miss doesn't pull the unit down");
    }

    #[test]
    fn evidence_blends_the_latest_quiz_card_recall_and_tutor_checks() {
        let mut units = vec![unit("a", "M", 2, NOW), unit("b", "M", 2, NOW + 1), unit("c", "M", 2, NOW + 2)];
        units[0].started_at = Some(NOW - 5 * DAY);
        let cards = [reviewed_card("a1", "a", 10.0, 1.0), reviewed_card("a2", "a", 10.0, 1.0)];
        // The older quiz said 100%; the latest says 50%: where it stands now is the latest.
        let quizzes = [
            quiz("old", NOW - 10 * DAY, &[("a", 1.0), ("a", 1.0)]),
            quiz("new", NOW - 2 * DAY, &[("a", 0.5), ("a", 0.5)]),
        ];
        let checks = [
            check("a", true),
            check("a", true),
            check("a", true),
            check("a", false),
            check("b", true),
            check("b", false),
        ];
        let (_, per) = run(&units, &cards, &quizzes, &checks);
        let recall = crate::fsrs::recall(&cards[0].memory, NOW);
        assert!(close(per["a"].0, 0.5 * 0.5 + 0.3 * recall + 0.2 * 0.75), "{}", per["a"].0);
        // Only checks: they are the whole score, and two are too few to be strong anyway.
        assert_eq!(per["b"], (0.5, ReadinessBand::Shaky));
        assert_eq!(per["c"], (0.0, ReadinessBand::NotStarted));
    }

    #[test]
    fn with_flashcards_off_cards_are_no_evidence() {
        let mut units = vec![unit("a", "M", 2, NOW), unit("b", "M", 2, NOW + 1)];
        units[0].started_at = Some(NOW - 5 * DAY);
        let cards = [reviewed_card("a1", "a", 10.0, 1.0), reviewed_card("b1", "b", 10.0, 1.0)];
        let quizzes = [quiz("q", NOW - DAY, &[("a", 0.5), ("a", 0.5)])];
        let mut course = course(Some(NOW + 30 * DAY));
        course.settings.flashcards = false;
        let view =
            CourseView { course: &course, units: &units, prereqs: &[], cards: &cards, checkpoints: &[], weights: W };
        let per: HashMap<_, _> =
            super::units(&view, &quizzes, &[], clock()).into_iter().map(|u| (u.unit_id, (u.score, u.band))).collect();
        // The quiz is the whole score; the cards' recall neither adds nor counts as evidence.
        assert_eq!(per["a"], (0.5, ReadinessBand::Shaky));
        assert_eq!(per["b"], (0.0, ReadinessBand::NotStarted));
        let r = build(&view, &quizzes, &[], clock());
        assert_eq!((r.ready, r.units_total, r.units_strong), (0.25, 2, 0));
        // On again, the same cards count as before.
        course.settings.flashcards = true;
        let view =
            CourseView { course: &course, units: &units, prereqs: &[], cards: &cards, checkpoints: &[], weights: W };
        assert!(build(&view, &quizzes, &[], clock()).ready > 0.25);
    }

    #[test]
    fn bands_at_their_boundaries() {
        assert_eq!(band_of(0.8, 3, true, false), ReadinessBand::Strong);
        assert_eq!(band_of(0.6 + 0.2, 3, true, false), ReadinessBand::Strong, "0.8000000000000002 rounds either way");
        assert_eq!(band_of(0.799_999, 3, true, false), ReadinessBand::Shaky);
        // Too little evidence to call it strong, however high.
        assert_eq!(band_of(1.0, 2, true, false), ReadinessBand::Shaky);
        assert_eq!(band_of(0.0, 0, false, false), ReadinessBand::NotStarted);
        // Started with nothing measured yet; tried without starting (a Prove it).
        assert_eq!(band_of(0.0, 0, true, false), ReadinessBand::Shaky);
        assert_eq!(band_of(0.3, 10, false, false), ReadinessBand::Shaky);
        // Mastered (by hand, no quiz kept) is strong.
        assert_eq!(band_of(1.0, 0, false, true), ReadinessBand::Strong);
    }

    #[test]
    fn units_known_from_priming_but_never_studied_are_not_ready() {
        // MATH 151's case: Find what you know marked most units Known and seeded their cards as one Good review, so
        // each read as about 88% recall and the Home pane said "holding · 88%" for a course barely begun.
        let known = Some(Prior {
            level: Familiarity::Known,
            source: PriorSource::Inferred,
            missed_objectives: vec![],
            at: NOW,
        });
        let mut units: Vec<Unit> =
            (0..4).map(|i| Unit { prior: known.clone(), ..unit(&format!("k{i}"), "M", 2, NOW + i) }).collect();
        // One was opened with the tutor, which starts it, but no card was reviewed.
        units[3].started_at = Some(NOW - DAY);
        units.push(Unit { started_at: Some(NOW - 2 * DAY), ..unit("s", "M", 2, NOW + 9) });
        let seeded = |i: usize, n: usize| {
            let mut c = reviewed_card(&format!("k{i}-{n}"), &format!("k{i}"), 2.3, 2.0);
            c.memory.reps = 1;
            c
        };
        let cards: Vec<Card> = (0..4)
            .flat_map(|i| (0..5).map(move |n| (i, n)))
            .map(|(i, n)| seeded(i, n))
            .chain([reviewed_card("s1", "s", 10.0, 1.0)])
            .collect();

        // The old figure, near enough: the recall of every card past New, seeded or not.
        let p = crate::fsrs::Params::with_weights(*W, 0.9);
        let old = cards.iter().map(|c| p.recall(&c.memory, NOW)).sum::<f64>() / cards.len() as f64;
        assert!(old > 0.85, "reproduces the 88%: {old}");

        let (r, per) = run(&units, &cards, &[], &[]);
        for i in 0..3 {
            assert_eq!(per[&format!("k{i}")], (0.0, ReadinessBand::NotStarted));
        }
        // Started, five seeded cards and nothing measured: not strong, not ready.
        assert_eq!(per["k3"], (0.0, ReadinessBand::Shaky));
        // Only the unit really studied counts: one of five, at its recall.
        assert!(close(r.ready, per["s"].0 / 5.0), "{}", r.ready);
        assert!(r.ready < 0.2);
        assert_eq!(r.units_strong, 0);
    }
}
