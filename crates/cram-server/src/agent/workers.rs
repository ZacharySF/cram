//! Agents without a chat: quiz writing and grading, in `--no-session` omp processes with one host tool each.

use std::collections::HashSet;
use std::sync::Arc;
use std::time::{Duration, Instant};

use contract::*;
use cram_core::{fsrs, insights, quiz};
use serde::Deserialize;
use serde_json::{Value, json};
use tokio::sync::mpsc;

use super::prompts::{self, Prompt};
use super::rpc::{Frame, Omp, classify};
use super::tools::{args, definitions};
use crate::app::{AppRef, Snapshot, clock, new_id, now_ms};
use crate::db::{self, enc};
use crate::error::{ApiErr, ApiResult};

const WRITE_TIMEOUT: Duration = Duration::from_secs(6 * 60);
const GRADE_TIMEOUT: Duration = Duration::from_secs(90);
const CHECK_TIMEOUT: Duration = Duration::from_secs(30);
const COMMAND_TIMEOUT: Duration = Duration::from_secs(30);

/// A worker process and its frames.
pub struct Worker {
    pub course_id: String,
    omp: Arc<Omp>,
    rx: mpsc::UnboundedReceiver<Value>,
    used: bool,
    /// Prompts whose turn has not ended (`prompt_result` pending).
    open: u32,
}

impl Worker {
    pub async fn spawn(app: &AppRef, course_id: &str, prompt: Prompt, tool: &str) -> Result<Worker, String> {
        let id = course_id.to_owned();
        let (snap, sources) =
            app.db.call(move |c| Ok((Snapshot::load(c, &id)?, db::sources(c, &id)?))).await.map_err(|e| e.message)?;
        let system = prompts::render(prompt, &snap.course, &[], &sources, clock());
        let file = app.prompts_dir(course_id).join(format!("{}-{}.md", tool, new_id()));
        tokio::fs::create_dir_all(app.prompts_dir(course_id)).await.map_err(|e| e.to_string())?;
        tokio::fs::write(&file, system).await.map_err(|e| format!("Could not write the prompt: {e}"))?;
        let spec = app.agents.spawn_spec(app, &snap.course, &file, None, true)?;
        let spawned = Omp::spawn(spec, app.agents.running()).await;
        let _ = tokio::fs::remove_file(&file).await;
        let (omp, rx) = spawned?;
        app.agents.track(&omp);
        omp.request("set_host_tools", definitions(&[tool]), COMMAND_TIMEOUT).await?;
        Ok(Worker { course_id: course_id.to_owned(), omp, rx, used: false, open: 0 })
    }

    pub fn close(&self) {
        self.omp.close();
    }

    /// Prompts and waits for the agent to call `tool` with arguments `accept` takes. A rejected call is answered
    /// with the error (the agent can fix it in the same turn) up to `retries` times; a turn that ends without the
    /// call gets one reminder.
    pub async fn run<T>(
        &mut self,
        message: &str,
        tool: &str,
        timeout: Duration,
        retries: u8,
        mut accept: impl FnMut(Value) -> Result<T, String>,
    ) -> Result<T, String> {
        if self.used {
            self.finish_turns().await?;
            self.omp.request("new_session", json!({}), COMMAND_TIMEOUT).await?;
        }
        self.used = true;
        let deadline = Instant::now() + timeout;
        self.prompt(message).await?;
        let mut rejected = 0u8;
        let mut reminded = false;
        loop {
            let frame = match tokio::time::timeout_at(deadline.into(), self.rx.recv()).await {
                Err(_) => return Err(format!("the agent took longer than {} seconds", timeout.as_secs())),
                Ok(None) => return Err(format!("the agent process stopped. {}", self.omp.stderr_tail())),
                Ok(Some(v)) => classify(&v),
            };
            match frame {
                Frame::ToolCall { id, tool: name, arguments } if name == tool => match accept(arguments) {
                    Ok(t) => {
                        self.omp.tool_result(&id, "Received. You are done; stop now.", false);
                        return Ok(t);
                    }
                    Err(e) if rejected < retries => {
                        rejected += 1;
                        self.omp.tool_result(
                            &id,
                            &format!("{e} Fix this and call {tool} again with everything."),
                            true,
                        );
                    }
                    Err(e) => {
                        self.omp.tool_result(&id, &e, true);
                        return Err(e);
                    }
                },
                Frame::ToolCall { id, tool: name, .. } => {
                    self.omp.tool_result(&id, &format!("There is no tool {name} here; use {tool}."), true);
                }
                Frame::PromptResult { status, error, .. } => {
                    self.open = self.open.saturating_sub(1);
                    if status == "error" {
                        return Err(error.unwrap_or_else(|| "the model failed".to_owned()));
                    }
                    if reminded {
                        return Err(format!("the agent stopped without calling {tool}"));
                    }
                    reminded = true;
                    self.prompt(&format!("You must deliver your result by calling the `{tool}` tool now.")).await?;
                }
                _ => {}
            }
        }
    }

    async fn prompt(&mut self, message: &str) -> Result<(), String> {
        self.omp.request("prompt", json!({ "message": message }), COMMAND_TIMEOUT).await?;
        self.open += 1;
        Ok(())
    }

    /// Ends the previous job's turn (it usually ends by itself right after delivering): waits briefly, then aborts.
    async fn finish_turns(&mut self) -> Result<(), String> {
        let mut aborted = false;
        while self.open > 0 {
            let wait = if aborted { Duration::from_secs(10) } else { Duration::from_secs(2) };
            match tokio::time::timeout(wait, self.rx.recv()).await {
                Ok(Some(v)) => {
                    if let Frame::PromptResult { .. } = classify(&v) {
                        self.open -= 1;
                    }
                }
                Ok(None) => return Err(format!("the agent process stopped. {}", self.omp.stderr_tail())),
                Err(_) if !aborted => {
                    self.omp.request("abort", json!({}), COMMAND_TIMEOUT).await?;
                    aborted = true;
                }
                Err(_) => return Err("the previous grading turn would not end".to_owned()),
            }
        }
        Ok(())
    }
}

impl Drop for Worker {
    fn drop(&mut self) {
        self.omp.close();
    }
}

// ───────────────────────────── quiz writing ─────────────────────────────

fn quiz_title(kind: QuizKind, units: &[&Unit]) -> String {
    let label = match kind {
        QuizKind::Checkpoint => "Checkpoint",
        QuizKind::Pretest => "Pretest",
        QuizKind::Placement => "Placement",
        QuizKind::Practice => "Practice",
        QuizKind::Mock => return "Mock exam".to_owned(),
    };
    let names: Vec<&str> = units.iter().take(2).map(|u| u.title.as_str()).collect();
    match units.len() {
        0 => format!("{label}: whole course"),
        1 | 2 => format!("{label}: {}", names.join(", ")),
        n => format!("{label}: {} + {} more", names.join(", "), n - 2),
    }
}

/// Validates the config, allocates questions per unit, stores the quiz as Writing and starts its writer.
pub async fn create_quiz(app: &AppRef, course_id: String, config: QuizConfig) -> ApiResult<Quiz> {
    create(app, course_id, config, false).await
}

/// The Prove it quiz of a priming session: a Placement quiz over `unit_ids`, 2 questions per unit, no immediate
/// feedback, pass mark = the course's mastery threshold. Graded per unit when it is finished.
pub async fn create_prove_it(app: &AppRef, course: &Course, unit_ids: Vec<Id>) -> ApiResult<Quiz> {
    let count = u8::try_from((unit_ids.len() * 2).min(60)).unwrap_or(60);
    let config = QuizConfig {
        count,
        feedback: FeedbackTiming::End,
        pass_mark: course.settings.mastery_threshold,
        ..quiz::default_config(QuizKind::Placement, unit_ids, course)
    };
    create(app, course.id.clone(), config, true).await
}

async fn create(app: &AppRef, course_id: String, mut config: QuizConfig, prove_it: bool) -> ApiResult<Quiz> {
    let info = app.agents.info(app).await;
    if !info.available {
        return Err(ApiErr::unavailable(format!(
            "Quizzes are written by an agent, and omp is unavailable: {}",
            info.error
        )));
    }
    if config.count == 0 || config.count > 60 {
        return Err(ApiErr::bad("A quiz has 1 to 60 questions."));
    }
    if !(0.0..=1.0).contains(&config.pass_mark) {
        return Err(ApiErr::bad("The pass mark is between 0 and 1."));
    }
    let id = course_id.clone();
    let quiz = app
        .db
        .call(move |c| {
            let s = Snapshot::load(c, &id)?;
            if s.units.is_empty() {
                return Err(ApiErr::conflict("This course has no units yet. Build the map first."));
            }
            if config.unit_ids.is_empty() && config.kind != QuizKind::Mock {
                return Err(ApiErr::bad("Pick at least one unit for this quiz."));
            }
            for u in &config.unit_ids {
                if s.unit(u).is_none() {
                    return Err(ApiErr::not_found("Unit"));
                }
            }
            // Every question is multiple choice, whatever kinds were asked for.
            config.kinds = vec![QuestionKind::Mcq];
            let scope: Vec<&Unit> = config.unit_ids.iter().filter_map(|u| s.unit(u)).collect();
            let q = Quiz {
                id: new_id(),
                course_id: id.clone(),
                title: if prove_it { "Prove it".to_owned() } else { quiz_title(config.kind, &scope) },
                config,
                status: QuizStatus::Writing,
                questions: Vec::new(),
                answers: Vec::new(),
                score: None,
                passed: None,
                created_at: now_ms(),
                started_at: None,
                finished_at: None,
                error: String::new(),
            };
            db::insert_quiz(c, &q)?;
            if prove_it {
                db::set_prove_it(c, &q.id)?;
            }
            Ok(q)
        })
        .await?;
    app.emit(Event::QuizChanged { course_id: course_id.clone(), quiz_id: quiz.id.clone() });
    let app2 = Arc::clone(app);
    let quiz_id = quiz.id.clone();
    tokio::spawn(async move {
        let result = write_questions(&app2, &course_id, &quiz_id).await;
        let outcome = app2
            .db
            .call(move |c| {
                let mut q = db::quiz(c, &quiz_id)?;
                match result {
                    Ok(questions) => {
                        q.questions = questions;
                        q.status = QuizStatus::Ready;
                    }
                    Err(e) => {
                        q.status = QuizStatus::Failed;
                        q.error = format!("The questions could not be written: {e}.");
                    }
                }
                db::update_quiz(c, &q)?;
                Ok(q)
            })
            .await;
        match outcome {
            Ok(q) => app2.emit(Event::QuizChanged { course_id: q.course_id, quiz_id: q.id }),
            Err(e) => tracing::warn!("quiz writing (quiz deleted meanwhile?): {e}"),
        }
    });
    Ok(quiz)
}

async fn write_questions(app: &AppRef, course_id: &str, quiz_id: &str) -> Result<Vec<Question>, String> {
    let (cid, qid) = (course_id.to_owned(), quiz_id.to_owned());
    let (snap, sources, logs, quiz) = app
        .db
        .call(move |c| Ok((Snapshot::load(c, &cid)?, db::sources(c, &cid)?, db::logs(c, &cid)?, db::quiz(c, &qid)?)))
        .await
        .map_err(|e| e.message)?;
    let clk = clock();
    let allocation: Vec<(Id, u8)> =
        quiz::allocate(&snap.view(), &quiz.config, clk).into_iter().filter(|(_, n)| *n > 0).collect();
    if allocation.is_empty() {
        return Err("no units to ask about".to_owned());
    }
    let total: usize = allocation.iter().map(|(_, n)| usize::from(*n)).sum();
    let ins = insights::build(&snap.view(), &logs, &snap.quizzes, clk);
    let mut message = format!(
        "Write a {} quiz of exactly {total} questions.\nDifficulty: {}.\nAllowed question kinds: {}.\n",
        enc(&quiz.config.kind),
        enc(&quiz.config.difficulty),
        quiz.config.kinds.iter().map(enc).collect::<Vec<_>>().join(", "),
    );
    for (unit_id, n) in &allocation {
        let Some(u) = snap.unit(unit_id) else { continue };
        message.push_str(&format!(
            "\n## {n} question(s) for “{}” (unitId: {})\n{}\nObjectives:\n",
            u.title, u.id, u.summary
        ));
        for o in &u.objectives {
            message.push_str(&format!("- {o}\n"));
        }
        for r in &u.source_refs {
            if let Some(s) = sources.iter().find(|s| s.id == r.source_id) {
                message.push_str(&format!("Source: {} ({}) — {}\n", s.name, s.path, r.locator));
            }
        }
        let weak: Vec<String> = ins
            .weak_objectives
            .iter()
            .filter(|w| &w.unit_id == unit_id)
            .take(3)
            .map(|w| format!("{} ({:.0}%)", w.objective, w.score * 100.0))
            .collect();
        if !weak.is_empty() {
            message.push_str(&format!("Weak objectives to emphasize: {}\n", weak.join("; ")));
        }
    }
    if !quiz.config.instructions.trim().is_empty() {
        message.push_str(&format!("\nInstructions from the learner: {}\n", quiz.config.instructions.trim()));
    }
    message.push_str("\nCall `submit_questions` once with all questions.");

    let allowed: HashSet<QuestionKind> = [QuestionKind::Mcq].into();
    let units: HashSet<String> = allocation.iter().map(|(u, _)| u.clone()).collect();
    let mut worker = Worker::spawn(app, course_id, Prompt::QuizWriter, "submit_questions").await?;
    let questions = worker
        .run(&message, "submit_questions", WRITE_TIMEOUT, 1, |v| validate_questions(v, total, &allowed, &units))
        .await;
    worker.close();
    let mut questions = questions?;
    if quiz.config.shuffle {
        shuffle(&mut questions, fsrs::seed(quiz_id));
    }
    Ok(questions)
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct QuestionArg {
    unit_id: String,
    kind: QuestionKind,
    prompt: String,
    #[serde(default)]
    choices: Vec<String>,
    #[serde(default)]
    answer: Value,
    #[serde(default)]
    tolerance: f64,
    #[serde(default)]
    explanation: String,
    #[serde(default)]
    objective: String,
    #[serde(default)]
    difficulty: u8,
}

#[derive(Deserialize)]
struct QuestionsArg {
    questions: Vec<QuestionArg>,
}

fn index_list(answer: &str, len: usize) -> Option<Vec<usize>> {
    let list: Vec<usize> = answer.split(',').map(|x| x.trim().parse().ok()).collect::<Option<_>>()?;
    (!list.is_empty() && list.iter().all(|i| *i < len)).then_some(list)
}

fn validate_questions(
    v: Value,
    total: usize,
    allowed: &HashSet<QuestionKind>,
    units: &HashSet<String>,
) -> Result<Vec<Question>, String> {
    let a: QuestionsArg = args("submit_questions", v)?;
    if a.questions.len() != total {
        return Err(format!("You sent {} questions; the quiz needs exactly {total}.", a.questions.len()));
    }
    a.questions.into_iter().enumerate().map(|(i, q)| validate_question(i + 1, q, allowed, units)).collect()
}

/// Checks question number `n` and normalizes its answer (choice indices, true/false, numbers).
pub(crate) fn validate_question(
    n: usize,
    q: QuestionArg,
    allowed: &HashSet<QuestionKind>,
    units: &HashSet<String>,
) -> Result<Question, String> {
    if !units.contains(&q.unit_id) {
        return Err(format!("Question {n} has unitId “{}”, which is not one of this quiz's units.", q.unit_id));
    }
    if !allowed.contains(&q.kind) {
        return Err(format!(
            "Question {n} is a {} question; allowed kinds: {}.",
            enc(&q.kind),
            allowed.iter().map(enc).collect::<Vec<_>>().join(", ")
        ));
    }
    if q.prompt.trim().is_empty() {
        return Err(format!("Question {n} has no prompt."));
    }
    let mut answer = match &q.answer {
        Value::String(s) => s.trim().to_owned(),
        Value::Number(x) => x.to_string(),
        Value::Bool(b) => if *b { "0" } else { "1" }.to_owned(),
        Value::Array(xs) => xs.iter().map(|x| x.to_string().trim_matches('"').to_owned()).collect::<Vec<_>>().join(","),
        _ => String::new(),
    };
    let mut choices = q.choices;
    let mut tolerance = q.tolerance;
    match q.kind {
        QuestionKind::Mcq => {
            if choices.len() < 3 {
                return Err(format!("Question {n} (mcq) needs at least 3 choices (ideally 4)."));
            }
            if index_list(&answer, choices.len()).is_none_or(|l| l.len() != 1) {
                return Err(format!(
                    "Question {n} (mcq): answer must be one choice index as text, 0 to {}.",
                    choices.len() - 1
                ));
            }
        }
        QuestionKind::MultiSelect => {
            if choices.len() < 2 {
                return Err(format!("Question {n} (multiSelect) needs choices."));
            }
            let Some(mut list) = index_list(&answer, choices.len()) else {
                return Err(format!("Question {n} (multiSelect): answer must be comma-separated choice indices."));
            };
            list.sort_unstable();
            list.dedup();
            answer = list.iter().map(usize::to_string).collect::<Vec<_>>().join(",");
        }
        QuestionKind::TrueFalse => {
            choices = vec!["True".to_owned(), "False".to_owned()];
            answer = match answer.to_lowercase().as_str() {
                "0" | "true" => "0".to_owned(),
                "1" | "false" => "1".to_owned(),
                _ => {
                    return Err(format!("Question {n} (trueFalse): answer must be \"0\" (true) or \"1\" (false)."));
                }
            };
        }
        QuestionKind::Numeric => {
            if answer.parse::<f64>().is_err() {
                return Err(format!("Question {n} (numeric): answer must be a plain number, got “{answer}”."));
            }
            if tolerance.is_nan() || tolerance <= 0.0 {
                tolerance = 0.01;
            }
        }
        QuestionKind::Cloze => {
            if !q.prompt.contains("{{") {
                return Err(format!("Question {n} (cloze): the prompt needs a {{{{blank}}}}."));
            }
        }
        QuestionKind::Short | QuestionKind::Explain | QuestionKind::Problem => {}
    }
    if answer.is_empty() {
        return Err(format!("Question {n} has no answer."));
    }
    if !matches!(q.kind, QuestionKind::Mcq | QuestionKind::MultiSelect | QuestionKind::TrueFalse) {
        choices.clear();
    }
    Ok(Question {
        id: new_id(),
        unit_id: q.unit_id,
        kind: q.kind,
        prompt: q.prompt,
        choices,
        answer,
        tolerance,
        explanation: q.explanation,
        objective: q.objective,
        difficulty: q.difficulty.clamp(1, 3),
    })
}

/// Deterministic shuffle of question order and of mcq/multiSelect choices (answers remapped).
fn shuffle(questions: &mut [Question], seed: u64) {
    let mut state = seed | 1;
    let mut next = move |n: usize| {
        state ^= state << 13;
        state ^= state >> 7;
        state ^= state << 17;
        (state % n as u64) as usize
    };
    for i in (1..questions.len()).rev() {
        questions.swap(i, next(i + 1));
    }
    for q in questions.iter_mut() {
        if !matches!(q.kind, QuestionKind::Mcq | QuestionKind::MultiSelect) {
            continue;
        }
        let mut order: Vec<usize> = (0..q.choices.len()).collect();
        for i in (1..order.len()).rev() {
            order.swap(i, next(i + 1));
        }
        let Some(old) = index_list(&q.answer, q.choices.len()) else { continue };
        let mut new: Vec<usize> = old.iter().filter_map(|o| order.iter().position(|x| x == o)).collect();
        new.sort_unstable();
        q.choices = order.iter().map(|&o| q.choices[o].clone()).collect();
        q.answer = new.iter().map(usize::to_string).collect::<Vec<_>>().join(",");
    }
}

// ───────────────────────────── answering and grading ─────────────────────────────

/// Sets how sure the learner was, and what they added, on an answer they already gave (said on its feedback).
pub async fn reflect(app: &AppRef, quiz_id: String, input: AnswerReflection) -> ApiResult<Answer> {
    let (quiz, answer) = app
        .db
        .call(move |c| {
            let mut q = db::quiz(c, &quiz_id)?;
            if q.status != QuizStatus::InProgress {
                return Err(ApiErr::conflict("This quiz is finished; answers can't change."));
            }
            let answer = quiz::reflect(&mut q.answers, &input.question_id, input.sure, &input.note).map_err(ApiErr::bad)?.clone();
            db::update_quiz(c, &q)?;
            Ok((q, answer))
        })
        .await?;
    app.emit(Event::QuizChanged { course_id: quiz.course_id.clone(), quiz_id: quiz.id.clone() });
    Ok(answer)
}

pub async fn answer(app: &AppRef, quiz_id: String, input: AnswerInput) -> ApiResult<Answer> {
    let (quiz, answer) = app
        .db
        .call(move |c| {
            let mut q = db::quiz(c, &quiz_id)?;
            match q.status {
                QuizStatus::Ready => {
                    q.status = QuizStatus::InProgress;
                    q.started_at = Some(now_ms());
                }
                QuizStatus::InProgress => {}
                QuizStatus::Writing => return Err(ApiErr::conflict("The questions are still being written.")),
                _ => return Err(ApiErr::conflict("This quiz is finished; answers can't change.")),
            }
            let question =
                q.questions.iter().find(|x| x.id == input.question_id).ok_or_else(|| ApiErr::not_found("Question"))?;
            let score = quiz::auto_grade(question, &input.response);
            let answer = Answer {
                question_id: input.question_id.clone(),
                response: input.response,
                confidence: None,
                sure: None,
                score,
                feedback: String::new(),
                graded_by: if score.is_some() { GradedBy::Auto } else { GradedBy::Pending },
                elapsed_ms: input.elapsed_ms,
                note: String::new(),
            };
            q.answers.retain(|a| a.question_id != answer.question_id);
            q.answers.push(answer.clone());
            db::update_quiz(c, &q)?;
            Ok((q, answer))
        })
        .await?;
    app.emit(Event::QuizChanged { course_id: quiz.course_id.clone(), quiz_id: quiz.id.clone() });
    if answer.graded_by == GradedBy::Pending {
        start_grading(app, &quiz.id);
    }
    Ok(answer)
}

pub async fn finish(app: &AppRef, quiz_id: String) -> ApiResult<Quiz> {
    let id = quiz_id.clone();
    let quiz = app
        .db
        .call(move |c| {
            let mut q = db::quiz(c, &id)?;
            match q.status {
                QuizStatus::Ready | QuizStatus::InProgress => {
                    q.status = QuizStatus::Grading;
                    q.finished_at = Some(now_ms());
                    q.started_at.get_or_insert(now_ms());
                    db::update_quiz(c, &q)?;
                }
                QuizStatus::Grading | QuizStatus::Done => {}
                QuizStatus::Writing => return Err(ApiErr::conflict("The questions are still being written.")),
                QuizStatus::Failed => return Err(ApiErr::conflict("This quiz could not be written.")),
            }
            Ok(q)
        })
        .await?;
    if quiz.status == QuizStatus::Done {
        return Ok(quiz);
    }
    let quiz = settle(app, quiz_id).await?;
    if quiz.status == QuizStatus::Grading {
        start_grading(app, &quiz.id);
    }
    Ok(quiz)
}

/// Settles a quiz; a settled Prove it quiz can leave Known units unproven, so the Prove it quiz is refreshed.
async fn settle(app: &AppRef, quiz_id: String) -> ApiResult<Quiz> {
    let quiz = app.settle_quiz(quiz_id).await?;
    if quiz.status == QuizStatus::Done && quiz.config.kind == QuizKind::Placement {
        crate::priming::refresh_prove_it_later(app, &quiz.course_id);
    }
    Ok(quiz)
}

/// Grades a quiz's Pending answers in the background, one grader process per batch. Idempotent per quiz.
fn start_grading(app: &AppRef, quiz_id: &str) {
    if !app.agents.begin_grading(quiz_id) {
        return;
    }
    let app = Arc::clone(app);
    let quiz_id = quiz_id.to_owned();
    tokio::spawn(async move {
        let failures = grade_pending(&app, &quiz_id).await;
        app.agents.end_grading(&quiz_id);
        let id = quiz_id.clone();
        let error = (!failures.is_empty()).then(|| {
            format!(
                "Couldn't grade {}: {}. Finish the quiz again to retry.",
                super::tools::plural(failures.len(), "answer"),
                failures.last().map(String::as_str).unwrap_or("")
            )
        });
        let recorded = app
            .db
            .call(move |c| {
                let mut q = db::quiz(c, &id)?;
                q.error = error.unwrap_or_default();
                db::update_quiz(c, &q)?;
                Ok(q.course_id)
            })
            .await;
        match recorded {
            Ok(course_id) => {
                app.emit(Event::QuizChanged { course_id, quiz_id: quiz_id.clone() });
                if let Err(e) = settle(&app, quiz_id).await {
                    tracing::warn!("settling a quiz: {e}");
                }
            }
            Err(e) => tracing::warn!("grading a deleted quiz: {e}"),
        }
    });
}

async fn grade_pending(app: &AppRef, quiz_id: &str) -> Vec<String> {
    let mut failures = Vec::new();
    let mut tried: HashSet<String> = HashSet::new();
    let mut worker: Option<Worker> = None;
    loop {
        let id = quiz_id.to_owned();
        let Ok(quiz) = app.db.call(move |c| db::quiz(c, &id)).await else { break };
        let Some((question, answer)) = quiz
            .answers
            .iter()
            .filter(|a| a.graded_by == GradedBy::Pending && !tried.contains(&a.question_id))
            .find_map(|a| quiz.questions.iter().find(|q| q.id == a.question_id).map(|q| (q.clone(), a.clone())))
        else {
            break;
        };
        tried.insert(answer.question_id.clone());
        if worker.is_none() {
            match Worker::spawn(app, &quiz.course_id, Prompt::Grader, "submit_grade").await {
                Ok(w) => worker = Some(w),
                Err(e) => {
                    failures.push(e);
                    break;
                }
            }
        }
        let Some(w) = worker.as_mut() else { break };
        let mut message = format!("Question ({}):\n{}\n", enc(&question.kind), question.prompt);
        for (i, ch) in question.choices.iter().enumerate() {
            message.push_str(&format!("{i}. {ch}\n"));
        }
        message.push_str(&format!(
            "\nExpected answer:\n{}\n\nWhy:\n{}\n\nLearner's response:\n{}\n",
            question.answer, question.explanation, answer.response
        ));
        match w.run(&message, "submit_grade", GRADE_TIMEOUT, 1, parse_grade).await {
            Ok(grade) => {
                let id = quiz_id.to_owned();
                let qid = answer.question_id.clone();
                let stored = app
                    .db
                    .call(move |c| {
                        let mut q = db::quiz(c, &id)?;
                        if let Some(a) =
                            q.answers.iter_mut().find(|a| a.question_id == qid && a.graded_by == GradedBy::Pending)
                        {
                            a.score = Some(grade.score);
                            a.feedback = grade.feedback;
                            a.graded_by = GradedBy::Agent;
                        }
                        db::update_quiz(c, &q)?;
                        Ok(q.course_id)
                    })
                    .await;
                match stored {
                    Ok(course_id) => app.emit(Event::QuizChanged { course_id, quiz_id: quiz_id.to_owned() }),
                    Err(_) => break,
                }
            }
            Err(e) => {
                failures.push(e);
                // A broken process is not reused.
                worker = None;
            }
        }
    }
    failures
}

pub struct Grade {
    pub score: f64,
    pub verdict: Verdict,
    pub feedback: String,
}

#[derive(Deserialize)]
struct GradeArg {
    score: f64,
    verdict: Verdict,
    #[serde(default)]
    feedback: String,
}

fn parse_grade(v: Value) -> Result<Grade, String> {
    let a: GradeArg = args("submit_grade", v)?;
    if !a.score.is_finite() || !(0.0..=1.0).contains(&a.score) {
        return Err("score must be a number from 0 to 1.".to_owned());
    }
    Ok(Grade { score: a.score, verdict: a.verdict, feedback: a.feedback })
}

/// `/review/check`: the warm grader judges a typed answer to a card.
pub async fn check(app: &AppRef, req: CheckRequest) -> ApiResult<CheckResult> {
    let info = app.agents.info(app).await;
    if !info.available {
        return Err(ApiErr::unavailable(format!(
            "Checking answers needs an agent, and omp is unavailable: {}",
            info.error
        )));
    }
    let card_id = req.card_id.clone();
    let (course_id, card, unit) = app
        .db
        .call(move |c| {
            let course_id = db::card_course(c, &card_id)?;
            let card = db::card(c, &card_id)?;
            let unit = db::unit(c, &card.unit_id)?;
            Ok((course_id, card, unit))
        })
        .await?;
    let message = format!(
        "Flashcard ({}) from the unit “{}”:\n{}\n\nExpected answer:\n{}\n\nWhy:\n{}\n\nLearner's response:\n{}\n",
        enc(&card.kind),
        unit.title,
        card.front,
        card.back,
        card.explanation,
        req.response
    );
    let mut slot = app.agents.grader.lock().await;
    if slot.as_ref().is_some_and(|w| w.course_id != course_id) {
        *slot = None;
    }
    if slot.is_none() {
        *slot = Some(
            Worker::spawn(app, &course_id, Prompt::Grader, "submit_grade")
                .await
                .map_err(|e| ApiErr::unavailable(format!("Couldn't start the grader: {e}")))?,
        );
    }
    let Some(worker) = slot.as_mut() else { return Err(ApiErr::internal("grader missing")) };
    match worker.run(&message, "submit_grade", CHECK_TIMEOUT, 1, parse_grade).await {
        Ok(g) => Ok(CheckResult {
            suggested: match g.verdict {
                Verdict::Correct => Rating::Good,
                Verdict::Partial => Rating::Hard,
                Verdict::Incorrect => Rating::Again,
            },
            verdict: g.verdict,
            feedback: g.feedback,
        }),
        Err(e) => {
            *slot = None;
            Err(ApiErr::new(
                axum::http::StatusCode::GATEWAY_TIMEOUT,
                format!("The answer couldn't be checked: {e}. Grade it yourself this time."),
            ))
        }
    }
}
