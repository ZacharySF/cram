use super::*;
use crate::testutil::{NOW, clock, unit};
use crate::{DAY, HOUR};

// ───────────────────────────── surprise review ─────────────────────────────

fn studied<'a>(id: &'a str, last_try: Option<Ms>) -> Studied<'a> {
    Studied { id, title: id, last_try }
}

#[test]
fn a_surprise_comes_from_the_unit_left_longest_beyond_three_days() {
    let units = [
        studied("never", None),
        studied("recent", Some(NOW - 2 * DAY)),
        studied("week", Some(NOW - 7 * DAY)),
        studied("four", Some(NOW - 4 * DAY)),
    ];
    let pick = surprise(&units, &[], false, clock()).expect("a surprise");
    assert_eq!(pick.unit.id, "week");
    assert_eq!(pick.days, 7);
}

#[test]
fn no_surprise_from_the_chats_own_units_untouched_ones_or_recent_ones() {
    let units = [studied("a", Some(NOW - 9 * DAY)), studied("b", None), studied("c", Some(NOW - 2 * DAY))];
    assert!(surprise(&units, &["a".into()], false, clock()).is_none());
    // exactly three calendar days back counts (the levels drop rule's own gap)
    let edge = [studied("d", Some(NOW - 3 * DAY + HOUR))];
    assert_eq!(surprise(&edge, &[], false, clock()).map(|s| s.days), Some(3));
}

#[test]
fn at_most_one_surprise_a_day_in_a_chat() {
    let units = [studied("a", Some(NOW - 9 * DAY))];
    assert!(surprise(&units, &[], true, clock()).is_none());
}

#[test]
fn a_tie_goes_to_the_earlier_unit_in_course_order() {
    let at = Some(NOW - 5 * DAY);
    let units = [studied("first", at), studied("second", at)];
    assert_eq!(surprise(&units, &[], false, clock()).map(|s| s.unit.id), Some("first"));
}

// ───────────────────────────── the session block ─────────────────────────────

fn mistake(prompt: &str, said: &str, right: &str) -> MistakeNote {
    MistakeNote {
        id: "m".into(),
        unit_id: "u".into(),
        prompt: prompt.into(),
        said: said.into(),
        right: right.into(),
        why: "Chain rule on y².".into(),
        at: NOW,
    }
}

#[test]
fn nothing_to_say_is_no_block() {
    assert_eq!(session_block(&Session::default()), "");
}

#[test]
fn the_session_block_starts_from_the_mistakes_and_names_the_surprise_and_the_teach_back() {
    let ms = [mistake("d/dx of $y^2$?", "$2y$", "$2y\\,y'$")];
    let units = [studied("Limits at infinity", Some(NOW - 6 * DAY))];
    let s = Session {
        mistakes: vec![("Implicit differentiation", &ms)],
        surprise: surprise(&units, &[], false, clock()),
        teach_back: vec!["Implicit differentiation"],
        explain_back: true,
    };
    let b = session_block(&s);
    assert!(b.contains("d/dx of $y^2$?") && b.contains("$2y$") && b.contains("$2y\\,y'$"), "{b}");
    assert!(b.contains("Limits at infinity") && b.contains("surprise: true"), "{b}");
    assert!(b.contains("explainBack"), "{b}");
    let mc = session_block(&Session { explain_back: false, ..s });
    assert!(!mc.contains("explainBack"), "a multiple-choice course is asked to explain it in a message");
}

#[test]
fn a_mistake_reads_its_choice_answers_as_text_and_clips_long_parts() {
    let q = Question {
        id: "q".into(),
        unit_id: "u".into(),
        kind: QuestionKind::Mcq,
        prompt: format!("Which is right? {}", "x".repeat(400)),
        choices: vec!["$2y$".into(), "$2yy'$".into(), "$y'$".into(), "$0$".into()],
        answer: "1".into(),
        tolerance: 0.01,
        explanation: "Because y depends on x.".into(),
        objective: "o".into(),
        difficulty: 1,
    };
    let m = remember(&q, "0", "");
    assert_eq!((m.said.as_str(), m.right.as_str()), ("$2y$", "$2yy'$"));
    assert_eq!(m.why, "Because y depends on x.");
    assert!(m.prompt.chars().count() <= CLIP + 1);
    assert_eq!(remember(&q, "0", "You dropped y′.").why, "You dropped y′.", "the grader's feedback wins");
}

#[test]
fn a_clipped_part_never_ends_inside_math() {
    let q = Question {
        id: "q".into(),
        unit_id: "u".into(),
        kind: QuestionKind::Short,
        prompt: "p".into(),
        choices: vec![],
        answer: "a".into(),
        tolerance: 0.01,
        explanation: String::new(),
        objective: "o".into(),
        difficulty: 1,
    };
    for open in ["$", "$$"] {
        let explanation = format!("{} {open}\\frac{{a}}{{b}} = {}{open} more", "word ".repeat(30), "x".repeat(200));
        let why = remember(&Question { explanation, ..q.clone() }, "", "").why;
        assert!(why.ends_with('…') && why.chars().count() <= CLIP + 1, "{why}");
        let blocks = why.matches("$$").count();
        assert_eq!((blocks % 2, why.replace("$$", "").matches('$').count() % 2), (0, 0), "no math left open: {why}");
    }
}

// ───────────────────────────── the final mixed test ─────────────────────────────

#[test]
fn a_checkpoint_is_one_question_per_objective_then_one_problem_joining_them() {
    let mut u = unit("u", "m", 2, NOW);
    u.objectives = vec!["Find y′".into(), "Tangent lines".into(), "Related rates".into()];
    let kinds = [QuestionKind::Mcq, QuestionKind::Short, QuestionKind::Problem];
    let plan = checkpoint_plan(&[&u], &kinds).expect("a plan");
    assert_eq!(plan.len(), 4);
    assert_eq!(plan[..3].iter().map(|p| p.objective.as_str()).collect::<Vec<_>>(), u.objectives);
    assert!(plan[..3].iter().all(|p| p.kind != QuestionKind::Problem && kinds.contains(&p.kind)));
    let join = &plan[3];
    assert_eq!((join.kind, join.difficulty, join.unit_id.as_str()), (QuestionKind::Problem, 3, "u"));
    assert!(plan.iter().all(|p| !p.tests.trim().is_empty()));
}

#[test]
fn each_unit_gets_its_own_parts_and_join_and_a_single_part_needs_no_join() {
    let mut a = unit("a", "m", 2, NOW);
    a.objectives = vec!["one".into(), "two".into()];
    let b = unit("b", "m", 2, NOW);
    let plan = checkpoint_plan(&[&a, &b], &[QuestionKind::Mcq]).expect("a plan");
    let units: Vec<&str> = plan.iter().map(|p| p.unit_id.as_str()).collect();
    assert_eq!(units, ["a", "a", "a", "b"]);
    assert!(plan.iter().all(|p| p.kind == QuestionKind::Mcq), "multiple choice only joins with a choice question");
}

#[test]
fn a_checkpoint_too_big_to_shape_is_left_to_the_usual_writer() {
    let mut u = unit("u", "m", 2, NOW);
    u.objectives = (0..40).map(|i| format!("objective {i}")).collect();
    assert!(checkpoint_plan(&[&u], &[QuestionKind::Mcq]).is_none());
}
