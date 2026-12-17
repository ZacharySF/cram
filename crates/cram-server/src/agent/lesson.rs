//! Teach-first lessons: the `teach_step` and `set_outline` arguments, the learner's replies as the tool results the
//! tutor reacts to (with what to do next), and the guard that refuses a new question until something was taught
//! after the learner said they don't know, got stuck, or answered wrong.

use contract::*;
use serde::Deserialize;
use serde_json::{Value, json};

use super::tools::args;

/// The tool error a question gets when the tutor skipped teaching.
pub const TEACH_FIRST: &str = "Teach first: explain and show a worked example with teach_step before asking again.";

/// Visible reply text (non-whitespace characters) that counts as teaching something; a bare "Try again:" does not.
const TAUGHT_CHARS: usize = 40;

/// Whether the tutor owes the learner some teaching before it may ask again.
#[derive(Debug, Default)]
pub struct Guard {
    owed: bool,
    visible: usize,
}

impl Guard {
    /// The learner doesn't know, is stuck, answered wrong, or asked for another explanation.
    pub fn owe(&mut self) {
        self.owed = true;
        self.visible = 0;
    }

    /// Streamed reply text the learner can read.
    pub fn text(&mut self, delta: &str) {
        if self.owed {
            self.visible += delta.chars().filter(|c| !c.is_whitespace()).count();
            self.owed = self.visible < TAUGHT_CHARS;
        }
    }

    /// A lesson step was shown.
    pub fn taught(&mut self) {
        self.owed = false;
    }

    /// An `ask_learner` call: refused while teaching is owed.
    pub fn ask(&self) -> Result<(), &'static str> {
        if self.owed { Err(TEACH_FIRST) } else { Ok(()) }
    }
}

/// "I don't know", "I forgot", "idk", "stuck", an empty answer or a bare "?".
pub fn dont_know(text: &str) -> bool {
    let t: String = text.to_lowercase().replace(['’', '\''], "");
    let words: Vec<&str> = t.split(|c: char| !c.is_alphanumeric()).filter(|w| !w.is_empty()).collect();
    if words.is_empty() {
        return true;
    }
    let phrase = format!(" {} ", words.join(" "));
    const SIGNS: [&str; 16] = [
        " idk ",
        " dunno ",
        " dont know ",
        " do not know ",
        " didnt know ",
        " no idea ",
        " no clue ",
        " not sure how ",
        " forgot ",
        " forget ",
        " forgotten ",
        " dont remember ",
        " cant remember ",
        " stuck ",
        " confused ",
        " dont get it ",
    ];
    SIGNS.iter().any(|s| phrase.contains(s))
}

fn plain(s: &str) -> String {
    s.chars().filter(|c| !c.is_whitespace() && *c != '$').flat_map(char::to_lowercase).collect()
}

fn number(s: &str) -> Option<f64> {
    plain(s).parse::<f64>().ok().filter(|x| x.is_finite())
}

/// A validated `ask_learner` call.
#[derive(Debug, PartialEq)]
pub struct Ask {
    pub kind: WidgetKind,
    pub prompt: String,
    pub choices: Vec<String>,
    /// The right choice verbatim, or a typed question's expected answer (the grading key; never shown before the
    /// answer). '' when there is none (explain-back, or a typed question without one).
    pub answer: String,
    /// Why the right answer is right, shown once they answered.
    pub explanation: String,
    pub ask_confidence: bool,
    pub ask_thinking: bool,
}

/// The tool error for a choice question without proper choices.
pub const GIVE_CHOICES: &str = "A choice question needs `choices` (4 distinct options: the right one plus \
     distractors from common mistakes) and `correct`, the 1-based number of the right one.";

/// The tool error for a typed question in a course that asks multiple choice only.
pub const ONLY_CHOICES: &str = "This course asks multiple choice questions only: use kind `choice` (or `predict`) \
     with 4 `choices` and `correct`. Never ask for a typed answer.";

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct AskArg {
    #[serde(default)]
    kind: Option<WidgetKind>,
    prompt: String,
    #[serde(default)]
    choices: Vec<String>,
    #[serde(default)]
    correct: Option<usize>,
    #[serde(default)]
    answer: String,
    #[serde(default)]
    explanation: String,
    #[serde(default)]
    ask_confidence: bool,
    #[serde(default)]
    ask_thinking: bool,
}

/// Parses `ask_learner` arguments for a course asking `types`: choice questions need proper choices; typed and
/// explain-back questions are refused unless the course asks mixed types.
pub fn ask(v: Value, types: QuestionTypes) -> Result<Ask, String> {
    let a: AskArg = args("ask_learner", v)?;
    if a.prompt.trim().is_empty() {
        return Err("The question needs a prompt.".into());
    }
    let kind = a.kind.unwrap_or(if a.choices.is_empty() && types == QuestionTypes::Mixed {
        WidgetKind::Text
    } else {
        WidgetKind::Choice
    });
    let (choices, answer) = match kind {
        WidgetKind::Choice | WidgetKind::Predict => {
            let choices: Vec<String> = a.choices.iter().map(|c| c.trim().to_owned()).collect();
            let distinct = choices
                .iter()
                .enumerate()
                .all(|(i, c)| !c.is_empty() && !choices[..i].iter().any(|d| plain(d) == plain(c)));
            if !(3..=6).contains(&choices.len()) || !distinct {
                return Err(GIVE_CHOICES.into());
            }
            let Some(answer) = a.correct.and_then(|n| n.checked_sub(1)).and_then(|i| choices.get(i)).cloned() else {
                return Err(GIVE_CHOICES.into());
            };
            (choices, answer)
        }
        WidgetKind::Text | WidgetKind::ExplainBack if types == QuestionTypes::MultipleChoice => {
            return Err(ONLY_CHOICES.into());
        }
        WidgetKind::Text => (Vec::new(), a.answer.trim().to_owned()),
        WidgetKind::ExplainBack => (Vec::new(), String::new()),
    };
    Ok(Ask {
        kind,
        prompt: a.prompt,
        choices,
        answer,
        explanation: a.explanation.trim().to_owned(),
        ask_confidence: a.ask_confidence,
        ask_thinking: a.ask_thinking,
    })
}

/// Grades a reply against the key and, when it can be judged, reveals the right choice and the why on the widget, so
/// the learner sees right or wrong on the card at once. A stuck press is not graded (the same problem comes back),
/// nor a typed answer that is none of the choices (Typed answers): the tutor reads and judges it.
pub fn grade(w: &mut Widget, reply: &mut WidgetReply, key: &str, explanation: &str) -> Option<bool> {
    if reply.stuck.is_some() {
        return None;
    }
    // a typed answer (a comfort setting) that matched no choice: the tutor judges it in its turn
    let typed = matches!(w.kind, WidgetKind::Choice | WidgetKind::Predict)
        && !w.choices.is_empty()
        && !w.choices.iter().any(|c| plain(c) == plain(&reply.answer));
    let correct = if typed { None } else { known_correct(w.kind, key, &reply.answer) };
    reply.correct = correct;
    if correct.is_some() {
        w.answer = w.choices.iter().position(|c| plain(c) == plain(key)).and_then(|i| u16::try_from(i).ok());
        w.explanation = (!explanation.is_empty()).then(|| explanation.to_owned());
    }
    correct
}

/// Grades a reply against the answer the tutor gave `ask_learner` (never shown to the learner). `None`: no key, or
/// free text that can't be judged by matching.
pub fn known_correct(kind: WidgetKind, key: &str, reply: &str) -> Option<bool> {
    if key.trim().is_empty() || kind == WidgetKind::ExplainBack {
        return None;
    }
    if matches!(kind, WidgetKind::Choice | WidgetKind::Predict) {
        return Some(plain(key) == plain(reply));
    }
    if let (Some(k), Some(r)) = (number(key), number(reply)) {
        return Some((k - r).abs() <= 1e-9 + 0.01 * k.abs());
    }
    (plain(key) == plain(reply)).then_some(true)
}

/// A widget reply that means the tutor must teach before asking again.
pub fn needs_teaching(reply: &WidgetReply, correct: Option<bool>) -> bool {
    reply.stuck.is_some() || correct == Some(false) || dont_know(&reply.answer)
}

/// A lesson response that asks for more teaching.
pub fn wants_teaching(r: &LessonResponse) -> bool {
    match r.choice {
        Some(LessonChoice::AnotherExample | LessonChoice::Differently) => true,
        Some(LessonChoice::GotIt | LessonChoice::TryOne) => false,
        None => dont_know(&r.text),
    }
}

const TEACH_IT: &str = "They don't know it or forgot: teach it with teach_step (a short explanation and a fully \
                        worked example) before any new question. Never ask the same thing again first.";

/// What the tutor is told after "Just tell me" (`POST /api/chats/:id/tell`), for that turn only.
pub const TELL_ME: &str = "For this turn only: explain it directly and fully now with teach_step (checkIn false): the \
                           answer and every step with its reason, no question first and no hint ladder, whatever \
                           their study recipe says. Then ask exactly one check question with ask_learner.";

/// A widget reply as stored: `sure` (1–10) checked and read as its level, which the client never sets itself.
pub fn rated(mut reply: WidgetReply) -> Result<WidgetReply, &'static str> {
    reply.confidence = cram_core::priming::sure_level(reply.sure)?;
    Ok(reply)
}

/// The `ask_learner` tool result: the reply, whether it matched your answer, and what to do next.
pub fn widget_result(reply: &WidgetReply, correct: Option<bool>) -> Value {
    let next = match reply.stuck {
        Some(StuckRung::Hint) => Some(
            "They pressed I'm stuck (rung 1 of 3). Give one hint, without the answer, in reply text or a short \
             teach_step with checkIn false, then ask_learner the same problem again right away.",
        ),
        Some(StuckRung::Step) => Some(
            "Still stuck (rung 2 of 3). Work out only the next step with its reason (teach_step with checkIn false), \
             then ask_learner them to finish the same problem right away.",
        ),
        Some(StuckRung::Solution) => Some(
            "They asked for the solution (rung 3 of 3). Show the full worked solution with teach_step (checkIn \
             false), every step with its reason, then ask_learner a similar new problem.",
        ),
        None if correct == Some(false) => Some(
            "Their answer is wrong. With teach_step, show the correct working next to theirs and name the exact step \
             that went wrong and why, then give a similar new problem.",
        ),
        None if dont_know(&reply.answer) => Some(TEACH_IT),
        None => None,
    };
    let mut v = json!({ "answer": reply.answer, "confidence": reply.confidence, "thinking": reply.thinking });
    if let Some(n) = reply.sure {
        v["sure"] = json!(n);
    }
    if let Some(s) = reply.stuck {
        v["stuck"] = json!(s);
    }
    if let Some(c) = correct {
        v["correct"] = json!(c);
    }
    if let Some(n) = next {
        v["next"] = json!(n);
    }
    v
}

/// The `teach_step` tool result once the learner responded.
pub fn lesson_result(r: &LessonResponse) -> Value {
    let next = match r.choice {
        Some(LessonChoice::GotIt) => {
            "They followed it. Next: a faded example or a problem of their own with ask_learner, or the next outline \
             step if they already did one on their own."
        }
        Some(LessonChoice::AnotherExample) => {
            "Show a new worked example of the same idea with teach_step: different numbers or context, every step \
             worked with its reason."
        }
        Some(LessonChoice::Differently) => {
            "Explain the same idea again with teach_step in a different representation (a picture, concrete numbers \
             first, or an analogy). Don't reuse the wording."
        }
        Some(LessonChoice::TryOne) => {
            "Give them a problem with ask_learner: faded (first steps done) if it's their first on this idea, else \
             one on their own. Put the expected answer in `answer`."
        }
        None if dont_know(&r.text) => TEACH_IT,
        None => "They wrote this instead of pressing a control. Respond to what they wrote.",
    };
    json!({ "choice": r.choice, "text": r.text, "next": next })
}

// ───────────────────────────── arguments ─────────────────────────────

#[derive(Deserialize)]
struct WorkedArg {
    step: String,
    #[serde(default)]
    why: String,
}

fn yes() -> bool {
    true
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct TeachArg {
    title: String,
    explanation: String,
    #[serde(default)]
    picture: String,
    #[serde(default)]
    worked_example: Vec<WorkedArg>,
    #[serde(default)]
    objective: String,
    /// 1-based.
    #[serde(default)]
    outline_step: Option<u16>,
    #[serde(default = "yes")]
    check_in: bool,
}

/// A `teach_step` call as the lesson step to show (`awaits` = it waits for the learner's response).
pub fn step(id: Id, v: Value) -> Result<LessonStep, String> {
    let a: TeachArg = args("teach_step", v)?;
    if a.title.trim().is_empty() || a.explanation.trim().is_empty() {
        return Err("A lesson step needs a title and an explanation.".to_owned());
    }
    if a.outline_step == Some(0) {
        return Err("outlineStep counts from 1 (the first step of the outline).".to_owned());
    }
    if a.worked_example.iter().any(|w| w.step.trim().is_empty()) {
        return Err("Every worked example step needs its working in `step`.".to_owned());
    }
    Ok(LessonStep {
        id,
        title: a.title.trim().to_owned(),
        explanation: a.explanation.trim().to_owned(),
        picture: a.picture.trim().to_owned(),
        worked_example: a
            .worked_example
            .into_iter()
            .map(|w| WorkedStep { step: w.step.trim().to_owned(), why: w.why.trim().to_owned() })
            .collect(),
        objective: a.objective.trim().to_owned(),
        outline_step: a.outline_step.map(|n| n - 1),
        awaits: a.check_in,
        response: None,
    })
}

#[derive(Deserialize)]
struct OutlineStepArg {
    title: String,
    #[serde(default)]
    objective: String,
    #[serde(default)]
    minutes: Option<u16>,
}

#[derive(Deserialize)]
struct OutlineArg {
    steps: Vec<OutlineStepArg>,
    /// 1-based; `steps.len() + 1` once every step is done.
    #[serde(default)]
    current: Option<u16>,
}

const MAX_OUTLINE: usize = 12;
const DEFAULT_MINUTES: u16 = 5;

/// A `set_outline` call as the lesson plan.
pub fn outline(v: Value) -> Result<LessonOutline, String> {
    let a: OutlineArg = args("set_outline", v)?;
    if a.steps.is_empty() || a.steps.len() > MAX_OUTLINE {
        return Err(format!("An outline has 1 to {MAX_OUTLINE} steps."));
    }
    if a.steps.iter().any(|s| s.title.trim().is_empty()) {
        return Err("Every outline step needs a title.".to_owned());
    }
    let len = u16::try_from(a.steps.len()).unwrap_or(u16::MAX);
    let current = a.current.unwrap_or(1);
    if current == 0 || current > len + 1 {
        return Err(format!("current is the step being taught, 1 to {len} ({} once all are done).", len + 1));
    }
    Ok(LessonOutline {
        steps: a
            .steps
            .into_iter()
            .map(|s| OutlineStep {
                title: s.title.trim().to_owned(),
                objective: s.objective.trim().to_owned(),
                minutes: s.minutes.filter(|m| *m > 0).unwrap_or(DEFAULT_MINUTES),
            })
            .collect(),
        current: current - 1,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn reply(answer: &str, stuck: Option<StuckRung>) -> WidgetReply {
        WidgetReply {
            answer: answer.into(),
            confidence: None,
            sure: None,
            thinking: String::new(),
            stuck,
            correct: None,
        }
    }

    #[test]
    fn a_1_to_10_rating_reads_as_its_level_and_reaches_the_tutor() {
        let r = rated(WidgetReply { sure: Some(8), confidence: Some(Confidence::Guess), ..reply("3", None) }).unwrap();
        assert_eq!(r.confidence, Some(Confidence::Sure), "8 / 10 is sure, whatever the client sent");
        let v = widget_result(&r, None);
        assert_eq!((v["sure"].as_u64(), v["confidence"].as_str()), (Some(8), Some("sure")));
        let unsure = rated(WidgetReply { sure: Some(7), ..reply("3", None) }).unwrap();
        assert_eq!(unsure.confidence, Some(Confidence::Unsure), "7 / 10 is unsure");
        assert_eq!(rated(reply("3", None)).unwrap().confidence, None, "not rated: no level");
        assert!(rated(WidgetReply { sure: Some(11), ..reply("3", None) }).is_err());
        assert!(rated(WidgetReply { sure: Some(0), ..reply("3", None) }).is_err());
    }

    fn widget() -> Widget {
        let a = ask(
            json!({ "prompt": "lim?", "choices": ["0", "1/6", "1/3", "DNE"], "correct": 2, "explanation": "Rationalize." }),
            QuestionTypes::MultipleChoice,
        )
            .unwrap();
        Widget {
            id: "w".into(),
            kind: a.kind,
            prompt: a.prompt,
            choices: a.choices,
            ask_confidence: true,
            ask_thinking: true,
            reply: None,
            flagged: false,
            answer: None,
            explanation: None,
        }
    }

    #[test]
    fn a_pick_is_graded_at_once_and_reveals_the_right_choice() {
        let (mut w, mut r) = (widget(), reply("1/3", None));
        assert_eq!(grade(&mut w, &mut r, "1/6", "Rationalize."), Some(false));
        assert_eq!((r.correct, w.answer, w.explanation.as_deref()), (Some(false), Some(1), Some("Rationalize.")));
        let (mut w, mut r) = (widget(), reply("1/6", None));
        assert_eq!(grade(&mut w, &mut r, "1/6", ""), Some(true));
        assert_eq!((r.correct, w.answer, w.explanation), (Some(true), Some(1), None));
        let (mut w, mut r) = (widget(), reply("", Some(StuckRung::Hint)));
        assert_eq!(grade(&mut w, &mut r, "1/6", "x"), None, "stuck: the same problem comes back unrevealed");
        assert_eq!((r.correct, w.answer), (None, None));
    }

    #[test]
    fn a_typed_answer_that_is_no_choice_is_left_to_the_tutor() {
        // Typed answers (a comfort setting): the client sends the choice it matched, else what was typed
        let (mut w, mut r) = (widget(), reply("1/6", None));
        assert_eq!(grade(&mut w, &mut r, "1/6", ""), Some(true), "matched to a choice: graded at once");
        let (mut w, mut r) = (widget(), reply("one sixth", None));
        assert_eq!(grade(&mut w, &mut r, "1/6", "Rationalize."), None, "not a choice: the tutor judges it");
        assert_eq!(
            (r.correct, w.answer, w.explanation),
            (None, None, None),
            "nothing revealed before the tutor reads it"
        );
    }

    #[test]
    fn hears_dont_know_and_nothing_else() {
        for t in
            ["", "  ", "?", "idk", "I don't know", "I DON’T KNOW", "i forgot how to do this", "no idea tbh", "stuck"]
        {
            assert!(dont_know(t), "{t:?}");
        }
        for t in ["3", "$\\frac{6}{5}$", "the projection is 6/5 b", "I know this one: 12", "forgetting curve"] {
            assert!(!dont_know(t), "{t:?}");
        }
    }

    #[test]
    fn a_multiple_choice_course_asks_only_choice_questions() {
        let mc = QuestionTypes::MultipleChoice;
        let ok = ask(
            json!({ "prompt": "lim?", "choices": ["1/6", "0", "1/3", "DNE"], "correct": 1, "askConfidence": true }),
            mc,
        )
        .unwrap();
        assert_eq!(ok.kind, WidgetKind::Choice);
        assert_eq!(ok.answer, "1/6");
        assert_eq!(ok.explanation, "");
        assert!(ok.ask_confidence);
        let p = ask(json!({ "kind": "predict", "prompt": "p", "choices": ["a", "b", "c"], "correct": 3 }), mc).unwrap();
        assert_eq!((p.kind, p.answer.as_str()), (WidgetKind::Predict, "c"));
        for typed in [
            json!({ "kind": "text", "prompt": "Evaluate it. Give the exact value.", "answer": "1/6" }),
            json!({ "kind": "explainBack", "prompt": "Explain", "choices": ["a", "b", "c"], "correct": 1 }),
        ] {
            assert_eq!(ask(typed.clone(), mc), Err(ONLY_CHOICES.into()), "{typed}");
        }
        for bad in [
            json!({ "prompt": "q" }),
            json!({ "prompt": "q", "choices": ["a", "b"], "correct": 1 }),
            json!({ "prompt": "q", "choices": ["a", "b", "c", "d"] }),
            json!({ "prompt": "q", "choices": ["a", "b", "c", "d"], "correct": 0 }),
            json!({ "prompt": "q", "choices": ["a", "b", "c", "d"], "correct": 5 }),
            json!({ "prompt": "q", "choices": ["a", "b", "A", "d"], "correct": 1 }),
            json!({ "prompt": "q", "choices": ["a", "", "c", "d"], "correct": 1 }),
        ] {
            assert_eq!(ask(bad.clone(), mc), Err(GIVE_CHOICES.into()), "{bad}");
        }
        assert!(ask(json!({ "prompt": " ", "choices": ["a", "b", "c"], "correct": 1 }), mc).is_err());
    }

    #[test]
    fn a_mixed_course_also_asks_typed_and_explain_back_questions() {
        let mixed = QuestionTypes::Mixed;
        let typed = ask(json!({ "kind": "text", "prompt": "Evaluate it.", "answer": " 1/6 " }), mixed).unwrap();
        assert_eq!((typed.kind, typed.answer.as_str(), typed.choices.len()), (WidgetKind::Text, "1/6", 0));
        let bare = ask(json!({ "prompt": "Evaluate it." }), mixed).unwrap();
        assert_eq!(bare.kind, WidgetKind::Text, "no choices: a typed question");
        let explain = ask(json!({ "kind": "explainBack", "prompt": "Why?" }), mixed).unwrap();
        assert_eq!((explain.kind, explain.answer.as_str()), (WidgetKind::ExplainBack, ""));
        let choice = ask(json!({ "prompt": "q", "choices": ["a", "b", "c", "d"] }), mixed);
        assert_eq!(choice, Err(GIVE_CHOICES.into()), "choices still need `correct`");
    }

    #[test]
    fn grades_only_what_matching_can_judge() {
        assert_eq!(known_correct(WidgetKind::Choice, "$xe^{xy}$", "$x e^{xy}$"), Some(true));
        assert_eq!(known_correct(WidgetKind::Choice, "$xe^{xy}$", "$ye^{xy}$"), Some(false));
        assert_eq!(known_correct(WidgetKind::Text, "1.2", "1.2001"), Some(true));
        assert_eq!(known_correct(WidgetKind::Text, "1.2", "2"), Some(false));
        assert_eq!(known_correct(WidgetKind::Text, "<6/5, 12/5>", "(6/5, 12/5)"), None, "free text: the tutor judges");
        assert_eq!(known_correct(WidgetKind::Text, "", "2"), None);
        assert_eq!(known_correct(WidgetKind::ExplainBack, "x", "x"), None);
    }

    #[test]
    fn the_guard_refuses_a_question_until_something_is_taught() {
        let mut g = Guard::default();
        assert!(g.ask().is_ok(), "nothing owed at the start");
        g.owe();
        assert_eq!(g.ask(), Err(TEACH_FIRST));
        g.text("Try again: ");
        assert!(g.ask().is_err(), "a nudge is not teaching");
        g.text("The projection of a onto b is (a·b / |b|²) b: the shadow of a along b.");
        assert!(g.ask().is_ok(), "visible teaching text clears it");
        g.owe();
        g.taught();
        assert!(g.ask().is_ok(), "a lesson step clears it");
    }

    #[test]
    fn which_replies_owe_teaching() {
        assert!(needs_teaching(&reply("", None), None));
        assert!(needs_teaching(&reply("I forgot", None), None));
        assert!(needs_teaching(&reply("2", Some(StuckRung::Hint)), None));
        assert!(needs_teaching(&reply("2", None), Some(false)));
        assert!(!needs_teaching(&reply("2", None), Some(true)));
        assert!(!needs_teaching(&reply("2", None), None));
        let lesson = |choice, text: &str| LessonResponse { choice, text: text.into() };
        assert!(wants_teaching(&lesson(Some(LessonChoice::AnotherExample), "")));
        assert!(wants_teaching(&lesson(Some(LessonChoice::Differently), "")));
        assert!(!wants_teaching(&lesson(Some(LessonChoice::TryOne), "")));
        assert!(wants_teaching(&lesson(None, "still don't get it, I forgot the formula")));
    }

    #[test]
    fn results_tell_the_tutor_what_to_do_next() {
        let v = widget_result(&reply("", Some(StuckRung::Step)), None);
        assert_eq!(v["stuck"], "step");
        assert!(v["next"].as_str().unwrap().contains("rung 2 of 3"));
        let v = widget_result(&reply("2", None), Some(false));
        assert_eq!(v["correct"], false);
        assert!(v["next"].as_str().unwrap().contains("wrong"));
        let v = widget_result(&reply("6/5", None), Some(true));
        assert!(v.get("next").is_none() && v.get("stuck").is_none());
        let v = lesson_result(&LessonResponse { choice: Some(LessonChoice::AnotherExample), text: String::new() });
        assert_eq!(v["choice"], "anotherExample");
        assert!(v["next"].as_str().unwrap().contains("new worked example"));
    }

    #[test]
    fn teach_step_and_outline_arguments() {
        let s = step(
            "l1".into(),
            json!({ "title": " Projection ", "explanation": "Shadow of a on b.", "workedExample": [{ "step": "a·b = 6", "why": "dot" }], "outlineStep": 2 }),
        )
        .expect("step");
        assert_eq!((s.title.as_str(), s.outline_step, s.awaits), ("Projection", Some(1), true));
        assert_eq!(s.worked_example[0].why, "dot");
        let quick = step("l2".into(), json!({ "title": "T", "explanation": "E", "checkIn": false })).expect("step");
        assert!(!quick.awaits);
        assert!(step("l3".into(), json!({ "title": "T", "explanation": " " })).is_err());
        assert!(step("l4".into(), json!({ "title": "T", "explanation": "E", "outlineStep": 0 })).is_err());

        let o = outline(json!({ "steps": [{ "title": "Dot product", "objective": "compute it", "minutes": 6 }, { "title": "Projection" }] }))
            .expect("outline");
        assert_eq!((o.current, o.steps[0].minutes, o.steps[1].minutes), (0, 6, DEFAULT_MINUTES));
        assert_eq!(outline(json!({ "steps": [{ "title": "A" }], "current": 2 })).expect("done").current, 1);
        assert!(outline(json!({ "steps": [] })).is_err());
        assert!(outline(json!({ "steps": [{ "title": "A" }], "current": 3 })).is_err());
    }

    // ── storage ──

    use std::sync::Arc;

    use rusqlite::Connection;
    use tokio::sync::broadcast;
    use tokio_util::sync::CancellationToken;

    use crate::agent::Agents;
    use crate::app::{App, new_id};
    use crate::db::{self, ChatRow, Db};
    use crate::share::Imports;
    use crate::share_client::ShareClient;

    fn sample_step(id: &str) -> LessonStep {
        step(
            id.into(),
            json!({ "title": "Projection", "explanation": "The shadow of $a$ on $b$.", "workedExample": [{ "step": "$a\\cdot b = 6$", "why": "dot product" }], "objective": "Project a vector", "outlineStep": 1 }),
        )
        .expect("step")
    }

    fn chat_message(chat_id: &str, at: i64) -> ChatMessage {
        ChatMessage {
            id: new_id(),
            chat_id: chat_id.into(),
            author: Author::Agent,
            text: String::new(),
            tool: None,
            widget: None,
            at,
            entry_id: String::new(),
            lesson: None,
            outline: None,
            images: vec![],
        }
    }

    #[tokio::test]
    async fn pre_lesson_messages_migrate_and_lessons_round_trip() {
        let dir = std::env::temp_dir().join(format!("cram-lesson-migrate-{}", new_id()));
        std::fs::create_dir_all(&dir).expect("dir");
        let path = dir.join("cram.db");
        {
            let c = Connection::open(&path).expect("open");
            for sql in [
                include_str!("../../migrations/001_init.sql"),
                include_str!("../../migrations/002_sharing.sql"),
                include_str!("../../migrations/003_priming.sql"),
                include_str!("../../migrations/004_priming_hash.sql"),
            ] {
                c.execute_batch(sql).expect("old migration");
            }
            c.pragma_update(None, "user_version", 4).expect("version");
            c.execute(
                "INSERT INTO courses (id, title, subject, exam_at, exam_label, settings, created_at) \
                 VALUES ('c1', 'Old', 'MATH 151', NULL, 'Final exam', ?1, 1)",
                [db::to_json(&crate::ops::default_settings())],
            )
            .expect("course");
            c.execute(
                "INSERT INTO chats (id, course_id, title, role, unit_ids, status, created_at, updated_at) \
                 VALUES ('ch1', 'c1', 'Learning', 'tutor', '[]', 'idle', 1, 1)",
                [],
            )
            .expect("chat");
            c.execute(
                "INSERT INTO chat_messages (id, chat_id, author, text, at) VALUES ('m1', 'ch1', 'agent', 'Before lessons.', 2)",
                [],
            )
            .expect("old message");
        }
        let db = Db::open(&path).expect("migrate");
        let lesson = sample_step("l1");
        let plan =
            outline(json!({ "steps": [{ "title": "Dot product", "objective": "compute it" }] })).expect("outline");
        let (version, old, stored, by_id, plan_message) = db
            .call({
                let lesson = lesson.clone();
                let plan = plan.clone();
                move |c| {
                    let v: i64 = c.pragma_query_value(None, "user_version", |r| r.get(0))?;
                    let old = db::messages(c, "ch1")?;
                    let mut m = chat_message("ch1", 3);
                    m.outline = Some(plan);
                    db::insert_message(c, &m)?;
                    let mut m = chat_message("ch1", 4);
                    m.lesson = Some(Box::new(lesson));
                    db::insert_message(c, &m)?;
                    let mut by_id = db::message_by_lesson(c, "l1")?;
                    by_id.lesson.as_mut().expect("lesson").response =
                        Some(LessonResponse { choice: Some(LessonChoice::TryOne), text: String::new() });
                    db::update_message(c, &by_id)?;
                    Ok((
                        v,
                        old,
                        db::messages(c, "ch1")?,
                        db::message_by_lesson(c, "l1")?,
                        db::outline_message(c, "ch1")?,
                    ))
                }
            })
            .await
            .expect("read");
        assert_eq!(version, crate::db::MIGRATIONS.len() as i64);
        assert_eq!(
            (old.len(), old[0].text.as_str(), &old[0].lesson, &old[0].outline),
            (1, "Before lessons.", &None, &None)
        );
        assert_eq!(stored.len(), 3);
        assert_eq!(stored[2].lesson.as_ref().map(|l| l.title.as_str()), Some("Projection"));
        assert_eq!(by_id.lesson.expect("lesson").response.expect("response").choice, Some(LessonChoice::TryOne));
        assert_eq!(plan_message.expect("outline").outline, Some(plan));
        std::fs::remove_dir_all(&dir).ok();
    }

    #[tokio::test]
    async fn a_lesson_response_is_kept_once() {
        let data = std::env::temp_dir().join(format!("cram-lesson-reply-{}", new_id()));
        std::fs::create_dir_all(data.join("courses")).expect("data dir");
        let (events, _) = broadcast::channel(64);
        let app = Arc::new(App {
            db: Db::open(&data.join("cram.db")).expect("db"),
            events,
            data: data.clone(),
            agents: Agents::new(None),
            shutdown: CancellationToken::new(),
            share: ShareClient::new("http://127.0.0.1:9"),
            imports: Imports::default(),
            fitting: Default::default(),
            together: Default::default(),
            auth: Default::default(),
        });
        let course = app
            .create_course(NewCourse {
                title: "Calculus".into(),
                subject: "MATH 251".into(),
                exam_at: None,
                exam_label: String::new(),
                settings: None,
                visibility: None,
            })
            .await
            .expect("course");
        let chat = Chat {
            id: new_id(),
            course_id: course.id.clone(),
            title: "Learning".into(),
            role: ChatRole::Tutor,
            unit_ids: vec![],
            parent_id: None,
            excerpt: String::new(),
            branch_message_id: None,
            effort: contract::Effort::Normal,
            style: None,
            strictness: None,
            status: ChatStatus::Idle,
            error: String::new(),
            created_at: 1,
            updated_at: 1,
        };
        let mut m = chat_message(&chat.id, 2);
        m.lesson = Some(Box::new(sample_step("l9")));
        app.db
            .call(move |c| {
                db::insert_chat(c, &ChatRow { chat, session_file: String::new(), origin_key: None })?;
                db::insert_message(c, &m)
            })
            .await
            .expect("seed");

        let empty = LessonResponse { choice: None, text: " ".into() };
        assert!(crate::agent::chat::lesson_reply(&app, "l9".into(), empty).await.is_err(), "nothing to send");
        let another = LessonResponse { choice: Some(LessonChoice::AnotherExample), text: String::new() };
        crate::agent::chat::lesson_reply(&app, "l9".into(), another.clone()).await.expect("reply");
        let stored = app.db.call(|c| db::message_by_lesson(c, "l9")).await.expect("stored");
        assert_eq!(stored.lesson.expect("lesson").response, Some(another.clone()));
        let again = crate::agent::chat::lesson_reply(&app, "l9".into(), another).await.unwrap_err();
        assert_eq!(again.message, "You already answered this step.");
        assert!(
            crate::agent::chat::lesson_reply(
                &app,
                "nope".into(),
                LessonResponse { choice: Some(LessonChoice::GotIt), text: String::new() }
            )
            .await
            .is_err()
        );
        std::fs::remove_dir_all(&data).ok();
    }

    #[tokio::test]
    async fn a_chat_question_is_graded_from_its_kept_key_after_a_restart() {
        let data = std::env::temp_dir().join(format!("cram-widget-key-{}", new_id()));
        std::fs::create_dir_all(data.join("courses")).expect("data dir");
        let (events, _) = broadcast::channel(64);
        let app = Arc::new(App {
            db: Db::open(&data.join("cram.db")).expect("db"),
            events,
            data: data.clone(),
            agents: Agents::new(None),
            shutdown: CancellationToken::new(),
            share: ShareClient::new("http://127.0.0.1:9"),
            imports: Imports::default(),
            fitting: Default::default(),
            together: Default::default(),
            auth: Default::default(),
        });
        let course = app
            .create_course(NewCourse {
                title: "Calculus".into(),
                subject: "MATH 251".into(),
                exam_at: None,
                exam_label: String::new(),
                settings: None,
                visibility: None,
            })
            .await
            .expect("course");
        let chat = Chat {
            id: new_id(),
            course_id: course.id.clone(),
            title: "Learning".into(),
            role: ChatRole::Tutor,
            unit_ids: vec![],
            parent_id: None,
            excerpt: String::new(),
            branch_message_id: None,
            effort: contract::Effort::Normal,
            style: None,
            strictness: None,
            status: ChatStatus::Idle,
            error: String::new(),
            created_at: 1,
            updated_at: 1,
        };
        let a = ask(
            json!({ "prompt": "d/dy of e^{xy}?", "choices": ["$ye^{xy}$", "$xe^{xy}$", "$e^{xy}$"], "correct": 2, "explanation": "Hold x fixed." }),
            QuestionTypes::MultipleChoice,
        )
        .unwrap();
        let mut m = chat_message(&chat.id, 2);
        m.widget = Some(Widget {
            id: "w1".into(),
            kind: a.kind,
            prompt: a.prompt,
            choices: a.choices,
            ask_confidence: true,
            ask_thinking: false,
            reply: None,
            flagged: false,
            answer: None,
            explanation: None,
        });
        let (key, why) = (a.answer, a.explanation);
        app.db
            .call(move |c| {
                db::insert_chat(c, &ChatRow { chat, session_file: String::new(), origin_key: None })?;
                db::insert_message(c, &m)?;
                db::set_widget_key(c, "w1", &key, &why)
            })
            .await
            .expect("seed");
        // No live process holds the question (CRAM restarted): the kept key still grades it on the card.
        let pick = WidgetReply { sure: Some(9), ..reply("$ye^{xy}$", None) };
        crate::agent::chat::widget_reply(&app, "w1".into(), pick.clone()).await.expect("reply");
        let stored = app.db.call(|c| db::message_by_widget(c, "w1")).await.expect("stored").widget.expect("widget");
        let r = stored.reply.expect("reply");
        assert_eq!((r.correct, r.confidence, r.sure), (Some(false), Some(Confidence::Sure), Some(9)));
        assert_eq!((stored.answer, stored.explanation.as_deref()), (Some(1), Some("Hold x fixed.")));
        let again = crate::agent::chat::widget_reply(&app, "w1".into(), pick).await.unwrap_err();
        assert_eq!(again.message, "That question was already answered.");
        std::fs::remove_dir_all(&data).ok();
    }
}
