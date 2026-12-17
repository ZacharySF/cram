use super::*;
use crate::learning::default_tweaks;
use crate::plan::{QuizDone, build, follow_recipe};
use crate::testutil::*;
use crate::{Card, Course, DAY, HOUR, PlanItem, Unit};
use contract::{PlanItemKind as K, PrimingStatus, RecipeId};

/// Primed, no mock exam: an exam in 20 days, two units not started yet.
fn setup() -> (Course, Vec<Unit>, Vec<Card>) {
    let mut c = course(Some(NOW + 20 * DAY));
    c.priming = PrimingStatus::Done;
    c.settings.mock_exam_days_before = 0;
    let units = vec![unit("a", "M", 2, NOW - DAY), unit("b", "M", 2, NOW - DAY + 1)];
    (c, units, vec![])
}

/// The plan as the recipe has it, then the shaky parts brought back.
fn planned(units: &[Unit], recipe: RecipeId, shaky: &[ShakyUnit]) -> Plan {
    let (c, _, cards) = setup();
    let view = CourseView {
        course: &c,
        units,
        prereqs: &[],
        cards: &cards,
        checkpoints: &[],
        weights: &crate::fsrs::DEFAULT_WEIGHTS,
    };
    let mut p = build(&view, &[], clock());
    follow_recipe(&mut p, &view, recipe, default_tweaks(recipe), &[] as &[QuizDone], clock());
    bring_back(&mut p, &view, shaky, clock());
    p
}

fn shaky(unit: &str, parts: &[&str]) -> ShakyUnit {
    ShakyUnit { unit_id: unit.into(), parts: parts.iter().map(|&p| p.to_owned()).collect(), cleared_at: None }
}

/// Every step with the day it is on.
fn located(p: &Plan) -> Vec<(usize, &PlanItem)> {
    p.days.iter().enumerate().flat_map(|(d, day)| day.items.iter().map(move |it| (d, it))).collect()
}

fn shaky_steps(p: &Plan) -> Vec<(usize, &PlanItem)> {
    located(p).into_iter().filter(|(_, it)| it.kind == K::Shaky).collect()
}

#[test]
fn a_shaky_part_brings_its_unit_back_just_before_its_checkpoint() {
    let (_, units, _) = setup();
    let before = planned(&units, RecipeId::Deep, &[]);
    let p = planned(&units, RecipeId::Deep, &[shaky("a", &["Tangent lines"])]);

    let steps = shaky_steps(&p);
    assert_eq!(steps.len(), 1, "one step for the unit");
    let (day, step) = steps[0];
    assert_eq!(step.unit_id.as_deref(), Some("a"));
    assert!(!step.done);
    assert!(step.minutes <= 15, "a short step");
    // right before the unit's checkpoint, on its day
    let items = &p.days[day].items;
    let at = items.iter().position(|it| it.kind == K::Shaky).unwrap();
    let next = &items[at + 1];
    assert_eq!((next.kind, next.unit_id.as_deref()), (K::Checkpoint, Some("a")));

    // nothing else moved: take the step out and the plan is the recipe's
    let mut without = p.clone();
    for d in &mut without.days {
        d.items.retain(|it| it.kind != K::Shaky);
    }
    assert_eq!(without.days, before.days);
}

#[test]
fn a_practice_quiz_on_the_unit_counts_as_its_next_quiz() {
    let (_, units, _) = setup();
    let p = planned(&units, RecipeId::Quiz, &[shaky("b", &["Pass by value", "Loops"])]);
    let (day, _) = shaky_steps(&p)[0];
    let items = &p.days[day].items;
    let at = items.iter().position(|it| it.kind == K::Shaky).unwrap();
    assert_eq!((items[at + 1].kind, items[at + 1].unit_id.as_deref()), (K::Practice, Some("b")));
    let first_b_quiz = located(&p)
        .into_iter()
        .find(|(_, it)| it.unit_id.as_deref() == Some("b") && matches!(it.kind, K::Practice | K::Checkpoint))
        .unwrap();
    assert_eq!(first_b_quiz.0, day, "before the first of them, not a later one");
}

#[test]
fn a_unit_with_no_quiz_ahead_comes_back_today() {
    let (_, mut units, _) = setup();
    units[0].mastered_at = Some(NOW - 3 * DAY);
    units[0].started_at = Some(NOW - 4 * DAY);
    let p = planned(&units, RecipeId::Show, &[shaky("a", &["Tangent lines"])]);
    let steps = shaky_steps(&p);
    assert_eq!(steps.len(), 1);
    assert_eq!(steps[0].0, 0, "today");
    assert_eq!(p.days[0].items[0].kind, K::Shaky, "first thing today");
}

#[test]
fn got_it_on_the_last_shaky_part_clears_the_step_and_today_shows_it_done() {
    let (_, units, _) = setup();
    let today = ShakyUnit { cleared_at: Some(NOW - HOUR), ..shaky("a", &[]) };
    let p = planned(&units, RecipeId::Deep, &[today]);
    let steps = shaky_steps(&p);
    assert_eq!(steps.len(), 1);
    assert_eq!(steps[0].0, 0, "on today");
    assert!(steps[0].1.done);

    let yesterday = ShakyUnit { cleared_at: Some(NOW - DAY), ..shaky("a", &[]) };
    assert!(shaky_steps(&planned(&units, RecipeId::Deep, &[yesterday])).is_empty(), "gone the day after");
}

#[test]
fn marks_on_a_unit_outside_the_course_plan_nothing() {
    let (_, units, _) = setup();
    let p = planned(&units, RecipeId::Deep, &[shaky("elsewhere", &["Part"])]);
    assert!(shaky_steps(&p).is_empty());
}
