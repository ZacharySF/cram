//! The plan as the learner's study recipe has it (docs/architecture.md § "How you learn"): each unit's Learn and
//! Checkpoint become the recipe's steps (notes, a tutor lesson, practice quizzes, a once-over, the checkpoint), and
//! the days get what the recipe adds. Review is always kept: without flashcards (the recipe's tweak or the course's
//! switch, which wins) it comes back as a review quiz every other day, weighted toward misses. Show me, then let me
//! with its own tweaks is the plan as `plan::build` makes it.

use contract::{Difficulty, PlanItemKind, PlanMode, QuizKind, RecipeId, Tweaks};

use crate::plan::{MOCK_MINUTES, reviews_cards};
use crate::{Clock, CourseView, Id, Ms, Phase, Plan, PlanItem};

/// A practice quiz's planned minutes.
const PRACTICE_MINUTES: u16 = 10;
/// A notes step in front of a recipe's own first step.
const NOTES_MINUTES: u16 = 15;
/// Flashcard heavy's weekly quiz.
const WEEKLY_MINUTES: u16 = 15;
/// A step that cuts the lesson short never plans less than this.
const MIN_STEP_MINUTES: u16 = 10;
/// The share of the lesson a once-over takes (Last-minute cram).
const ONCE_OVER_SHARE: f64 = 0.4;

/// A finished quiz, what the steps it stands for are marked done by.
#[derive(Debug, Clone, PartialEq)]
pub struct QuizDone {
    pub kind: QuizKind,
    pub unit_ids: Vec<Id>,
    pub difficulty: Difficulty,
    pub at: Ms,
}

fn step(
    kind: PlanItemKind,
    unit_id: Option<Id>,
    title: String,
    minutes: u16,
    difficulty: Option<Difficulty>,
) -> PlanItem {
    PlanItem { kind, unit_id, title, minutes, done: false, depth: None, difficulty }
}

/// The steps before the checkpoint for a unit's Learn item. A lesson is a Notes step while chat is off; Notes first
/// puts notes in front of a recipe that doesn't start with them. Notes and lessons are done when the Learn was.
fn lesson(recipe: RecipeId, tweaks: Tweaks, learn: PlanItem, name: &str) -> Vec<PlanItem> {
    let unit = learn.unit_id.clone();
    let full = learn.minutes;
    let half = (full / 2).max(MIN_STEP_MINUTES);
    let done = learn.done;
    let teach = |kind: PlanItemKind, title: String, minutes: u16| {
        let kind = if tweaks.chat { kind } else { PlanItemKind::Notes };
        PlanItem { done, ..step(kind, unit.clone(), title, minutes, None) }
    };
    let notes = |minutes: u16| PlanItem {
        done,
        ..step(PlanItemKind::Notes, unit.clone(), format!("Notes: {name}"), minutes, None)
    };
    let practice =
        |d: Difficulty, title: String| step(PlanItemKind::Practice, unit.clone(), title, PRACTICE_MINUTES, Some(d));
    let mut steps = match recipe {
        RecipeId::Deep | RecipeId::Solo => vec![notes(full)],
        RecipeId::Show | RecipeId::Socratic if tweaks.chat => vec![learn],
        RecipeId::Show | RecipeId::Socratic => vec![teach(PlanItemKind::Learn, learn.title, full)],
        RecipeId::Quiz => vec![
            practice(Difficulty::Mixed, format!("Quiz: {name}")),
            teach(PlanItemKind::Learn, format!("Learn the misses: {name}"), half),
        ],
        RecipeId::Cards => vec![teach(PlanItemKind::Learn, format!("Short lesson: {name}"), half)],
        RecipeId::Cram => {
            let minutes = ((f64::from(full) * ONCE_OVER_SHARE).round() as u16).max(MIN_STEP_MINUTES);
            vec![teach(PlanItemKind::OnceOver, format!("Once-over: {name}"), minutes)]
        }
        RecipeId::Ladder => vec![
            practice(Difficulty::Easier, format!("Easy problems: {name}")),
            practice(Difficulty::Mixed, format!("Harder: {name}")),
            practice(Difficulty::Harder, format!("Harder still: {name}")),
        ],
    };
    if tweaks.notes && steps.first().is_some_and(|s| s.kind != PlanItemKind::Notes) {
        steps.insert(0, notes(NOTES_MINUTES));
    }
    steps
}

/// The checkpoint under the recipe's name for it.
fn checkpoint(recipe: RecipeId, mut it: PlanItem, name: &str) -> PlanItem {
    let label = match recipe {
        RecipeId::Quiz => "Re-quiz",
        RecipeId::Socratic => "Mixed test",
        RecipeId::Ladder => "Exam-level",
        _ => return it,
    };
    it.title = format!("{label}: {name}");
    it
}

/// A step that studies one unit.
fn unit_step(it: &PlanItem) -> bool {
    it.unit_id.is_some()
        && matches!(
            it.kind,
            PlanItemKind::Learn
                | PlanItemKind::Notes
                | PlanItemKind::OnceOver
                | PlanItemKind::Practice
                | PlanItemKind::Checkpoint
        )
}

/// Today's steps done by today's quizzes: a practice step by a practice quiz of its difficulty (on its unit, or any
/// scope for one without a unit). Then, per unit, a step done means every step before it is done too.
fn mark_done(items: &mut [PlanItem], today: &[&QuizDone]) {
    for it in items.iter_mut().filter(|it| it.kind == PlanItemKind::Practice) {
        it.done |= today.iter().any(|q| {
            q.kind == QuizKind::Practice
                && Some(q.difficulty) == it.difficulty
                && it.unit_id.as_ref().is_none_or(|u| q.unit_ids.contains(u))
        });
    }
    for i in (0..items.len()).rev() {
        if !items[i].done || !unit_step(&items[i]) {
            continue;
        }
        let unit = items[i].unit_id.clone();
        for it in items[..i].iter_mut().filter(|it| unit_step(it) && it.unit_id == unit) {
            it.done = true;
        }
    }
}

/// Follows the recipe and its tweaks (see the module docs). In the time-aware plans (close to the exam) only the
/// tutor and flashcard tweaks apply: their lessons become notes, their card reviews quizzes.
pub fn follow_recipe(
    p: &mut Plan,
    view: &CourseView,
    recipe: RecipeId,
    tweaks: Tweaks,
    quizzes: &[QuizDone],
    clock: Clock,
) {
    let cards = tweaks.cards && view.course.settings.flashcards;
    let classic = matches!(p.mode, PlanMode::Full | PlanMode::Open);
    let name = |id: &Option<Id>| {
        id.as_ref().and_then(|id| view.units.iter().find(|u| &u.id == id)).map_or("", |u| u.title.as_str())
    };
    for day in &mut p.days {
        let mut out = Vec::with_capacity(day.items.len() + 2);
        for it in std::mem::take(&mut day.items) {
            match it.kind {
                k if !cards && reviews_cards(k) => {}
                PlanItemKind::Learn if classic => {
                    let n = name(&it.unit_id);
                    out.extend(lesson(recipe, tweaks, it, n));
                }
                PlanItemKind::Checkpoint if classic => {
                    let n = name(&it.unit_id);
                    out.push(checkpoint(recipe, it, n));
                }
                PlanItemKind::Learn | PlanItemKind::OnceOver if !tweaks.chat => {
                    out.push(PlanItem { kind: PlanItemKind::Notes, ..it });
                }
                _ => out.push(it),
            }
        }
        day.items = out;
    }

    // What there is to review by each day: something learned before today, or a unit studied on an earlier day.
    let today = clock.day_number(clock.now);
    let start = clock.start_of_day_number(today);
    let learned_before = view.units.iter().any(|u| {
        u.tested_out || u.started_at.is_some_and(|at| at < start) || u.mastered_at.is_some_and(|at| at < start)
    }) || view.cards.iter().any(|c| !c.suspended && c.memory.phase != Phase::New);
    let mut material = Vec::with_capacity(p.days.len());
    let mut studied = learned_before;
    for day in &p.days {
        material.push(studied && !day.is_exam_day);
        studied |= day.items.iter().any(unit_step);
    }

    let adaptive = |title: &str, minutes: u16| {
        step(PlanItemKind::Practice, None, title.to_owned(), minutes, Some(Difficulty::Adaptive))
    };
    let cram = classic && recipe == RecipeId::Cram;
    for (i, day) in p.days.iter_mut().enumerate() {
        if !material[i] {
            continue;
        }
        if cram {
            day.items.insert(0, adaptive("Sure-but-wrong first", PRACTICE_MINUTES));
        } else if !cards && i % 2 == 0 {
            day.items.insert(0, adaptive("Review quiz", PRACTICE_MINUTES));
        }
        if classic && recipe == RecipeId::Cards && i % 7 == 6 {
            day.items.push(step(
                PlanItemKind::Practice,
                None,
                "Weekly quiz".into(),
                WEEKLY_MINUTES,
                Some(Difficulty::Mixed),
            ));
        }
    }
    if cram
        && !p.days.iter().any(|d| d.items.iter().any(|it| it.kind == PlanItemKind::Mock))
        && let Some(last) = p.days.iter_mut().rev().find(|d| d.items.iter().any(unit_step))
    {
        last.items.push(step(PlanItemKind::Mock, None, "Mock exam".into(), MOCK_MINUTES, None));
    }

    let done_today: Vec<&QuizDone> = quizzes.iter().filter(|q| clock.day_number(q.at) == today).collect();
    if let Some(first) = p.days.first_mut() {
        mark_done(&mut first.items, &done_today);
    }
}

#[cfg(test)]
mod tests;
