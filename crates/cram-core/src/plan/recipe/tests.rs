use super::*;
use crate::learning::{RECIPES, default_tweaks};
use crate::plan::build;
use crate::testutil::*;
use crate::{Card, CheckpointResult, Course, DAY, HOUR, Unit};
use contract::{PlanItemKind as K, PrimingStatus};

/// Primed, no mock exam: an exam in 20 days, two units, a card under review on the first.
fn setup() -> (Course, Vec<Unit>, Vec<Card>) {
    let mut c = course(Some(NOW + 20 * DAY));
    c.priming = PrimingStatus::Done;
    c.settings.mock_exam_days_before = 0;
    let units = vec![unit("a", "M", 2, NOW - DAY), unit("b", "M", 2, NOW - DAY + 1)];
    let cards = vec![reviewed_card("k1", "a", 2.0, 3.0), reviewed_card("k2", "a", 1.0, 1.0)];
    (c, units, cards)
}

fn planned(c: &Course, units: &[Unit], cards: &[Card], recipe: RecipeId, tweaks: Tweaks, quizzes: &[QuizDone]) -> Plan {
    let view =
        CourseView { course: c, units, prereqs: &[], cards, checkpoints: &[], weights: &crate::fsrs::DEFAULT_WEIGHTS };
    let mut p = build(&view, &[], clock());
    follow_recipe(&mut p, &view, recipe, tweaks, quizzes, clock());
    p
}

fn plan_for(recipe: RecipeId) -> Plan {
    let (c, units, cards) = setup();
    planned(&c, &units, &cards, recipe, default_tweaks(recipe), &[])
}

/// A step's kind, with a Practice step's difficulty.
type Step = (K, Option<Difficulty>);

/// The kinds of one unit's steps, in plan order.
fn steps(p: &Plan, unit: &str) -> Vec<Step> {
    p.days
        .iter()
        .flat_map(|d| &d.items)
        .filter(|it| it.unit_id.as_deref() == Some(unit))
        .map(|it| (it.kind, it.difficulty))
        .collect()
}

fn all(p: &Plan) -> impl Iterator<Item = &PlanItem> {
    p.days.iter().flat_map(|d| &d.items)
}

fn count(p: &Plan, kind: K) -> usize {
    all(p).filter(|it| it.kind == kind).count()
}

#[test]
fn each_recipe_plans_its_own_steps_for_a_unit() {
    use Difficulty::*;
    let expect: [(RecipeId, Vec<Step>); 8] = [
        (RecipeId::Deep, vec![(K::Notes, None), (K::Checkpoint, None)]),
        (RecipeId::Quiz, vec![(K::Practice, Some(Mixed)), (K::Learn, None), (K::Checkpoint, None)]),
        (RecipeId::Show, vec![(K::Learn, None), (K::Checkpoint, None)]),
        (RecipeId::Socratic, vec![(K::Learn, None), (K::Checkpoint, None)]),
        (RecipeId::Cards, vec![(K::Learn, None), (K::Checkpoint, None)]),
        (RecipeId::Cram, vec![(K::OnceOver, None), (K::Checkpoint, None)]),
        (RecipeId::Solo, vec![(K::Notes, None), (K::Checkpoint, None)]),
        (
            RecipeId::Ladder,
            vec![
                (K::Practice, Some(Easier)),
                (K::Practice, Some(Mixed)),
                (K::Practice, Some(Harder)),
                (K::Checkpoint, None),
            ],
        ),
    ];
    for (recipe, want) in expect {
        let p = plan_for(recipe);
        for u in ["a", "b"] {
            assert_eq!(steps(&p, u), want, "{recipe:?} {u}");
        }
    }
}

#[test]
fn show_me_then_let_me_is_the_plan_as_it_was() {
    let (c, units, cards) = setup();
    let view = CourseView {
        course: &c,
        units: &units,
        prereqs: &[],
        cards: &cards,
        checkpoints: &[],
        weights: &crate::fsrs::DEFAULT_WEIGHTS,
    };
    let before = build(&view, &[], clock());
    let after = planned(&c, &units, &cards, RecipeId::Show, default_tweaks(RecipeId::Show), &[]);
    assert_eq!(after.days, before.days);
}

#[test]
fn review_is_always_kept_whatever_the_recipe() {
    let baseline = count(&plan_for(RecipeId::Show), K::Review);
    assert!(baseline > 0);
    for recipe in RECIPES {
        let p = plan_for(recipe);
        let reviews = count(&p, K::Review);
        let review_quizzes = all(&p).filter(|it| it.kind == K::Practice && it.unit_id.is_none()).count();
        if default_tweaks(recipe).cards {
            assert_eq!(reviews, baseline, "{recipe:?} keeps the card reviews");
        } else {
            assert_eq!(reviews, 0, "{recipe:?} plans no card review");
            assert!(review_quizzes > 0, "{recipe:?} reviews with quizzes instead");
        }
    }
}

#[test]
fn deep_notes_plans_no_flashcards_and_its_misses_come_back_as_quiz_questions() {
    let p = plan_for(RecipeId::Deep);
    assert!(all(&p).all(|it| !reviews_cards(it.kind)));
    let quiz = all(&p).find(|it| it.kind == K::Practice && it.unit_id.is_none()).unwrap();
    assert_eq!(quiz.difficulty, Some(Difficulty::Adaptive), "weighted toward misses");
}

#[test]
fn the_courses_flashcards_switch_wins_over_flashcard_heavy() {
    let (mut c, units, cards) = setup();
    c.settings.flashcards = false;
    let p = planned(&c, &units, &cards, RecipeId::Cards, default_tweaks(RecipeId::Cards), &[]);
    assert!(all(&p).all(|it| !reviews_cards(it.kind)), "no card review of any kind");
    assert!(all(&p).any(|it| it.kind == K::Practice && it.unit_id.is_none()), "review still kept, as quizzes");
}

#[test]
fn flashcard_heavy_adds_a_weekly_quiz() {
    let p = plan_for(RecipeId::Cards);
    let weekly: Vec<usize> = p
        .days
        .iter()
        .enumerate()
        .filter(|(_, d)| d.items.iter().any(|it| it.kind == K::Practice && it.unit_id.is_none()))
        .map(|(i, _)| i)
        .collect();
    assert_eq!(weekly, [6, 13]);
}

#[test]
fn solo_plans_no_tutor_steps() {
    let p = plan_for(RecipeId::Solo);
    assert_eq!(count(&p, K::Learn) + count(&p, K::OnceOver), 0);
    // Chat off on any recipe turns its lessons into notes.
    let (c, units, cards) = setup();
    let no_chat = Tweaks { chat: false, ..default_tweaks(RecipeId::Quiz) };
    let p = planned(&c, &units, &cards, RecipeId::Quiz, no_chat, &[]);
    assert_eq!(count(&p, K::Learn), 0);
    assert_eq!(steps(&p, "a").iter().map(|s| s.0).collect::<Vec<_>>(), [K::Practice, K::Notes, K::Checkpoint]);
    // Notes first on a recipe without it: notes lead the unit.
    let notes = Tweaks { notes: true, ..default_tweaks(RecipeId::Show) };
    let p = planned(&c, &units, &cards, RecipeId::Show, notes, &[]);
    assert_eq!(steps(&p, "a").iter().map(|s| s.0).collect::<Vec<_>>(), [K::Notes, K::Learn, K::Checkpoint]);
}

#[test]
fn last_minute_cram_plans_a_once_over_a_mock_and_sure_but_wrong_first() {
    let p = plan_for(RecipeId::Cram);
    assert_eq!(count(&p, K::Mock), 1);
    let today = &p.days[0].items;
    assert_eq!(
        (today[0].kind, today[0].difficulty, today[0].unit_id.as_deref()),
        (K::Practice, Some(Difficulty::Adaptive), None)
    );
    // A mock already planned by the course is not doubled.
    let (mut c, units, cards) = setup();
    c.settings.mock_exam_days_before = 3;
    let p = planned(&c, &units, &cards, RecipeId::Cram, default_tweaks(RecipeId::Cram), &[]);
    assert_eq!(count(&p, K::Mock), 1);
}

#[test]
fn todays_steps_are_done_as_their_quizzes_finish_and_a_later_step_done_means_the_earlier_too() {
    let (c, mut units, cards) = setup();
    let easy = |unit: &str| QuizDone {
        kind: QuizKind::Practice,
        unit_ids: vec![unit.into()],
        difficulty: Difficulty::Easier,
        at: NOW - HOUR,
    };
    let p = planned(&c, &units, &cards, RecipeId::Ladder, default_tweaks(RecipeId::Ladder), &[easy("a")]);
    let done: Vec<bool> = all(&p).filter(|it| it.unit_id.as_deref() == Some("a")).map(|it| it.done).collect();
    assert_eq!(done, [true, false, false, false]);
    // Yesterday's quiz doesn't count today.
    let old = QuizDone { at: NOW - DAY, ..easy("a") };
    let p = planned(&c, &units, &cards, RecipeId::Ladder, default_tweaks(RecipeId::Ladder), &[old]);
    assert!(all(&p).filter(|it| it.unit_id.as_deref() == Some("a")).all(|it| !it.done));
    // The harder quiz done: the easier one counts as done too.
    let hard = QuizDone { difficulty: Difficulty::Harder, ..easy("a") };
    let p = planned(&c, &units, &cards, RecipeId::Ladder, default_tweaks(RecipeId::Ladder), &[hard]);
    let done: Vec<bool> = all(&p).filter(|it| it.unit_id.as_deref() == Some("a")).map(|it| it.done).collect();
    assert_eq!(done, [true, true, true, false]);
    // Notes are done once the unit was started today.
    units[0].started_at = Some(NOW - HOUR);
    let p = planned(&c, &units, &cards, RecipeId::Deep, default_tweaks(RecipeId::Deep), &[]);
    assert!(all(&p).find(|it| it.kind == K::Notes && it.unit_id.as_deref() == Some("a")).unwrap().done);
}

#[test]
fn a_checkpoint_passed_today_marks_every_step_of_the_unit_done() {
    let (c, mut units, cards) = setup();
    units[0].mastered_at = Some(NOW - HOUR);
    let checkpoints = [CheckpointResult { unit_id: "a".into(), score: 1.0, passed: true, at: NOW - HOUR }];
    let view = CourseView {
        course: &c,
        units: &units,
        prereqs: &[],
        cards: &cards,
        checkpoints: &checkpoints,
        weights: &crate::fsrs::DEFAULT_WEIGHTS,
    };
    let mut p = build(&view, &[], clock());
    follow_recipe(&mut p, &view, RecipeId::Quiz, default_tweaks(RecipeId::Quiz), &[], clock());
    assert!(all(&p).filter(|it| it.unit_id.as_deref() == Some("a")).all(|it| it.done));
}
