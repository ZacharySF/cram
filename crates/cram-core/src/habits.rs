//! Tutor habits: switches on the learning profile for how the tutor teaches, all on by default but Check what you know
//! first. Most are a line in the `{{learner}}` section while on ([`line`]; Five kinds of questions also tells the
//! writers, [`writer_line`]). The rest act through the server: a surprise review from an older unit ([`surprise`]),
//! an edge case and explain it back on a unit at the top level, mistake memory ([`remember`]) and the shape of a
//! checkpoint ([`checkpoint_plan`]). What a teaching chat is told about them when it starts is [`session_block`]. See
//! docs/architecture.md § "Tutor habits".

use contract::{Habit, HabitDef, Id, LearningProfile, MistakeNote, PlannedQuestion, Question, QuestionKind, Unit};

use crate::levels::SURPRISE_DAYS;
use crate::{Clock, Ms, quiz};

#[cfg(test)]
mod tests;

/// Every habit in the order the list shows them (the letters of the design: A, B, C, E–K; devil's advocate, L, is its
/// own switch and D is the levels rule).
pub const HABITS: [Habit; 10] = [
    Habit::AskFirst,
    Habit::CheckFirst,
    Habit::OneQuestion,
    Habit::FiveKinds,
    Habit::NewAngle,
    Habit::SurpriseReview,
    Habit::TeachBack,
    Habit::MixedTest,
    Habit::MistakeMemory,
    Habit::NoFlattery,
];

/// The habits a new profile (or one stored before habits) has on: all but Check what you know first.
pub fn defaults() -> Vec<Habit> {
    HABITS.into_iter().filter(|h| *h != Habit::CheckFirst).collect()
}

/// A list of habits as kept: each once, in catalog order.
pub fn clean(habits: &[Habit]) -> Vec<Habit> {
    HABITS.into_iter().filter(|h| habits.contains(h)).collect()
}

pub fn habit_def(id: Habit) -> HabitDef {
    let (name, does) = match id {
        Habit::AskFirst => ("Ask before teaching", "Quick answer or a lesson: you say"),
        Habit::CheckFirst => ("Check what you know first", "Questions before any teaching"),
        Habit::OneQuestion => ("One question at a time", "One question, then it stops"),
        Habit::FiveKinds => ("Five kinds of questions", "Predict, why, flaw, apply, connect"),
        Habit::NewAngle => ("Re-test from a new angle", "Asked again another way after a fix"),
        Habit::SurpriseReview => ("Surprise review", "An older unit drops in now and then"),
        Habit::TeachBack => ("Level 5: teach it back", "Edge case, then explain it back"),
        Habit::MixedTest => ("Final mixed test", "Checkpoints: one per part + a joiner"),
        Habit::MistakeMemory => ("Mistake memory", "Starts from what you got wrong"),
        Habit::NoFlattery => ("No flattery", "“Not quite” and the gap, no praise"),
    };
    HabitDef { id, name: name.into(), does: does.into() }
}

/// Whether a habit is on (no profile yet: the defaults).
pub fn on(p: Option<&LearningProfile>, h: Habit) -> bool {
    p.map_or(h != Habit::CheckFirst, |p| p.habits.contains(&h))
}

// ───────────────────────────── prompt lines ─────────────────────────────

/// A teaching chat's line for a habit that is said in the prompt (`None` for those the server acts on).
pub fn line(h: Habit) -> Option<&'static str> {
    Some(match h {
        Habit::AskFirst => {
            "Ask before teaching: when they ask about something new, first ask in one line whether they want a quick \
             answer or a proper lesson, and do what they pick."
        }
        Habit::CheckFirst => {
            "Check what they know first: before teaching a new idea, ask 3 quick questions, easy to hard, one at a \
             time; teach nothing until they are done, then start where they actually are."
        }
        Habit::OneQuestion => {
            "One question at a time: a message asks at most one question and ends with it; no hints after it."
        }
        Habit::FiveKinds => {
            "Five kinds of questions: rotate through predict the result, explain why, find the flaw (a wrong claim or \
             step to fix), apply it to a new case, and connect two ideas."
        }
        Habit::NewAngle => {
            "Re-test from a new angle: right after you explain or correct something, ask about the same idea from a \
             different angle, not the same pattern with new numbers."
        }
        Habit::NoFlattery => {
            "No flattery: never praise a wrong, vague or half-right answer (no \"great try!\"); say \"not quite\" and \
             name the gap."
        }
        Habit::SurpriseReview | Habit::TeachBack | Habit::MixedTest | Habit::MistakeMemory => return None,
    })
}

/// The writers' line for a habit (quiz, card and notes writers): only Five kinds of questions has one.
pub fn writer_line(h: Habit) -> Option<&'static str> {
    (h == Habit::FiveKinds).then_some(
        "Five kinds of questions: spread the questions you write over predict the result, explain why, find the flaw \
         (a wrong claim or step to fix), apply it to a new case, and connect two ideas.",
    )
}

// ───────────────────────────── surprise review ─────────────────────────────

/// A unit of the course as the surprise review sees it: its last first try (`None`: never tried, so never studied).
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Studied<'a> {
    pub id: &'a str,
    pub title: &'a str,
    pub last_try: Option<Ms>,
}

/// The older unit a chat's one surprise question comes from, and how many days it has gone untouched.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Surprise<'a> {
    pub unit: Studied<'a>,
    pub days: i64,
}

/// The surprise review for a chat starting now: from the studied unit (one with a first try) outside the chat that
/// has gone longest without a try, at least [`SURPRISE_DAYS`] calendar days (so a miss is a missed surprise review
/// that drops its level); a tie goes to the earlier unit in `units`' order. None when the chat already had one today.
pub fn surprise<'a>(units: &[Studied<'a>], chat_units: &[Id], had_today: bool, clock: Clock) -> Option<Surprise<'a>> {
    if had_today {
        return None;
    }
    let today = clock.day_number(clock.now);
    units
        .iter()
        .filter(|u| !chat_units.iter().any(|c| c == u.id))
        .filter_map(|u| Some(Surprise { unit: *u, days: today - clock.day_number(u.last_try?) }))
        .filter(|s| s.days >= SURPRISE_DAYS)
        .fold(None, |best: Option<Surprise>, s| match best {
            Some(b) if b.unit.last_try <= s.unit.last_try => Some(b),
            _ => Some(s),
        })
}

// ───────────────────────────── mistake memory ─────────────────────────────

/// Kept per unit: the newest misses.
pub const MAX_MISTAKES: usize = 5;
/// A mistake's question and why are clipped to this many characters.
pub const CLIP: usize = 200;

/// `s` on one line, at most [`CLIP`] characters and "…"; a cut inside `$…$` or `$$…$$` math goes back to before it,
/// so the rest still renders.
fn clip(s: &str) -> String {
    let flat = s.split_whitespace().collect::<Vec<_>>().join(" ");
    if flat.chars().count() <= CLIP {
        return flat;
    }
    let mut cut: String = flat.chars().take(CLIP).collect();
    let (mut open, mut block, mut from) = (None, false, 0);
    while let Some(i) = cut[from..].find('$').map(|i| from + i) {
        let double = cut[i..].starts_with("$$");
        match open {
            None => (open, block) = (Some(i), double),
            Some(_) if double == block => open = None,
            Some(_) => {}
        }
        from = i + if double { 2 } else { 1 };
    }
    if let Some(i) = open {
        cut.truncate(i);
        cut.truncate(cut.trim_end().len());
    }
    cut.push('…');
    cut
}

/// A first-try miss as mistake memory keeps it: the question, what they answered (`said`, as stored: a choice index
/// reads as its text), the right answer, and the grader's feedback or else the question's explanation. The server
/// gives it an id and a time.
pub fn remember(q: &Question, said: &str, feedback: &str) -> MistakeNote {
    let why = if feedback.trim().is_empty() { &q.explanation } else { feedback };
    MistakeNote {
        id: String::new(),
        unit_id: q.unit_id.clone(),
        prompt: clip(&q.prompt),
        said: clip(&quiz::shown(q, said)),
        right: clip(&quiz::shown(q, &q.answer)),
        why: clip(why),
        at: 0,
    }
}

// ───────────────────────────── what a session starts from ─────────────────────────────

/// What a teaching chat is told when it starts, each part already gated by its habit.
#[derive(Debug, Clone, Default)]
pub struct Session<'a> {
    /// Mistake memory: per unit of the chat, its title and remembered misses.
    pub mistakes: Vec<(&'a str, &'a [MistakeNote])>,
    /// Surprise review.
    pub surprise: Option<Surprise<'a>>,
    /// Level 5: the chat's units at the top level or mastered.
    pub teach_back: Vec<&'a str>,
    /// The course takes typed answers, so explain-back cards can be asked.
    pub explain_back: bool,
}

/// The "This session" section of a teaching chat's prompt ("" with nothing to say).
pub fn session_block(s: &Session) -> String {
    let mut out: Vec<String> = Vec::new();
    for (title, ms) in s.mistakes.iter().filter(|(_, ms)| !ms.is_empty()) {
        out.push(format!(
            "Mistake memory for “{title}”: they got these wrong before. Start from them: early on, check each with a \
             fresh question in a new form, and name it if it shows up again."
        ));
        for m in *ms {
            let said = if m.said.is_empty() { "nothing".to_owned() } else { m.said.clone() };
            out.push(format!("- {} They answered {said}; right: {}. {}", m.prompt, m.right, m.why));
        }
    }
    if !s.teach_back.is_empty() {
        let how = if s.explain_back {
            "ask them to explain the idea back in their own words (`ask_learner` kind `explainBack`)"
        } else {
            "ask them to explain the idea back in their own words in a message"
        };
        out.push(format!(
            "Level 5, teach it back: {} {} at the top. Offer one level-up round: a tricky edge case with \
             `ask_learner`, then {how}. Judge it strictly and name anything missing.",
            s.teach_back.iter().map(|t| format!("“{t}”")).collect::<Vec<_>>().join(", "),
            if s.teach_back.len() == 1 { "is" } else { "are" },
        ));
    }
    if let Some(x) = &s.surprise {
        out.push(format!(
            "Surprise review: once in this chat, at a natural break, ask one question on the earlier unit “{}” (not \
             touched for {} days) with `ask_learner` and `surprise: true`, without warning or teaching it first. If \
             they miss it, teach it briefly, then go back.",
            x.unit.title, x.days
        ));
    }
    if out.is_empty() {
        return String::new();
    }
    format!("\n\n## This session\n{}", out.join("\n"))
}

// ───────────────────────────── the final mixed test ─────────────────────────────

/// A checkpoint shaped as a final mixed test: per unit, one point per objective (kinds rotating, a joining problem's
/// kind kept for the join), then one problem that joins them when there are two or more. `None` when it would be
/// more questions than a checkpoint may have, so the usual writer writes it.
pub fn checkpoint_plan(units: &[&Unit], kinds: &[QuestionKind]) -> Option<Vec<PlannedQuestion>> {
    let parts: Vec<QuestionKind> = kinds.iter().copied().filter(|k| *k != QuestionKind::Problem).collect();
    let parts = if parts.is_empty() { kinds.to_vec() } else { parts };
    let join = [QuestionKind::Problem, QuestionKind::Explain]
        .into_iter()
        .find(|k| kinds.contains(k))
        .or_else(|| kinds.first().copied())?;
    let mut plan = Vec::new();
    for u in units {
        let objectives: Vec<&str> = if u.objectives.is_empty() {
            vec![u.title.as_str()]
        } else {
            u.objectives.iter().map(String::as_str).collect()
        };
        for (i, o) in objectives.iter().enumerate() {
            plan.push(PlannedQuestion {
                unit_id: u.id.clone(),
                objective: (*o).to_owned(),
                tests: "this part on its own".to_owned(),
                kind: parts[i % parts.len()],
                difficulty: 2,
            });
        }
        if objectives.len() > 1 {
            plan.push(PlannedQuestion {
                unit_id: u.id.clone(),
                objective: format!("All of “{}” together", u.title),
                tests: "one problem that needs every part above together, as the exam would join them".to_owned(),
                kind: join,
                difficulty: 3,
            });
        }
    }
    (plan.len() <= usize::from(quiz::max_count(contract::QuizKind::Checkpoint))).then_some(plan)
}
