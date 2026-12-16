//! The dials learning from tutor sessions: what one finished chat shows (which lesson buttons were pressed, "Just
//! tell me", whether checks after a picture went better than after words, stuck presses, explain-back lengths, right
//! answers held under challenge) becomes a target per dial, and each dial takes a small, bounded, deterministic step
//! toward it. Thin evidence moves nothing, and a dial the learner set themselves lately is left alone.

use contract::{
    Author, ChatMessage, DialId, DialMove, LearningProfile, LessonChoice, MoveSource, StuckRung, WidgetKind,
};

use super::{By, JUST_TELL_ME, get, set, turn};
use crate::Ms;

/// How far a dial goes toward what a session shows (an exponential moving average's weight).
pub const RATE: f64 = 0.25;
/// The most one session moves one dial.
pub const CAP: u8 = 8;
/// Steps smaller than this are noise: no move.
pub const MIN_STEP: u8 = 2;
/// A dial the learner turned themselves (by hand, undoing, or answering the tuning question) this recently is theirs.
pub const HAND_WINS: Ms = 14 * 24 * 60 * 60 * 1000;

/// The least evidence each dial needs from one session.
const MIN_PER_ARM: u32 = 3; // checks after pictures, and after words
const MIN_STARTS: u32 = 3; // Let me try one + Show me another example + Just tell me
const MIN_PACE: u32 = 3; // Got it + Explain it differently
const MIN_STEPS_FOR_WHY: u32 = 4; // lesson steps
const MIN_CHECKS: u32 = 6; // graded answers and stuck presses
const MIN_EXPLAINS: u32 = 2; // explain-back answers
const MIN_STUCK: u32 = 3; // wrong answers fixed + next step / solution asked
const MIN_CHALLENGES: u32 = 2; // pushback after a right answer

/// One finished tutor chat.
#[derive(Debug, Clone, Copy)]
pub struct Session<'a> {
    pub chat_id: &'a str,
    pub title: &'a str,
    /// The chat's messages since the last pass, oldest first.
    pub messages: &'a [ChatMessage],
    /// "Why does that work?" side threads opened from it.
    pub whys: u32,
}

/// What a session says about one dial: where it points (0–100) and why, in the learner's words.
#[derive(Debug, Clone, PartialEq)]
pub struct Signal {
    pub dial: DialId,
    pub target: f64,
    pub why: String,
}

/// What a tutor's question reads as pushback on a right answer.
const CHALLENGES: [&str; 7] =
    ["are you sure", "what about", "devil", "convince me", "defend", "still true", "would you change"];

#[derive(Default)]
struct Counts {
    pic: (u32, u32),
    text: (u32, u32),
    tries: u32,
    examples: u32,
    tells: u32,
    got: u32,
    differently: u32,
    steps: u32,
    right: u32,
    wrong: u32,
    stuck: u32,
    explains: Vec<usize>,
    fixed: u32,
    gave_up: u32,
    challenges: u32,
    held: u32,
}

fn count(messages: &[ChatMessage]) -> Counts {
    let mut c = Counts::default();
    // the kind of the latest lesson step: checks until the next step count for it
    let mut after_picture: Option<bool> = None;
    let mut last_graded: Option<bool> = None;
    for m in messages {
        if m.author == Author::Learner && m.text.trim().eq_ignore_ascii_case(JUST_TELL_ME) {
            c.tells += 1;
        }
        if let Some(l) = &m.lesson {
            c.steps += 1;
            after_picture = Some(!l.picture.trim().is_empty());
            match l.response.as_ref().and_then(|r| r.choice) {
                Some(LessonChoice::TryOne) => c.tries += 1,
                Some(LessonChoice::AnotherExample) => c.examples += 1,
                Some(LessonChoice::GotIt) => c.got += 1,
                Some(LessonChoice::Differently) => c.differently += 1,
                None => {}
            }
        }
        let Some(w) = &m.widget else { continue };
        let Some(r) = &w.reply else { continue };
        if let Some(rung) = r.stuck {
            c.stuck += 1;
            if matches!(rung, StuckRung::Step | StuckRung::Solution) {
                c.gave_up += 1;
            }
            continue;
        }
        if w.kind == WidgetKind::ExplainBack && !r.answer.trim().is_empty() {
            c.explains.push(r.answer.trim().chars().count());
        }
        let Some(ok) = r.correct else { continue };
        let prompt = w.prompt.to_lowercase();
        if last_graded == Some(true) && CHALLENGES.iter().any(|x| prompt.contains(x)) {
            c.challenges += 1;
            c.held += u32::from(ok);
        }
        if last_graded == Some(false) && ok {
            c.fixed += 1;
        }
        if ok {
            c.right += 1
        } else {
            c.wrong += 1
        }
        match after_picture {
            Some(true) => add(&mut c.pic, ok),
            Some(false) => add(&mut c.text, ok),
            None => {}
        }
        last_graded = Some(ok);
    }
    c
}

fn add(arm: &mut (u32, u32), ok: bool) {
    arm.0 += u32::from(ok);
    arm.1 += 1;
}

fn ratio(a: u32, b: u32) -> f64 {
    f64::from(a) / f64::from(b)
}

/// "Let me try one 3×, Show me another example 1×" (the ones pressed).
fn presses(items: &[(&str, u32)]) -> String {
    items.iter().filter(|(_, n)| *n > 0).map(|(l, n)| format!("{l} {n}×")).collect::<Vec<_>>().join(", ")
}

/// What one session says, dial by dial; dials without enough evidence say nothing.
pub fn signals(s: &Session) -> Vec<Signal> {
    let c = count(s.messages);
    let from = |text: String| format!("From {}: {text}", s.title);
    let mut out = Vec::new();
    if c.pic.1 >= MIN_PER_ARM && c.text.1 >= MIN_PER_ARM {
        let gap = ratio(c.pic.0, c.pic.1) - ratio(c.text.0, c.text.1);
        out.push(Signal {
            dial: DialId::See,
            target: 50.0 + 50.0 * gap,
            why: from(format!(
                "you answered {} of {} right after pictures vs {} of {} after text",
                c.pic.0, c.pic.1, c.text.0, c.text.1
            )),
        });
    }
    let starts = c.tries + c.examples + c.tells;
    if starts >= MIN_STARTS {
        out.push(Signal {
            dial: DialId::Start,
            target: 100.0 * ratio(c.tries, starts),
            why: from(format!(
                "you pressed {}",
                presses(&[
                    ("Let me try one", c.tries),
                    ("Show me another example", c.examples),
                    ("Just tell me", c.tells)
                ])
            )),
        });
    }
    let paced = c.got + c.differently;
    if paced >= MIN_PACE {
        out.push(Signal {
            dial: DialId::Pace,
            target: 100.0 * ratio(c.got, paced),
            why: from(format!(
                "you pressed {}",
                presses(&[("Got it", c.got), ("Explain it differently", c.differently)])
            )),
        });
    }
    if c.steps >= MIN_STEPS_FOR_WHY {
        out.push(Signal {
            dial: DialId::Hook,
            target: (30.0 + 140.0 * ratio(s.whys, c.steps)).clamp(0.0, 100.0),
            why: from(format!("you asked Why does that work? on {} of {} steps", s.whys, c.steps)),
        });
    }
    let checks = c.right + c.wrong + c.stuck;
    if checks >= MIN_CHECKS {
        out.push(Signal {
            dial: DialId::Push,
            target: 100.0 * ratio(c.right, checks),
            why: from(format!("{} of {checks} checks right, {} wrong, stuck {}×", c.right, c.wrong, c.stuck)),
        });
    }
    if c.explains.len() as u32 >= MIN_EXPLAINS {
        let avg = c.explains.iter().sum::<usize>() / c.explains.len();
        out.push(Signal {
            dial: DialId::Prove,
            target: (avg as f64 / 3.0).clamp(0.0, 100.0),
            why: from(format!("your {} explain-backs averaged {avg} characters", c.explains.len())),
        });
    }
    let stuck = c.fixed + c.gave_up;
    if stuck >= MIN_STUCK {
        out.push(Signal {
            dial: DialId::Stuck,
            target: 100.0 * ratio(c.fixed, stuck),
            why: from(format!(
                "you fixed {} wrong answers yourself and asked for the next step or the solution {}×",
                c.fixed, c.gave_up
            )),
        });
    }
    if c.challenges >= MIN_CHALLENGES {
        out.push(Signal {
            dial: DialId::Defend,
            target: 100.0 * ratio(c.held, c.challenges),
            why: from(format!("you held {} of {} right answers when the tutor pushed back", c.held, c.challenges)),
        });
    }
    out
}

/// The learner turned this dial themselves (by hand, undoing, or a tuning answer) within `HAND_WINS` of `at`.
pub fn held_by_learner(p: &LearningProfile, dial: DialId, at: Ms) -> bool {
    p.moves.iter().any(|m| {
        m.dial == dial && matches!(m.source, MoveSource::Hand | MoveSource::Tune) && at.saturating_sub(m.at) < HAND_WINS
    })
}

/// Moves the dials from one finished session: each dial with a signal goes `RATE` of the way toward its target,
/// rounded, at most `CAP`, nothing under `MIN_STEP`, nothing on a dial the learner holds, and only toward the side the
/// evidence points to (a dial already past the target on that side stays). One `Session` move each, with its why.
pub fn learn(p: &mut LearningProfile, s: &Session, at: Ms) -> Vec<DialMove> {
    let mut moved = Vec::new();
    for sig in signals(s) {
        if held_by_learner(p, sig.dial, at) {
            continue;
        }
        let now = get(&p.dials, sig.dial);
        let gap = sig.target - f64::from(now);
        // evidence pulls a dial toward the side it points to, never back toward the middle past where it already is
        if gap * (sig.target - 50.0) <= 0.0 {
            continue;
        }
        let step = (RATE * gap).round().clamp(-f64::from(CAP), f64::from(CAP)) as i16;
        if step.unsigned_abs() < u16::from(MIN_STEP) {
            continue;
        }
        let mut to = p.dials;
        set(&mut to, sig.dial, (i16::from(now) + step).clamp(0, 100) as u8);
        let by = By { source: MoveSource::Session, why: &sig.why, chat_id: Some(s.chat_id) };
        moved.extend(turn(p, to, by, at));
    }
    moved
}

#[cfg(test)]
mod tests;
