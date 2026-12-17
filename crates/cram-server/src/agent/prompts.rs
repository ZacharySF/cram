//! System prompts: `common.md` + the role's file, rendered by plain placeholder replacement. The hearer, which runs
//! before any course exists, has a prompt of its own.

use chrono::{Local, TimeZone};
use contract::{ChatRole, Course, QuestionTypes, Source, SourceKind, Unit};
use cram_core::Clock;
use cram_core::learning::{Learner, learner_block};

use crate::db::enc;

const COMMON: &str = include_str!("../../prompts/common.md");
const BUILDER: &str = include_str!("../../prompts/builder.md");
const TUTOR: &str = include_str!("../../prompts/tutor.md");
const GUIDE: &str = include_str!("../../prompts/guide.md");
const QUIZ_WRITER: &str = include_str!("../../prompts/quiz_writer.md");
const GRADER: &str = include_str!("../../prompts/grader.md");
const PRIMING_WRITER: &str = include_str!("../../prompts/priming_writer.md");
const SHEET_WRITER: &str = include_str!("../../prompts/sheet_writer.md");
const CARD_WRITER: &str = include_str!("../../prompts/card_writer.md");
const NOTES_WRITER: &str = include_str!("../../prompts/notes_writer.md");
const QUESTION_MAKER: &str = include_str!("../../prompts/question_maker.md");
const SOLVER: &str = include_str!("../../prompts/solver.md");
const EXPLAIN_GRADER: &str = include_str!("../../prompts/explain_grader.md");
const VOICE_WRITER: &str = include_str!("../../prompts/voice_writer.md");
const TITLE_WRITER: &str = include_str!("../../prompts/title_writer.md");
/// Added to a quick cram's Tutor prompt.
const QUICK: &str = include_str!("../../prompts/quick.md");
/// Added to the prompt of a Tutor chat without a unit: the learner picks the topic.
const TUTOR_OPEN: &str = include_str!("../../prompts/tutor_open.md");
const HEARER: &str = include_str!("../../prompts/hearer.md");

/// The hearer's system prompt: today's date and weekday, so it can resolve "next Friday".
pub fn hearer(clock: Clock) -> String {
    let today = clock.today();
    let weekday = chrono::NaiveDate::parse_from_str(&today, "%Y-%m-%d").map(|d| d.format("%A").to_string());
    HEARER.replace("{{today}}", &today).replace("{{weekday}}", &weekday.unwrap_or_default())
}

#[derive(Clone, Copy)]
pub enum Prompt {
    Chat(ChatRole),
    QuizWriter,
    Grader,
    PrimingWriter,
    SheetWriter,
    CardWriter,
    NotesWriter,
    /// Writes a twin of a question ("New one like this", a twin of a miss).
    QuestionMaker,
    /// Solves a made question blind, to check its key.
    Solver,
    /// Checks an explain-it-back answer in the notes against its key points.
    ExplainGrader,
    /// Writes a course's textbook voice card from sample pages of its book (`crate::voice`).
    VoiceWriter,
    /// Shortens a course's long unit and module titles, once (`crate::titles`).
    TitleWriter,
}

impl Prompt {
    fn body(self) -> &'static str {
        match self {
            Prompt::Chat(ChatRole::Builder) => BUILDER,
            Prompt::Chat(ChatRole::Tutor) => TUTOR,
            Prompt::Chat(ChatRole::Guide) => GUIDE,
            Prompt::QuizWriter => QUIZ_WRITER,
            Prompt::Grader => GRADER,
            Prompt::PrimingWriter => PRIMING_WRITER,
            Prompt::SheetWriter => SHEET_WRITER,
            Prompt::CardWriter => CARD_WRITER,
            Prompt::NotesWriter => NOTES_WRITER,
            Prompt::QuestionMaker => QUESTION_MAKER,
            Prompt::Solver => SOLVER,
            Prompt::ExplainGrader => EXPLAIN_GRADER,
            Prompt::VoiceWriter => VOICE_WRITER,
            Prompt::TitleWriter => TITLE_WRITER,
        }
    }
}

/// "Final exam on Fri Dec 18, 9:00 (11 days)" or "no exam date".
pub fn exam_line(course: &Course, clock: Clock) -> String {
    let Some(at) = course.exam_at else { return "no exam date".to_owned() };
    let Some(when) = Local.timestamp_millis_opt(at).single() else { return "no exam date".to_owned() };
    let days = days_left(course, clock).unwrap_or(0);
    let left = match days {
        ..0 => "already past".to_owned(),
        0 => "today".to_owned(),
        1 => "tomorrow".to_owned(),
        n => format!("{n} days"),
    };
    let label = if course.exam_label.trim().is_empty() { "Exam" } else { course.exam_label.trim() };
    format!("{label} on {} ({left})", when.format("%a %b %-d, %-H:%M"))
}

/// Whole local days from today to the exam day.
pub fn days_left(course: &Course, clock: Clock) -> Option<i64> {
    let at = course.exam_at?;
    let day = |ms: i64| chrono::NaiveDate::parse_from_str(&clock.day_of(ms), "%Y-%m-%d").ok();
    Some((day(at)? - day(clock.now)?).num_days())
}

pub fn source_lines(sources: &[Source]) -> String {
    if sources.is_empty() {
        return "(no sources uploaded yet)".to_owned();
    }
    sources
        .iter()
        .map(|s| {
            // Shared without the file: only its name and page references exist here.
            let path = if s.path.is_empty() { "(file not on this machine)" } else { s.path.as_str() };
            let hint = if s.kind == SourceKind::Link { " (a web page or video: `read` the address)" } else { "" };
            let priority = if s.priority { " · PRIORITY (the learner wants this one used first)" } else { "" };
            // one line per source, however the learner wrapped their comment
            let note = if s.note.is_empty() {
                String::new()
            } else {
                format!(" · learner's note: {}", s.note.split_whitespace().collect::<Vec<_>>().join(" "))
            };
            // a cited `page` is the PDF's page: the map says which printed page each one is
            let pages = crate::pagemap::line(&s.id)
                .map(|l| format!(" · page map (cite the PDF page): {l}"))
                .unwrap_or_default();
            format!("- {} · {} · {} · {path}{hint}{priority}{note}{pages}", s.id, enc(&s.kind), s.name)
        })
        .collect::<Vec<_>>()
        .join("\n")
}

/// The lines about asking the learner, by the course's question types: (common rule, how the tutor asks, how it
/// checks the why).
fn asking(types: QuestionTypes) -> (&'static str, &'static str, &'static str) {
    match types {
        QuestionTypes::MultipleChoice => (
            "- The learner chose multiple choice questions: every question you put to them (inline questions, \
             quizzes, priming) has 4 options, one right, the others plausible distractors built from common \
             mistakes. Don't ask them to type an answer unless a quiz explicitly allows other kinds.",
            "Every `ask_learner` question is multiple choice. Give 4 distinct `choices` (the right one plus \
             distractors built from the typical mistakes for this step, e.g. a sign slip, a forgotten factor, the \
             indeterminate form taken at face value), in varied order, and `correct`: the 1-based number of the right \
             one, so CRAM can tell you whether they got it right. Also give a short `explanation` (why the right \
             choice is right and the tempting wrong one wrong): the moment they answer, CRAM shows them right or \
             wrong, the right choice and that explanation, so your next message builds on it instead of repeating it. \
             A question without choices is refused. To check a computation, put candidate results in the choices; to \
             check understanding, put competing explanations in them.",
            "- Every few ideas, check the why with `ask_learner`: choices are competing explanations of the idea (one \
             right, the others common misreadings), then say precisely what the wrong ones miss.",
        ),
        QuestionTypes::Mixed => (
            "- The learner chose mixed question types: besides multiple choice (4 options built from common \
             mistakes), ask for typed answers, numbers, fill-in-the-blank, explanations in their own words and worked \
             problems wherever those test the idea better than picking.",
            "Pick the `ask_learner` kind that tests the step best. `choice`: 4 distinct `choices` (the right one plus \
             distractors from the typical mistakes for this step) and `correct`, the 1-based number of the right one. \
             `text`: they type the result (a number, an expression, a short phrase); give the expected `answer` so \
             CRAM can tell you whether a number or exact match is right. Mix them: a computation is usually better \
             typed, a concept check as choices. Always give a short `explanation` (why the right answer is right): \
             the moment they answer, CRAM shows right or wrong, the answer and that explanation, so your next \
             message builds on it instead of repeating it.",
            "- Every few ideas, ask them to explain it back in their own words (`ask_learner` kind `explainBack`), \
             then say precisely what was missing.",
        ),
    }
}

/// The role's system prompt. `learner` (the teaching chats, Tutor and Guide, and the quiz, card and notes writers)
/// renders `{{learner}}`, how this learner learns; without it the section is left out.
pub fn render(
    prompt: Prompt,
    course: &Course,
    units: &[&Unit],
    sources: &[Source],
    learner: Option<&Learner>,
    clock: Clock,
) -> String {
    let tutor = matches!(prompt, Prompt::Chat(ChatRole::Tutor));
    let open = tutor && units.is_empty();
    let unit_list = if open {
        "no unit yet (see “Without a unit” below)".to_owned()
    } else if units.is_empty() {
        "none".to_owned()
    } else {
        units.iter().map(|u| u.title.as_str()).collect::<Vec<_>>().join(", ")
    };
    let mut text = format!("{COMMON}\n\n{}", prompt.body());
    if course.quick && tutor {
        text.push_str(&format!("\n\n{QUICK}"));
    }
    if open {
        text.push_str(&format!("\n\n{TUTOR_OPEN}"));
    }
    let (questions, ask, check_why) = asking(course.settings.question_types);
    text = match learner {
        Some(l) => text.replace("{{learner}}", &learner_block(l)),
        None => text.replace("{{learner}}\n\n", ""),
    };
    if matches!(prompt, Prompt::Chat(_)) {
        text.push_str(&how_studied(course));
    }
    text.replace("{{course}}", &course.title)
        .replace("{{subject}}", &course.subject)
        .replace("{{exam}}", &exam_line(course, clock))
        .replace("{{units}}", &unit_list)
        .replace("{{sources}}", &source_lines(sources))
        .replace("{{questions}}", questions)
        .replace("{{ask}}", ask)
        .replace("{{check_why}}", check_why)
}

/// What a chat is told about the course's study options it turned off ("" with both on); it overrides the role's
/// steps about cards or finding what they know.
fn how_studied(course: &Course) -> String {
    let s = &course.settings;
    let mut lines = Vec::new();
    if !s.flashcards {
        lines.push(
            "- Flashcards are off: the learner studies from the lessons, notes and quizzes. There are no card tools; \
             skip any step about seeding or adding cards, and never send them to card reviews.",
        );
    }
    if !s.pretest {
        lines.push(
            "- No pretest: never quiz them to find their level before teaching (no pretest, placement, Prove it or \
             Find what you know), whatever their study recipe says. Start teaching; the lesson's own questions and the \
             checkpoint check them.",
        );
    }
    if lines.is_empty() { String::new() } else { format!("\n\n## How this course is studied\n\n{}", lines.join("\n")) }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_figures_the_prompts_show_all_draw() {
        for prompt in [
            COMMON,
            BUILDER,
            TUTOR,
            GUIDE,
            QUIZ_WRITER,
            GRADER,
            PRIMING_WRITER,
            SHEET_WRITER,
            CARD_WRITER,
            NOTES_WRITER,
            QUESTION_MAKER,
            SOLVER,
            EXPLAIN_GRADER,
            VOICE_WRITER,
            QUICK,
            TUTOR_OPEN,
        ] {
            cram_core::figure::check_markdown(prompt).unwrap();
        }
        assert_eq!(cram_core::figure::blocks(COMMON).len(), 6);
    }
}
