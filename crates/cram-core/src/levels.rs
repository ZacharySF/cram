//! Levels: five steps per unit, from knowing the facts to answering like the exam, and the rule that moves a unit up
//! them. A unit at level `n` (0–5) has cleared `n` steps and works on step `n + 1`. It moves up when 3 of its last 4
//! first tries since it reached its level were right, at least one of those from memory, and every miss since then has
//! been fixed by a fresh twin answered right first try (a sure-but-wrong miss by a second twin a day later). A missed
//! surprise review drops it one step, at most once a day. The learner can always move it up anyway or keep it where it
//! is. Pure logic: the server records the tries and keeps the standing (docs/levels.md).

use std::collections::HashSet;

use contract::LevelAction;

use crate::{CardKind, Clock, Day, Id, Ms, QuestionKind, QuizKind, Rating};

/// The highest level.
pub const TOP: u8 = 5;
/// How many of the latest first tries the rule looks at.
pub const WINDOW: usize = 4;
/// How many of them must be right.
pub const NEED_RIGHT: usize = 3;
/// Days without a try after which a miss is a missed surprise review.
pub const SURPRISE_DAYS: i64 = 3;

/// One step of the staircase.
#[derive(Debug)]
pub struct Level {
    /// 1 to [`TOP`].
    pub n: u8,
    /// "Do it".
    pub name: &'static str,
    /// What its questions ask of the learner, as the question maker is told.
    pub asks: &'static str,
}

pub const LEVELS: [Level; TOP as usize] = [
    Level {
        n: 1,
        name: "Know it",
        asks: "recall or recognise the unit's facts, definitions and rules: one step, nothing to work out",
    },
    Level { n: 2, name: "Do it", asks: "use one skill on a standard case, the way it was taught: one or two steps" },
    Level {
        n: 3,
        name: "Twist it",
        asks: "the same skill in a new look: from a graph, a table or words, run backwards (given the result, find the \
               input), spot the error in a worked step, or choose the method; two or three steps",
    },
    Level {
        n: 4,
        name: "Combine it",
        asks: "one problem that needs this unit together with a unit it builds on: three to five steps",
    },
    Level {
        n: 5,
        name: "Exam it",
        asks: "exam level: the kind of question the exam asks, with an edge case to watch for, or explaining why a step \
               works as if teaching it",
    },
];

/// Step `n`; out of range reads as the nearest step.
pub fn level(n: u8) -> &'static Level {
    &LEVELS[usize::from(n.clamp(1, TOP)) - 1]
}

/// A first try at a question on one unit: a quiz answer, a chat question card or a card review.
#[derive(Debug, Clone, PartialEq)]
pub struct Try {
    pub id: Id,
    pub at: Ms,
    /// 1–5: the step the question asks for ([`demand`], or the level a made question was written at).
    pub demand: u8,
    /// Fully right ([`right`], [`review_right`]); half right is not yet.
    pub right: bool,
    /// They said they were sure before the answer showed.
    pub sure: bool,
    /// Answered from memory ([`from_memory`]).
    pub from_memory: bool,
    /// A card review: it counts like any try but a miss needs no twin, since FSRS brings the card itself back.
    pub review: bool,
    /// The miss this twin was made to fix.
    pub twin_of: Option<Id>,
}

/// Where a unit stands.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct Standing {
    /// 0–[`TOP`].
    pub level: u8,
    /// When the level last changed (0: never): only tries after it count.
    pub since: Ms,
    /// Stay here: the rule shows it is met but doesn't move the unit.
    pub held: bool,
    /// The day it last dropped, so a missed surprise review drops it at most once a day.
    pub dropped_on: Option<Day>,
}

/// A miss still to fix.
#[derive(Debug, Clone, PartialEq)]
pub struct Fix {
    pub miss: Id,
    /// Twins it needs answered right: 1, or 2 for a sure-but-wrong miss.
    pub needs: u8,
    /// Right twins so far that count.
    pub done: u8,
    /// When the second twin of a sure miss may be answered (the start of the day after the first right twin).
    pub due: Option<Ms>,
}

/// What the next step needs, for the unit's standing and tries.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct Climb {
    /// The last (up to [`WINDOW`]) tries that count, oldest first.
    pub window: Vec<bool>,
    /// A right try in the window was from memory.
    pub from_memory: bool,
    /// Misses not fixed yet.
    pub fixes: Vec<Fix>,
    /// The rule is met.
    pub ready: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Change {
    /// Moved up to this level.
    Up(u8),
    /// Dropped to this level.
    Drop(u8),
}

/// The rule's state for a unit at `st`. Counted tries are those after the level last changed that ask at least the
/// next step's demand; misses to fix are every miss after it (a twin's own miss re-queues a twin of the same miss
/// instead of adding one), less card reviews.
pub fn climb(st: &Standing, tries: &[Try], clock: Clock) -> Climb {
    if st.level >= TOP {
        return Climb::default();
    }
    let mut after: Vec<&Try> = tries.iter().filter(|t| t.at > st.since).collect();
    after.sort_by_key(|t| t.at);
    let counted: Vec<&Try> = after.iter().copied().filter(|t| t.demand > st.level).collect();
    let window = &counted[counted.len().saturating_sub(WINDOW)..];
    let rights = window.iter().filter(|t| t.right).count();
    let from_memory = window.iter().any(|t| t.right && t.from_memory);
    let fixes: Vec<Fix> = after
        .iter()
        .filter(|m| !m.right && !m.review && m.twin_of.is_none())
        .map(|m| fix(m, &after, clock))
        .filter(|f| f.done < f.needs)
        .collect();
    Climb {
        window: window.iter().map(|t| t.right).collect(),
        from_memory,
        ready: rights >= NEED_RIGHT && from_memory && fixes.is_empty(),
        fixes,
    }
}

/// How far miss `m` is fixed by the twins in `tries`.
fn fix(m: &Try, tries: &[&Try], clock: Clock) -> Fix {
    let needs = if m.sure { 2 } else { 1 };
    let rights: Vec<&&Try> = tries.iter().filter(|t| t.right && t.twin_of.as_ref() == Some(&m.id)).collect();
    let Some(first) = rights.first() else { return Fix { miss: m.id.clone(), needs, done: 0, due: None } };
    let first_day = clock.day_number(first.at);
    let later = rights.iter().any(|t| clock.day_number(t.at) > first_day);
    let due = (needs == 2).then(|| clock.start_of_day_number(first_day + 1));
    Fix { miss: m.id.clone(), needs, done: if later { 2 } else { 1 }.min(needs), due }
}

/// Applies `new` (already in `tries`) to `st`: a miss after [`SURPRISE_DAYS`] days without a try drops the unit a step
/// (at most once a day), else a met rule moves it up unless it is held. The level change starts a fresh count, so tries
/// sharing one instant (one quiz) move it at most one step.
pub fn settle(st: &mut Standing, tries: &[Try], new: &Try, clock: Clock) -> Option<Change> {
    let today = clock.day_of(new.at);
    if !new.right && st.level > 0 && st.dropped_on.as_ref() != Some(&today) {
        let before = tries.iter().filter(|t| t.at < new.at && t.id != new.id).map(|t| t.at).max();
        if before.is_some_and(|b| clock.day_number(new.at) - clock.day_number(b) >= SURPRISE_DAYS) {
            st.level -= 1;
            st.since = new.at;
            st.dropped_on = Some(today);
            return Some(Change::Drop(st.level));
        }
    }
    if st.held || st.level >= TOP || !climb(st, tries, clock).ready {
        return None;
    }
    st.level += 1;
    st.since = new.at;
    Some(Change::Up(st.level))
}

/// Move up anyway, Stay here, or let the rule move it again.
pub fn act(st: &mut Standing, action: LevelAction, now: Ms) {
    match action {
        LevelAction::Up => {
            if st.level < TOP {
                st.level += 1;
                st.since = now;
            }
            st.held = false;
        }
        LevelAction::Stay => st.held = true,
        LevelAction::Release => st.held = false,
    }
}

/// A graded answer counts as right only when fully right: half right is not yet.
pub fn right(score: f64) -> bool {
    score >= 1.0
}

/// A card review counts as right unless it was graded Again (Hard still recalled it).
pub fn review_right(rating: Rating) -> bool {
    rating != Rating::Again
}

/// The step a written question asks for: picking and recalling kinds sit at their difficulty (1–3), working kinds
/// (numbers, explanations, problems) one step up, and a mock exam's questions one more, as they're asked like the exam.
pub fn demand(kind: QuestionKind, difficulty: u8, quiz: QuizKind) -> u8 {
    let d = difficulty.clamp(1, 3);
    let base = match kind {
        QuestionKind::Numeric | QuestionKind::Explain | QuestionKind::Problem => d + 1,
        _ => d,
    };
    let exam = u8::from(quiz == QuizKind::Mock);
    (base + exam).min(TOP)
}

/// A card asks for recall (step 1), a problem card for doing it (step 2).
pub fn card_demand(kind: CardKind) -> u8 {
    if kind == CardKind::Problem { 2 } else { 1 }
}

/// From memory: on a later day than the unit was last taught (`taught`), or a unit never taught here. Card reviews are
/// from memory whatever the day.
pub fn from_memory(at: Ms, taught: Option<Ms>, clock: Clock) -> bool {
    taught.is_none_or(|t| clock.day_number(at) > clock.day_number(t))
}

/// A prompt as the seen list keeps it: lowercase words and numbers, everything else dropped.
pub fn seen_key(prompt: &str) -> String {
    words(prompt).collect::<Vec<_>>().join(" ")
}

fn words(s: &str) -> impl Iterator<Item = String> + '_ {
    s.split(|c: char| !c.is_alphanumeric()).filter(|w| !w.is_empty()).map(str::to_lowercase)
}

/// How alike two prompts' words must be (shared over all) to count as the same question when their numbers match too.
const ALIKE: f64 = 0.75;

/// `prompt` repeats a seen question: the same words and numbers, or a rewording (most words shared) with the same
/// numbers. New numbers or a new setting make a twin, not a repeat.
pub fn repeats(prompt: &str, seen: &[String]) -> bool {
    let key = seen_key(prompt);
    let numbers = |k: &str| {
        let mut n: Vec<String> =
            k.split(' ').filter(|w| w.chars().all(|c| c.is_ascii_digit())).map(str::to_owned).collect();
        n.sort();
        n
    };
    let set = |k: &str| k.split(' ').map(str::to_owned).collect::<HashSet<String>>();
    let (mine, my_numbers) = (set(&key), numbers(&key));
    seen.iter().any(|s| {
        if *s == key {
            return true;
        }
        if numbers(s) != my_numbers {
            return false;
        }
        let theirs = set(s);
        let shared = mine.intersection(&theirs).count() as f64;
        let all = mine.union(&theirs).count() as f64;
        all > 0.0 && shared / all >= ALIKE
    })
}

#[cfg(test)]
mod tests;
