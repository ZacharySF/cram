//! System prompts: `common.md` + the role's file, rendered by plain placeholder replacement.

use chrono::{Local, TimeZone};
use contract::{ChatRole, Course, Source, SourceKind, Unit};
use cram_core::Clock;

use crate::db::enc;

const COMMON: &str = include_str!("../../prompts/common.md");
const BUILDER: &str = include_str!("../../prompts/builder.md");
const TUTOR: &str = include_str!("../../prompts/tutor.md");
const GUIDE: &str = include_str!("../../prompts/guide.md");
const QUIZ_WRITER: &str = include_str!("../../prompts/quiz_writer.md");
const GRADER: &str = include_str!("../../prompts/grader.md");
const PRIMING_WRITER: &str = include_str!("../../prompts/priming_writer.md");
const SHEET_WRITER: &str = include_str!("../../prompts/sheet_writer.md");
/// Added to a quick cram's Tutor prompt.
const QUICK: &str = include_str!("../../prompts/quick.md");

#[derive(Clone, Copy)]
pub enum Prompt {
    Chat(ChatRole),
    QuizWriter,
    Grader,
    PrimingWriter,
    SheetWriter,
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
            let note = if s.kind == SourceKind::Link { " (a web page or video: `read` the address)" } else { "" };
            format!("- {} · {} · {} · {path}{note}", s.id, enc(&s.kind), s.name)
        })
        .collect::<Vec<_>>()
        .join("\n")
}

pub fn render(prompt: Prompt, course: &Course, units: &[&Unit], sources: &[Source], clock: Clock) -> String {
    let unit_list = if units.is_empty() {
        "none".to_owned()
    } else {
        units.iter().map(|u| u.title.as_str()).collect::<Vec<_>>().join(", ")
    };
    let text = if course.quick && matches!(prompt, Prompt::Chat(ChatRole::Tutor)) {
        format!("{COMMON}\n\n{}\n\n{QUICK}", prompt.body())
    } else {
        format!("{COMMON}\n\n{}", prompt.body())
    };
    text.replace("{{course}}", &course.title)
        .replace("{{subject}}", &course.subject)
        .replace("{{exam}}", &exam_line(course, clock))
        .replace("{{units}}", &unit_list)
        .replace("{{sources}}", &source_lines(sources))
}
