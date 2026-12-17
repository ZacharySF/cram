//! The question maker: one new question, checked before anyone sees it. It is made from one the learner had (a twin
//! of a miss, or "New one like this": the same step, harder, combined with a linked unit, or exam style), or fresh on
//! the unit (a spare, or the tutor's first). A writer drafts it at the step asked for; the unit's seen list turns away
//! a repeat (the writer gets one chance to fix that in the same turn); a second agent solves it without the key, and
//! when the answers disagree it is thrown out and written once more. Nothing that failed both times is kept.

use std::collections::HashSet;
use std::time::Duration;

use contract::*;
use cram_core::bank::ExamModel;
use cram_core::levels::{self as rule, seen_key};
use cram_core::quiz;
use serde::Deserialize;
use serde_json::{Value, json};

use crate::agent::prompts::Prompt;
use crate::agent::tools::args;
use crate::agent::workers::{Patience, QuestionArg, Worker, parse_grade, validate_question};
use crate::app::AppRef;
use crate::db::enc;

/// A made question gets this many tries: the first, and one more after a disagreement.
pub const ATTEMPTS: usize = 2;
/// How many of the unit's seen questions the writer is shown (the newest); all of them are checked.
const SHOWN_SEEN: usize = 30;
const WRITE_LIMIT: Duration = Duration::from_secs(10 * 60);
const SOLVE_LIMIT: Duration = Duration::from_secs(5 * 60);
const JUDGE_LIMIT: Duration = Duration::from_secs(90);

/// The maker's host tools, besides those in `agent::tools`.
pub fn tool_spec(name: &str) -> Option<(&'static str, Value)> {
    Some(match name {
        "submit_question" => (
            "Deliver the one new question, whole.",
            json!({
                "type": "object",
                "properties": {
                    "unitId": { "type": "string" },
                    "kind": { "type": "string", "enum": ["mcq", "multiSelect", "trueFalse", "short", "numeric", "cloze", "explain", "problem"] },
                    "prompt": { "type": "string", "description": "Markdown + KaTeX; a ```figure block when it is about a graph or a picture." },
                    "choices": { "type": "array", "items": { "type": "string" } },
                    "answer": { "type": "string" },
                    "tolerance": { "type": "number" },
                    "explanation": { "type": "string" },
                    "objective": { "type": "string" },
                    "difficulty": { "type": "integer", "minimum": 1, "maximum": 3 }
                },
                "required": ["unitId", "kind", "prompt", "answer", "explanation", "objective"]
            }),
        ),
        "submit_solution" => (
            "Deliver your answer to the question.",
            json!({
                "type": "object",
                "properties": {
                    "answer": { "type": "string", "description": "Your final answer; \"\" when it can't be answered as asked." },
                    "why": { "type": "string", "description": "One line: how you got it, or what is wrong with the question." }
                },
                "required": ["answer"]
            }),
        ),
        _ => return None,
    })
}

/// What to make.
#[derive(Debug, Clone)]
pub struct Brief {
    /// The question it is made from; `None` for a fresh one on the unit (a spare, or the tutor's first question).
    pub base: Option<Question>,
    /// 1–5: the step the new question asks for.
    pub level: u8,
    /// One step above the base ("Harder").
    pub harder: bool,
    pub unit: Unit,
    /// Titles of the units this one builds on, for a Combine it question.
    pub builds_on: Vec<String>,
    /// A combo: the unit (joined to this one on the map) the question needs as well.
    pub partner: Option<Unit>,
    /// Exam style: what to model it on, as told to the writer ([`exam_lines`]).
    pub exam: Option<String>,
    /// The unit's seen list (`rule::seen_key`s), newest last.
    pub seen: Vec<String>,
    /// The kinds it may be: the base's own, or what a chat card can show.
    pub kinds: Vec<QuestionKind>,
}

/// Who does the work: agents, or a script in tests.
pub(crate) trait Hands {
    /// Asks the writer for a question; `accept` checks the `submit_question` arguments, and its error goes back to the
    /// writer once in the same turn.
    async fn write(
        &mut self,
        message: &str,
        accept: impl FnMut(Value) -> Result<Question, String>,
    ) -> Result<Question, String>;
    /// The answer a second agent gives to `message`, which holds the question without its key; "" when it says the
    /// question can't be answered as asked.
    async fn solve(&mut self, message: &str) -> Result<String, String>;
    /// Whether a written-out `answer` says the same as `question`'s key (for kinds CRAM can't compare by itself).
    async fn agrees(&mut self, question: &Question, answer: &str) -> Result<bool, String>;
    /// One line for whoever is watching.
    fn note(&mut self, _text: &str) {}
}

/// Makes one checked question for `brief`, or says why none could be made.
pub(crate) async fn make(hands: &mut impl Hands, brief: &Brief) -> Result<Question, String> {
    let mut seen = brief.seen.clone();
    if let Some(b) = &brief.base {
        seen.push(seen_key(&b.prompt));
    }
    let mut why = String::from("nothing was written");
    for attempt in 0..ATTEMPTS {
        hands.note(if attempt == 0 { "Writing a new one" } else { "Writing another one" });
        let message = write_message(brief, &seen);
        let q = match hands.write(&message, |v| accept(v, brief, &seen)).await {
            Ok(q) => q,
            Err(e) => {
                hands.note(&format!("The writer couldn't: {e}"));
                why = e;
                continue;
            }
        };
        hands.note("A second AI is solving it without the answer");
        let answer = match hands.solve(&solve_message(&q)).await {
            Ok(a) => a,
            Err(e) => {
                hands.note(&format!("The solver couldn't: {e}"));
                why = e;
                continue;
            }
        };
        let agree = if answer.trim().is_empty() {
            false
        } else {
            match quiz::auto_grade(&q, &answer) {
                Some(score) => rule::right(score),
                None => hands.agrees(&q, &answer).await?,
            }
        };
        if agree {
            hands.note("Checked: both got the same answer");
            return Ok(q);
        }
        why = if answer.trim().is_empty() {
            "the solver found it can't be answered as asked".to_owned()
        } else {
            format!(
                "the solver got “{}”, the key says “{}”",
                quiz::shown(&q, answer.trim()),
                quiz::shown(&q, &q.answer)
            )
        };
        hands.note(&format!("Thrown out: {why}"));
        seen.push(seen_key(&q.prompt));
    }
    Err(why)
}

/// The writer's `submit_question` call as a question: valid for the kinds and the unit, and not a repeat.
fn accept(v: Value, brief: &Brief, seen: &[String]) -> Result<Question, String> {
    let arg: QuestionArg = args("submit_question", v)?;
    let kinds: HashSet<QuestionKind> = brief.kinds.iter().copied().collect();
    let units: HashSet<String> = [brief.unit.id.clone()].into();
    let mut q = validate_question(1, arg, &kinds, &units)?;
    if rule::repeats(&q.prompt, seen) {
        return Err("That repeats a question the learner has already seen (or the one it is made from). Change \
                    what they must work out: new numbers, a new function or a new setting."
            .to_owned());
    }
    if q.objective.trim().is_empty()
        && let Some(o) = brief.base.as_ref().map(|b| &b.objective).or(brief.unit.objectives.first())
    {
        q.objective.clone_from(o);
    }
    Ok(q)
}

/// What an exam-style question is modelled on, for the writer: the past exams to read, else the end-of-section
/// exercises of the sections that teach the unit, else the step's own description.
pub fn exam_lines(model: &ExamModel) -> String {
    match model {
        ExamModel::Past(exams) => {
            let mut s = String::from(
                "Write it in the style of the course's past exam: read it first and match how its questions are \
                 asked (shape, number of steps, notation, wording, how answers are given), never copying or \
                 rewording one of them:\n",
            );
            for e in exams {
                s.push_str(&format!("- {} (source {}): {}\n", e.name, e.id, e.path));
            }
            s
        }
        ExamModel::Sections(sections) => {
            let mut s = String::from(
                "No past exam is uploaded. Write it in the style of the end-of-section exercises of the section that \
                 teaches the unit: read those exercises first and match them, never copying one:\n",
            );
            for (src, locator) in sections {
                s.push_str(&format!("- {locator} in {} (source {}): {}\n", src.name, src.id, src.path));
            }
            s
        }
        ExamModel::Plain => "No past exam or cited section to model it on: write it as a typical final exam would \
                             ask it.\n"
            .to_owned(),
    }
}

fn write_message(brief: &Brief, seen: &[String]) -> String {
    let u = &brief.unit;
    let step = rule::level(brief.level);
    let mut s = format!("Unit “{}” (unitId {}).\n{}\nObjectives:\n", u.title, u.id, u.summary);
    for o in &u.objectives {
        s.push_str(&format!("- {o}\n"));
    }
    for r in &u.source_refs {
        s.push_str(&format!("Taught in: {} (source {})\n", r.locator, r.source_id));
    }
    s.push_str(&format!("\nWrite it at step {} of {}, {}: {}.\n", step.n, rule::TOP, step.name, step.asks));
    if brief.harder {
        s.push_str("This is the harder one: it asks one step more than the question below.\n");
    }
    if let Some(p) = &brief.partner {
        s.push_str(&format!(
            "\nCombine it with the unit “{}” (joined to this one on the map): one problem whose answer needs a skill \
             from each unit, not two questions side by side.\n{}\nIts objectives:\n",
            p.title, p.summary
        ));
        for o in &p.objectives {
            s.push_str(&format!("- {o}\n"));
        }
    } else if step.n == 4 && !brief.builds_on.is_empty() {
        s.push_str(&format!("Units it builds on, to combine it with: {}.\n", brief.builds_on.join("; ")));
    }
    if let Some(exam) = &brief.exam {
        s.push_str(&format!("\n{exam}"));
    }
    match &brief.base {
        Some(b) => {
            s.push_str(&format!("\nThe question it is made from ({}):\n{}\n", enc(&b.kind), b.prompt));
            for (i, c) in b.choices.iter().enumerate() {
                s.push_str(&format!("{i}. {c}\n"));
            }
            s.push_str(&format!("Its answer: {}\n", quiz::shown(b, &b.answer)));
            if !b.explanation.is_empty() {
                s.push_str(&format!("Why: {}\n", b.explanation));
            }
        }
        None => s.push_str(
            "\nThere is no question to make it from: write a fresh one on one of the objectives above, the one the \
             seen questions cover least.\n",
        ),
    }
    let shown: Vec<&String> = seen.iter().rev().take(SHOWN_SEEN).collect();
    if !shown.is_empty() {
        s.push_str("\nQuestions they have seen (as lowercase words; never repeat or reword one):\n");
        for k in shown.iter().rev() {
            s.push_str(&format!("- {k}\n"));
        }
    }
    let kinds: Vec<String> = brief.kinds.iter().map(enc).collect();
    let objective = match &brief.base {
        Some(b) if !b.objective.is_empty() => format!("“{}”", b.objective),
        _ => "the one it tests, as listed above".to_owned(),
    };
    s.push_str(&format!(
        "\nKind: {}. unitId: {}. objective: {objective}. Call `submit_question` once.",
        kinds.join(" or "),
        u.id
    ));
    s
}

/// The question as the solver sees it: no answer, no explanation.
fn solve_message(q: &Question) -> String {
    let mut s = format!("Question ({}):\n{}\n", enc(&q.kind), q.prompt);
    for (i, c) in q.choices.iter().enumerate() {
        s.push_str(&format!("{i}. {c}\n"));
    }
    s.push_str("\nSolve it and call `submit_solution`.");
    s
}

#[derive(Deserialize)]
struct SolutionArg {
    answer: String,
}

/// The maker's agents: a writer, a solver and (for written-out answers) a grader, each started when first needed.
pub struct AgentHands<'a> {
    app: &'a AppRef,
    course_id: String,
    writer: Option<Worker>,
    solver: Option<Worker>,
    judge: Option<Worker>,
    tell: Box<dyn FnMut(&str) + Send + 'a>,
}

impl<'a> AgentHands<'a> {
    pub fn new(app: &'a AppRef, course_id: &str, tell: impl FnMut(&str) + Send + 'a) -> AgentHands<'a> {
        AgentHands {
            app,
            course_id: course_id.to_owned(),
            writer: None,
            solver: None,
            judge: None,
            tell: Box::new(tell),
        }
    }

    async fn worker(&mut self, which: Prompt, tool: &str) -> Result<&mut Worker, String> {
        let slot = match which {
            Prompt::QuestionMaker => &mut self.writer,
            Prompt::Solver => &mut self.solver,
            _ => &mut self.judge,
        };
        if slot.is_none() {
            *slot = Some(Worker::spawn(self.app, &self.course_id, which, &[tool], None).await?);
        }
        slot.as_mut().ok_or_else(|| "the agent did not start".to_owned())
    }
}

impl Hands for AgentHands<'_> {
    async fn write(
        &mut self,
        message: &str,
        accept: impl FnMut(Value) -> Result<Question, String>,
    ) -> Result<Question, String> {
        let w = self.worker(Prompt::QuestionMaker, "submit_question").await?;
        let out = w.run(message, "submit_question", Patience::Within(WRITE_LIMIT), 1, accept).await;
        if out.is_err() {
            // a broken process is not reused
            self.writer = None;
        }
        out
    }

    async fn solve(&mut self, message: &str) -> Result<String, String> {
        let w = self.worker(Prompt::Solver, "submit_solution").await?;
        let out = w
            .run(message, "submit_solution", Patience::Within(SOLVE_LIMIT), 1, |v| {
                args::<SolutionArg>("submit_solution", v).map(|a| a.answer)
            })
            .await;
        if out.is_err() {
            self.solver = None;
        }
        out
    }

    async fn agrees(&mut self, question: &Question, answer: &str) -> Result<bool, String> {
        let w = self.worker(Prompt::Grader, "submit_grade").await?;
        let message = format!(
            "Question ({}):\n{}\n\nExpected answer:\n{}\n\nWhy:\n{}\n\nLearner's response:\n{}\n",
            enc(&question.kind),
            question.prompt,
            question.answer,
            question.explanation,
            answer
        );
        let grade = w.run(&message, "submit_grade", Patience::Within(JUDGE_LIMIT), 1, parse_grade).await;
        if grade.is_err() {
            self.judge = None;
        }
        Ok(grade?.verdict == Verdict::Correct)
    }

    fn note(&mut self, text: &str) {
        (self.tell)(text);
    }
}
