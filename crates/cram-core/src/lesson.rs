//! Lesson steps and outlines as plain markdown: for transcripts an agent reads and for shared chats, where the
//! structured payload does not travel.

use contract::{LessonChoice, LessonOutline, LessonStep};

/// The learner-facing words of a lesson control.
pub fn choice_label(c: LessonChoice) -> &'static str {
    match c {
        LessonChoice::GotIt => "Got it",
        LessonChoice::AnotherExample => "Show me another example",
        LessonChoice::Differently => "Explain it differently",
        LessonChoice::TryOne => "Let me try one",
    }
}

/// A lesson step as markdown: title, explanation, picture, the worked example, and the learner's response.
pub fn step_markdown(s: &LessonStep) -> String {
    let mut out = format!("### {}\n\n{}\n", s.title.trim(), s.explanation.trim());
    if !s.picture.trim().is_empty() {
        out.push_str(&format!("\n{}\n", s.picture.trim()));
    }
    if !s.worked_example.is_empty() {
        out.push_str("\nWorked example:\n\n");
        for (i, w) in s.worked_example.iter().enumerate() {
            out.push_str(&format!("{}. {}", i + 1, w.step.trim()));
            if !w.why.trim().is_empty() {
                out.push_str(&format!(" *({})*", w.why.trim()));
            }
            out.push('\n');
        }
    }
    if !s.objective.trim().is_empty() {
        out.push_str(&format!("\nGoal: {}\n", s.objective.trim()));
    }
    if let Some(r) = &s.response {
        let said = match (r.choice, r.text.trim()) {
            (Some(c), _) => choice_label(c).to_owned(),
            (None, t) => t.to_owned(),
        };
        out.push_str(&format!("\nThe learner: {said}\n"));
    }
    out
}

/// The lesson plan as a markdown checklist.
pub fn outline_markdown(o: &LessonOutline) -> String {
    let mut out = String::from("Lesson plan:\n\n");
    for (i, s) in o.steps.iter().enumerate() {
        let mark = if i < usize::from(o.current) { "x" } else { " " };
        out.push_str(&format!("- [{mark}] {} ({} min): {}\n", s.title.trim(), s.minutes, s.objective.trim()));
    }
    out
}

#[cfg(test)]
mod tests {
    use contract::{LessonResponse, OutlineStep, WorkedStep};

    use super::*;

    #[test]
    fn a_step_reads_as_markdown_with_its_response() {
        let s = LessonStep {
            id: "l1".into(),
            title: "Projection".into(),
            explanation: "Drop a shadow of $a$ onto $b$.".into(),
            picture: String::new(),
            worked_example: vec![
                WorkedStep { step: "$a\\cdot b = 6$".into(), why: "multiply and add".into() },
                WorkedStep { step: "$|b|^2 = 4$".into(), why: String::new() },
            ],
            objective: "Project one vector onto another".into(),
            outline_step: Some(0),
            awaits: true,
            response: Some(LessonResponse { choice: Some(LessonChoice::TryOne), text: String::new() }),
        };
        let md = step_markdown(&s);
        assert!(md.starts_with("### Projection\n\nDrop a shadow"));
        assert!(md.contains("1. $a\\cdot b = 6$ *(multiply and add)*\n2. $|b|^2 = 4$\n"));
        assert!(md.contains("Goal: Project one vector onto another"));
        assert!(md.ends_with("The learner: Let me try one\n"));
    }

    #[test]
    fn an_outline_checks_off_finished_steps() {
        let step = |t: &str| OutlineStep { title: t.into(), objective: format!("{t} goal"), minutes: 5 };
        let o = LessonOutline { steps: vec![step("One"), step("Two")], current: 1 };
        assert_eq!(outline_markdown(&o), "Lesson plan:\n\n- [x] One (5 min): One goal\n- [ ] Two (5 min): Two goal\n");
    }
}
