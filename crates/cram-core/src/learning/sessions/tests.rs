use contract::{
    Author, ChatMessage, DialId, LessonChoice, LessonResponse, LessonStep, MoveSource, StuckRung, Widget, WidgetKind,
    WidgetReply,
};

use super::*;
use crate::learning::{By, neutral, turn};

const NOW: Ms = 1_800_000_000_000;
const DAY: Ms = 24 * 60 * 60 * 1000;
const TITLE: &str = "Processes, system calls & context switches";

fn msg(author: Author, text: &str) -> ChatMessage {
    ChatMessage {
        id: format!("m{}", text.len()),
        chat_id: "ch".into(),
        author,
        text: text.into(),
        tool: None,
        widget: None,
        at: NOW,
        entry_id: String::new(),
        lesson: None,
        outline: None,
        images: vec![],
    }
}

fn check(kind: WidgetKind, prompt: &str, answer: &str, correct: Option<bool>, stuck: Option<StuckRung>) -> ChatMessage {
    let mut m = msg(Author::Agent, "");
    m.widget = Some(Widget {
        id: "w".into(),
        kind,
        prompt: prompt.into(),
        choices: vec![],
        ask_confidence: false,
        ask_thinking: false,
        reply: Some(WidgetReply {
            answer: answer.into(),
            confidence: None,
            sure: None,
            thinking: String::new(),
            stuck,
            correct,
        }),
        answer: None,
        explanation: None,
    });
    m
}

fn right() -> ChatMessage {
    check(WidgetKind::Choice, "q", "a", Some(true), None)
}

fn wrong() -> ChatMessage {
    check(WidgetKind::Choice, "q", "a", Some(false), None)
}

fn stuck(rung: StuckRung) -> ChatMessage {
    check(WidgetKind::Choice, "q", "", None, Some(rung))
}

fn step(picture: bool, choice: Option<LessonChoice>) -> ChatMessage {
    let mut m = msg(Author::Agent, "");
    m.lesson = Some(Box::new(LessonStep {
        id: "l".into(),
        title: "t".into(),
        explanation: "e".into(),
        picture: if picture { "```mermaid\nflowchart LR\n  a --> b\n```".into() } else { String::new() },
        worked_example: vec![],
        objective: String::new(),
        outline_step: None,
        awaits: true,
        response: choice.map(|c| LessonResponse { choice: Some(c), text: String::new() }),
    }));
    m
}

fn session(messages: &[ChatMessage]) -> Session<'_> {
    Session { chat_id: "ch", title: TITLE, messages, whys: 0 }
}

/// Five checks after a picture step (4 right) and five after a text step (2 right).
fn pictures_beat_text() -> Vec<ChatMessage> {
    let mut v = vec![step(true, None), right(), right(), wrong(), right(), right()];
    v.extend([step(false, None), right(), wrong(), wrong(), right(), wrong()]);
    v
}

#[test]
fn more_right_answers_after_pictures_move_see_up_by_at_most_the_cap() {
    let mut p = neutral(NOW - DAY);
    let msgs = pictures_beat_text();
    let moved = learn(&mut p, &session(&msgs), NOW);
    let see = moved.iter().find(|m| m.dial == DialId::See).expect("See moved");
    assert_eq!(see.from, 50);
    // 4/5 − 2/5 = 0.4 → target 70; 25% of the way from 50 is 5
    assert_eq!(see.to, 55);
    assert!(see.to - see.from <= CAP);
    assert_eq!(p.dials.see, 55);
    assert_eq!(see.source, MoveSource::Session);
    assert_eq!(see.chat_id.as_deref(), Some("ch"));
    assert_eq!(
        see.why,
        "From Processes, system calls & context switches: you answered 4 of 5 right after pictures vs 2 of 5 after text"
    );
}

#[test]
fn a_big_gap_moves_a_dial_no_more_than_the_cap() {
    let mut p = neutral(NOW - DAY);
    p.dials.see = 0;
    let mut msgs = vec![step(true, None), right(), right(), right(), right()];
    msgs.extend([step(false, None), wrong(), wrong(), wrong(), wrong()]);
    let moved = learn(&mut p, &session(&msgs), NOW);
    let see = moved.iter().find(|m| m.dial == DialId::See).unwrap();
    // target 100, 25% of 100 is 25: capped
    assert_eq!((see.from, see.to), (0, CAP));
}

#[test]
fn evidence_never_pulls_a_dial_back_past_where_it_already_leans() {
    // pictures beat words (target 70) but the dial already sits at 90: it stays
    let mut p = neutral(NOW - DAY);
    p.dials.see = 90;
    let msgs = pictures_beat_text();
    assert!(learn(&mut p, &session(&msgs), NOW).iter().all(|m| m.dial != DialId::See));
    // from the words side it moves up toward the picture
    p.dials.see = 20;
    let see = learn(&mut p, &session(&msgs), NOW).into_iter().find(|m| m.dial == DialId::See).unwrap();
    assert_eq!((see.from, see.to), (20, 28));
}

#[test]
fn thin_evidence_moves_nothing() {
    let mut p = neutral(NOW - DAY);
    let before = p.clone();
    // two checks a side, one try, one got it, one explain-back, two lesson steps
    let msgs = [
        step(true, Some(LessonChoice::TryOne)),
        right(),
        right(),
        step(false, Some(LessonChoice::GotIt)),
        wrong(),
        wrong(),
        check(WidgetKind::ExplainBack, "Explain it", &"x".repeat(400), None, None),
    ];
    assert!(learn(&mut p, &session(&msgs), NOW).is_empty());
    assert_eq!(p, before);
    assert!(learn(&mut p, &session(&[]), NOW).is_empty());
}

#[test]
fn a_dial_set_by_hand_lately_is_not_auto_moved_but_one_set_long_ago_is() {
    let msgs = pictures_beat_text();
    let mut p = neutral(NOW - 30 * DAY);
    let mut to = p.dials;
    to.see = 52;
    turn(&mut p, to, By::hand("You moved it"), NOW - 3 * DAY);
    assert!(learn(&mut p.clone(), &session(&msgs), NOW).iter().all(|m| m.dial != DialId::See));
    // fifteen days after the hand move the learner's choice no longer holds it
    let later = NOW + 12 * DAY;
    assert!(learn(&mut p, &session(&msgs), later).iter().any(|m| m.dial == DialId::See));
}

#[test]
fn a_tuning_answer_holds_its_dial_too_but_a_preset_does_not() {
    let msgs = pictures_beat_text();
    let mut tuned = neutral(NOW - DAY);
    let mut to = tuned.dials;
    to.see = 60;
    turn(&mut tuned, to, By { source: MoveSource::Tune, why: "After “x”: Yes", chat_id: Some("x") }, NOW - DAY);
    assert!(learn(&mut tuned, &session(&msgs), NOW).iter().all(|m| m.dial != DialId::See));

    let mut preset = neutral(NOW - DAY);
    crate::learning::preset(&mut preset, "apprentice", NOW - DAY).unwrap();
    assert!(learn(&mut preset, &session(&msgs), NOW).iter().any(|m| m.dial == DialId::See));
}

#[test]
fn lesson_buttons_move_how_a_new_idea_starts_and_chunk_size() {
    let mut p = neutral(NOW - DAY);
    let msgs = [
        step(false, Some(LessonChoice::TryOne)),
        step(false, Some(LessonChoice::TryOne)),
        step(false, Some(LessonChoice::TryOne)),
        step(false, Some(LessonChoice::AnotherExample)),
        step(false, Some(LessonChoice::Differently)),
        step(false, Some(LessonChoice::Differently)),
        step(false, Some(LessonChoice::Differently)),
    ];
    let moved = learn(&mut p, &session(&msgs), NOW);
    let start = moved.iter().find(|m| m.dial == DialId::Start).expect("start moved");
    // 3 tries of 4: target 75 → 50 + 6.25 → 56
    assert_eq!(start.to, 56);
    assert!(
        start.why.contains("Let me try one 3×") && start.why.contains("Show me another example 1×"),
        "{}",
        start.why
    );
    // no Got it among 3 Explain it differently: target 0 → −12.5, capped at −8
    let pace = moved.iter().find(|m| m.dial == DialId::Pace).expect("pace moved");
    assert_eq!(pace.to, 50 - CAP);
}

#[test]
fn just_tell_me_counts_toward_a_worked_example_first() {
    let mut p = neutral(NOW - DAY);
    let tell = || msg(Author::Learner, crate::learning::JUST_TELL_ME);
    let msgs = [tell(), tell(), tell(), step(false, Some(LessonChoice::AnotherExample))];
    let start = learn(&mut p, &session(&msgs), NOW).into_iter().find(|m| m.dial == DialId::Start).unwrap();
    assert!(start.to < 50);
    assert!(start.why.contains("Just tell me 3×"), "{}", start.why);
}

#[test]
fn long_explain_backs_lean_toward_explaining_it_back() {
    let mut p = neutral(NOW - DAY);
    let eb = |n: usize| check(WidgetKind::ExplainBack, "Explain it", &"x".repeat(n), None, None);
    let msgs = [eb(280), eb(320)];
    let prove = learn(&mut p, &session(&msgs), NOW).into_iter().find(|m| m.dial == DialId::Prove).unwrap();
    // average 300 characters → target 100 → +8 (capped)
    assert_eq!(prove.to, 58);
    assert!(prove.why.ends_with("your 2 explain-backs averaged 300 characters"), "{}", prove.why);
}

#[test]
fn asking_for_the_solution_more_than_fixing_mistakes_explains_sooner() {
    let mut p = neutral(NOW - DAY);
    let msgs = [wrong(), stuck(StuckRung::Solution), wrong(), stuck(StuckRung::Step), wrong(), right()];
    let moved = learn(&mut p, &session(&msgs), NOW);
    let s = moved.iter().find(|m| m.dial == DialId::Stuck).expect("stuck moved");
    // fixed 1 yourself, asked for the next step or solution twice: target 33 → 50 − 4
    assert_eq!(s.to, 46);
}

#[test]
fn why_does_that_work_branches_lean_toward_why_first() {
    let mut p = neutral(NOW - DAY);
    let msgs = [step(false, None), step(false, None), step(false, None), step(false, None)];
    let s = Session { whys: 2, ..session(&msgs) };
    let hook = learn(&mut p, &s, NOW).into_iter().find(|m| m.dial == DialId::Hook).unwrap();
    assert!(hook.to > 50);
    assert!(hook.why.contains("Why does that work? on 2 of 4 steps"), "{}", hook.why);
}

#[test]
fn holding_right_answers_under_challenge_leans_toward_defending_them() {
    let mut p = neutral(NOW - DAY);
    let challenge = |ok| check(WidgetKind::Choice, "Are you sure? What about a null pointer?", "a", Some(ok), None);
    let msgs = [right(), challenge(true), right(), challenge(true)];
    let d = learn(&mut p, &session(&msgs), NOW).into_iter().find(|m| m.dial == DialId::Defend).unwrap();
    assert!(d.to > 50);
    assert!(d.why.contains("held 2 of 2"), "{}", d.why);
}

#[test]
fn every_move_has_a_why_naming_the_session_and_learning_is_deterministic() {
    let mut msgs = pictures_beat_text();
    msgs.extend([
        step(false, Some(LessonChoice::TryOne)),
        step(false, Some(LessonChoice::TryOne)),
        step(false, Some(LessonChoice::GotIt)),
        step(false, Some(LessonChoice::GotIt)),
        step(false, Some(LessonChoice::GotIt)),
    ]);
    let (mut a, mut b) = (neutral(NOW - DAY), neutral(NOW - DAY));
    let moved = learn(&mut a, &session(&msgs), NOW);
    assert!(moved.len() >= 3, "{moved:?}");
    for m in &moved {
        assert!(m.why.starts_with(&format!("From {TITLE}: ")), "{}", m.why);
        assert!(m.why.len() > TITLE.len() + 20, "{}", m.why);
        assert!(m.from.abs_diff(m.to) <= CAP && m.from.abs_diff(m.to) >= MIN_STEP);
    }
    assert_eq!(learn(&mut b, &session(&msgs), NOW), moved);
    assert_eq!(a, b);
}
