//! The room itself, as the host keeps it: who is in it, the shared timer, the chat strip and the quiz duel. Pure
//! state: the time, new ids and randomness come in from outside, so the tests drive it step by step.

use std::collections::{HashMap, VecDeque};
use std::net::IpAddr;

use contract::*;

/// The host and up to three friends.
pub const MAX_MEMBERS: usize = 4;
/// Messages kept in the chat strip.
pub const CHAT_KEEP: usize = 50;
/// Characters in one message.
pub const SAY_MAX: usize = 280;
pub const DEFAULT_MINUTES: u16 = 25;
/// Questions in a duel.
pub const DUEL_SIZE: usize = 5;
/// Wrong codes one address may send in a minute; after that it is refused without looking.
pub const FAILS_PER_MINUTE: usize = 5;
/// Wrong codes in all before the room stops letting anyone new in.
pub const FAILS_TOTAL: u32 = 50;
/// Letters of a room code: no 0/O or 1/I to misread. 32 of them, so a random byte's low five bits pick one evenly.
pub const CODE_ALPHABET: &[u8; 32] = b"ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
pub const CODE_LEN: usize = 8;
const NAME_MAX: usize = 40;
const COURSE_MAX: usize = 80;
const MINUTE: Ms = 60_000;

/// Why a request to the room was turned away.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Refusal {
    WrongCode,
    /// Too many wrong codes from this address in the last minute.
    TooMany,
    Full,
    /// Too many wrong codes in all: nobody new gets in.
    Locked,
    Ended,
    /// Not (or no longer) a member.
    NotMember,
    /// Only the host may do that.
    NotHost,
    Bad(String),
}

impl Refusal {
    pub fn message(&self) -> String {
        match self {
            Refusal::WrongCode => "That code isn’t right. Check it with whoever started the room.".into(),
            Refusal::TooMany => "Too many wrong codes. Wait a minute and try again.".into(),
            Refusal::Full => format!("The room is full: {MAX_MEMBERS} people at most."),
            Refusal::Locked => "The room stopped letting people in after too many wrong codes.".into(),
            Refusal::Ended => "The room has ended.".into(),
            Refusal::NotMember => "You’re not in this room any more.".into(),
            Refusal::NotHost => "Only the person who started the room can do that.".into(),
            Refusal::Bad(m) => m.clone(),
        }
    }
}

/// Small, fast, seedable randomness for shuffles (not for secrets: those come from the OS).
#[derive(Debug, Clone)]
pub struct Rng(u64);

impl Rng {
    #[cfg(test)]
    pub fn seeded(seed: u64) -> Rng {
        Rng(seed)
    }

    /// Seeded from the OS.
    pub fn fresh() -> Rng {
        let mut b = [0u8; 8];
        let _ = getrandom::fill(&mut b);
        Rng(u64::from_le_bytes(b))
    }

    /// splitmix64.
    fn next(&mut self) -> u64 {
        self.0 = self.0.wrapping_add(0x9E37_79B9_7F4A_7C15);
        let mut z = self.0;
        z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        z ^ (z >> 31)
    }

    /// In `0..n` (`n` > 0).
    pub fn below(&mut self, n: usize) -> usize {
        (self.next() % n as u64) as usize
    }

    pub fn shuffle<T>(&mut self, v: &mut [T]) {
        for i in (1..v.len()).rev() {
            v.swap(i, self.below(i + 1));
        }
    }
}

/// Equal without an early exit, so the time taken says nothing about how much of a guess was right.
pub fn same_secret(a: &str, b: &str) -> bool {
    let (a, b) = (a.as_bytes(), b.as_bytes());
    if a.len() != b.len() {
        return false;
    }
    std::hint::black_box(a.iter().zip(b).fold(0u8, |acc, (x, y)| acc | (x ^ y))) == 0
}

/// A code as typed: case and dashes or spaces don't matter.
pub fn normal_code(s: &str) -> String {
    s.chars().filter(|c| !matches!(c, '-' | ' ')).flat_map(char::to_uppercase).collect()
}

pub fn valid_code(s: &str) -> bool {
    s.len() == CODE_LEN && s.bytes().all(|b| CODE_ALPHABET.contains(&b))
}

/// One multiple-choice question with its answer (the index of the right choice).
#[derive(Debug, Clone, PartialEq)]
pub struct DuelItem {
    pub kind: QuestionKind,
    pub prompt: String,
    pub choices: Vec<String>,
    pub answer: u16,
}

#[derive(Debug, Clone)]
struct Member {
    id: Id,
    token: String,
    name: String,
    picture: String,
    host: bool,
    /// Open event streams.
    streams: u32,
    done: u32,
    total: u32,
    course: String,
}

/// The shared timer: time left is `left_ms`, less the time since `running_since` while it runs.
#[derive(Debug, Clone, PartialEq)]
pub struct Timer {
    pub minutes: u16,
    pub left_ms: Ms,
    pub running_since: Option<Ms>,
    /// It has run at all (it starts by itself when the first friend joins).
    pub started: bool,
}

impl Timer {
    pub fn new(minutes: u16) -> Timer {
        Timer { minutes, left_ms: Ms::from(minutes) * MINUTE, running_since: None, started: false }
    }

    pub fn left(&self, now: Ms) -> Ms {
        match self.running_since {
            Some(t) => (self.left_ms - (now - t).max(0)).max(0),
            None => self.left_ms,
        }
    }

    /// Runs on from where it paused; at zero, from the top.
    pub fn start(&mut self, now: Ms) {
        if self.left(now) == 0 {
            self.restart(None, now);
        } else if self.running_since.is_none() {
            self.running_since = Some(now);
            self.started = true;
        }
    }

    pub fn pause(&mut self, now: Ms) {
        if self.running_since.is_some() {
            self.left_ms = self.left(now);
            self.running_since = None;
        }
    }

    /// From the top, `minutes` long when given (1 to 180), else as long as before.
    pub fn restart(&mut self, minutes: Option<u16>, now: Ms) {
        if let Some(m) = minutes {
            self.minutes = m.clamp(1, 180);
        }
        self.left_ms = Ms::from(self.minutes) * MINUTE;
        self.running_since = Some(now);
        self.started = true;
    }

    fn view(&self) -> RoomTimer {
        RoomTimer { minutes: self.minutes, left_ms: self.left_ms, running_since: self.running_since }
    }
}

#[derive(Debug, Clone)]
struct Duel {
    round: u32,
    title: String,
    pool: Vec<DuelItem>,
    /// Which of the pool this round asks, in order.
    used: Vec<usize>,
    questions: Vec<DuelItem>,
    /// Everyone playing (members when it started, less anyone who left) and their picks so far.
    players: Vec<(Id, Vec<Option<u16>>)>,
}

impl Duel {
    fn finished(&self) -> bool {
        self.players.iter().all(|(_, picks)| picks.iter().all(Option::is_some))
    }
}

/// The room as the host keeps it.
#[derive(Debug)]
pub struct RoomState {
    secret: String,
    course_id: Id,
    course_title: String,
    members: Vec<Member>,
    pub timer: Timer,
    chat: VecDeque<RoomMessage>,
    duel: Option<Duel>,
    fails: HashMap<IpAddr, Vec<Ms>>,
    fails_total: u32,
    last_activity: Ms,
    ended: bool,
}

/// Someone new: their id and the token they show with every request after joining.
pub struct NewMember {
    pub id: Id,
    pub token: String,
    pub name: String,
    pub picture: String,
}

fn clip(s: &str, max: usize) -> String {
    s.trim().chars().take(max).collect::<String>().trim().to_owned()
}

/// Names come from another computer: trimmed, one line, at most 40 characters, "Friend" when empty.
fn clean_name(s: &str) -> String {
    let one_line: String = s.chars().map(|c| if c.is_control() { ' ' } else { c }).collect();
    let n = clip(&one_line, NAME_MAX);
    if n.is_empty() { "Friend".into() } else { n }
}

/// Only an https photo anyone can load; anything else becomes initials.
fn clean_picture(s: &str) -> String {
    let s = s.trim();
    if s.starts_with("https://") && s.len() <= 500 && !s.chars().any(char::is_whitespace) {
        s.into()
    } else {
        String::new()
    }
}

impl RoomState {
    pub fn new(secret: String, course_id: Id, course_title: String, host: NewMember, now: Ms) -> RoomState {
        RoomState {
            secret,
            course_id,
            course_title,
            members: vec![Member {
                id: host.id,
                token: host.token,
                name: clean_name(&host.name),
                picture: clean_picture(&host.picture),
                host: true,
                streams: 1,
                done: 0,
                total: 0,
                course: String::new(),
            }],
            timer: Timer::new(DEFAULT_MINUTES),
            chat: VecDeque::new(),
            duel: None,
            fails: HashMap::new(),
            fails_total: 0,
            last_activity: now,
            ended: false,
        }
    }

    pub fn ended(&self) -> bool {
        self.ended
    }

    pub fn end(&mut self) {
        self.ended = true;
    }

    pub fn idle_since(&self) -> Ms {
        self.last_activity
    }

    pub fn host_id(&self) -> &str {
        &self.members[0].id
    }

    #[cfg(test)]
    pub fn members(&self) -> usize {
        self.members.len()
    }

    pub fn is_member(&self, id: &str) -> bool {
        self.members.iter().any(|m| m.id == id)
    }

    /// The code, with the per-address limit checked first and wrong guesses counted.
    fn admit(&mut self, from: IpAddr, code: &str, now: Ms) -> Result<(), Refusal> {
        let recent = self.fails.entry(from).or_default();
        recent.retain(|t| now - t < MINUTE);
        if recent.len() >= FAILS_PER_MINUTE {
            return Err(Refusal::TooMany);
        }
        if !same_secret(&normal_code(code), &self.secret) {
            recent.push(now);
            self.fails_total += 1;
            return Err(Refusal::WrongCode);
        }
        Ok(())
    }

    pub fn join(&mut self, from: IpAddr, code: &str, who: NewMember, now: Ms) -> Result<Id, Refusal> {
        self.admit(from, code, now)?;
        if self.ended {
            return Err(Refusal::Ended);
        }
        if self.fails_total >= FAILS_TOTAL {
            return Err(Refusal::Locked);
        }
        if self.members.len() >= MAX_MEMBERS {
            return Err(Refusal::Full);
        }
        let id = who.id.clone();
        self.members.push(Member {
            id: who.id,
            token: who.token,
            name: clean_name(&who.name),
            picture: clean_picture(&who.picture),
            host: false,
            streams: 0,
            done: 0,
            total: 0,
            course: String::new(),
        });
        // the first friend in starts the clock for both
        if !self.timer.started {
            self.timer.start(now);
        }
        self.last_activity = now;
        Ok(id)
    }

    /// Who is asking: the room code and their own token, both checked in constant time.
    pub fn member(&mut self, from: IpAddr, code: &str, token: &str, now: Ms) -> Result<Id, Refusal> {
        self.admit(from, code, now)?;
        if self.ended {
            return Err(Refusal::Ended);
        }
        // every token is compared, so the time taken doesn't say which member's (if any) was close
        let mut found = None;
        for m in &self.members {
            if same_secret(&m.token, token) && found.is_none() {
                found = Some(m.id.clone());
            }
        }
        let id = found.ok_or(Refusal::NotMember)?;
        self.last_activity = now;
        Ok(id)
    }

    fn get(&mut self, id: &str) -> Result<&mut Member, Refusal> {
        self.members.iter_mut().find(|m| m.id == id).ok_or(Refusal::NotMember)
    }

    fn live(&self) -> Result<(), Refusal> {
        if self.ended { Err(Refusal::Ended) } else { Ok(()) }
    }

    /// A stream opened (`true`) or closed: whether they're shown as here.
    pub fn connected(&mut self, id: &str, open: bool) {
        if let Ok(m) = self.get(id) {
            m.streams = if open { m.streams + 1 } else { m.streams.saturating_sub(1) };
        }
    }

    /// A friend leaves; out of any duel too. The host leaving ends the room instead (the caller's job).
    pub fn leave(&mut self, id: &str, now: Ms) -> Result<(), Refusal> {
        let at = self.members.iter().position(|m| m.id == id).ok_or(Refusal::NotMember)?;
        if self.members[at].host {
            return Err(Refusal::Bad("The host ends the room instead.".into()));
        }
        self.members.remove(at);
        if let Some(d) = &mut self.duel {
            d.players.retain(|(p, _)| p != id);
        }
        self.last_activity = now;
        Ok(())
    }

    pub fn progress(&mut self, id: &str, p: &RoomProgress, now: Ms) -> Result<(), Refusal> {
        self.live()?;
        let m = self.get(id)?;
        m.total = p.total;
        m.done = p.done.min(p.total);
        m.course = clip(&p.course, COURSE_MAX);
        self.last_activity = now;
        Ok(())
    }

    pub fn say(&mut self, id: &str, text: &str, message_id: Id, now: Ms) -> Result<(), Refusal> {
        self.live()?;
        let text = text.trim();
        if text.is_empty() {
            return Err(Refusal::Bad("Say something first.".into()));
        }
        if text.chars().count() > SAY_MAX {
            return Err(Refusal::Bad(format!("Keep it under {SAY_MAX} characters.")));
        }
        let name = self.get(id)?.name.clone();
        self.chat.push_back(RoomMessage { id: message_id, from: id.into(), name, text: text.into(), at: now });
        while self.chat.len() > CHAT_KEEP {
            self.chat.pop_front();
        }
        self.last_activity = now;
        Ok(())
    }

    pub fn change_timer(&mut self, by: &str, change: &RoomTimerChange, now: Ms) -> Result<(), Refusal> {
        self.live()?;
        if by != self.host_id() {
            return Err(Refusal::NotHost);
        }
        match change.action {
            TimerAction::Start => self.timer.start(now),
            TimerAction::Pause => self.timer.pause(now),
            TimerAction::Restart => self.timer.restart(change.minutes, now),
        }
        self.last_activity = now;
        Ok(())
    }

    /// Five questions from `pool` for everyone in the room. `title` names where they're from.
    pub fn start_duel(
        &mut self,
        by: &str,
        title: String,
        pool: Vec<DuelItem>,
        rng: &mut Rng,
        now: Ms,
    ) -> Result<(), Refusal> {
        self.live()?;
        if by != self.host_id() {
            return Err(Refusal::NotHost);
        }
        if self.members.len() < 2 {
            return Err(Refusal::Bad("A duel needs a friend in the room. Share the invite first.".into()));
        }
        if pool.len() < DUEL_SIZE {
            return Err(Refusal::Bad(format!(
                "A duel needs {DUEL_SIZE} multiple-choice questions; there are {}.",
                pool.len()
            )));
        }
        let round = self.duel.as_ref().map_or(1, |d| d.round + 1);
        let before = self.duel.as_ref().filter(|d| d.pool == pool).map(|d| d.used.clone()).unwrap_or_default();
        self.duel = Some(deal(round, title, pool, &before, &self.members, rng));
        self.last_activity = now;
        Ok(())
    }

    /// The same source again, five new questions where the pool has them.
    pub fn rematch(&mut self, by: &str, rng: &mut Rng, now: Ms) -> Result<(), Refusal> {
        let d = self.duel.as_ref().ok_or_else(|| Refusal::Bad("There’s no duel to play again.".into()))?;
        let (title, pool) = (d.title.clone(), d.pool.clone());
        self.start_duel(by, title, pool, rng, now)
    }

    pub fn answer(&mut self, id: &str, a: &DuelAnswer, now: Ms) -> Result<(), Refusal> {
        self.live()?;
        let d = self.duel.as_mut().ok_or_else(|| Refusal::Bad("There’s no duel going on.".into()))?;
        if a.round != d.round {
            return Err(Refusal::Bad("That duel is over; a new one has started.".into()));
        }
        let q = d.questions.get(a.index as usize).ok_or_else(|| Refusal::Bad("There’s no such question.".into()))?;
        if a.choice as usize >= q.choices.len() {
            return Err(Refusal::Bad("There’s no such choice.".into()));
        }
        let (_, picks) = d
            .players
            .iter_mut()
            .find(|(p, _)| p == id)
            .ok_or_else(|| Refusal::Bad("You joined after this duel started; you’re in the next one.".into()))?;
        match picks[a.index as usize] {
            None => picks[a.index as usize] = Some(a.choice),
            Some(c) if c == a.choice => {}
            Some(_) => return Err(Refusal::Bad("You already answered that one.".into())),
        }
        self.last_activity = now;
        Ok(())
    }

    /// The room as member `me` sees it.
    pub fn view(&self, me: &str, now: Ms) -> RoomView {
        let names: HashMap<&str, &str> = self.members.iter().map(|m| (m.id.as_str(), m.name.as_str())).collect();
        RoomView {
            course_id: self.course_id.clone(),
            course_title: self.course_title.clone(),
            me: me.into(),
            members: self
                .members
                .iter()
                .map(|m| RoomMember {
                    id: m.id.clone(),
                    name: m.name.clone(),
                    picture: m.picture.clone(),
                    host: m.host,
                    online: m.host || m.streams > 0,
                    done: m.done,
                    total: m.total,
                    course: m.course.clone(),
                })
                .collect(),
            timer: self.timer.view(),
            chat: self.chat.iter().cloned().collect(),
            duel: self.duel.as_ref().map(|d| {
                let finished = d.finished();
                DuelView {
                    round: d.round,
                    title: d.title.clone(),
                    questions: d
                        .questions
                        .iter()
                        .map(|q| DuelQuestion {
                            kind: q.kind,
                            prompt: q.prompt.clone(),
                            choices: q.choices.clone(),
                            answer: finished.then_some(q.answer),
                        })
                        .collect(),
                    players: d
                        .players
                        .iter()
                        .map(|(p, picks)| {
                            let marks: Vec<bool> =
                                picks.iter().zip(&d.questions).map(|(c, q)| *c == Some(q.answer)).collect();
                            DuelPlayer {
                                member: p.clone(),
                                name: names.get(p.as_str()).copied().unwrap_or("Friend").into(),
                                answered: picks.iter().filter(|c| c.is_some()).count() as u8,
                                picks: if finished || p == me { picks.clone() } else { Vec::new() },
                                score: finished.then(|| marks.iter().filter(|m| **m).count() as u8),
                                marks: if finished { marks } else { Vec::new() },
                            }
                        })
                        .collect(),
                    finished,
                }
            }),
            ended: self.ended,
            at: now,
        }
    }
}

/// Picks five: questions the last round didn't ask first, then the rest, each set shuffled; multiple choice gets its
/// choices shuffled too (true/false keeps its order).
fn deal(round: u32, title: String, pool: Vec<DuelItem>, before: &[usize], members: &[Member], rng: &mut Rng) -> Duel {
    let (mut fresh, mut again): (Vec<usize>, Vec<usize>) = (0..pool.len()).partition(|i| !before.contains(i));
    rng.shuffle(&mut fresh);
    rng.shuffle(&mut again);
    let used: Vec<usize> = fresh.into_iter().chain(again).take(DUEL_SIZE).collect();
    let questions = used
        .iter()
        .map(|&i| {
            let mut q = pool[i].clone();
            if q.kind == QuestionKind::Mcq {
                let mut order: Vec<usize> = (0..q.choices.len()).collect();
                rng.shuffle(&mut order);
                q.choices = order.iter().map(|&k| pool[i].choices[k].clone()).collect();
                q.answer = order.iter().position(|&k| k == pool[i].answer as usize).unwrap_or(0) as u16;
            }
            q
        })
        .collect();
    Duel {
        round,
        title,
        pool,
        used,
        questions,
        players: members.iter().map(|m| (m.id.clone(), vec![None; DUEL_SIZE])).collect(),
    }
}

/// A quiz's multiple-choice and true/false questions whose answer is a choice.
pub fn quiz_pool(questions: &[Question]) -> Vec<DuelItem> {
    questions
        .iter()
        .filter(|q| matches!(q.kind, QuestionKind::Mcq | QuestionKind::TrueFalse) && q.choices.len() >= 2)
        .filter_map(|q| {
            let answer: u16 = q.answer.trim().parse().ok()?;
            ((answer as usize) < q.choices.len()).then(|| DuelItem {
                kind: q.kind,
                prompt: q.prompt.clone(),
                choices: q.choices.clone(),
                answer,
            })
        })
        .collect()
}

/// Longest card answer that still reads as a choice.
const CHOICE_MAX: usize = 160;

/// Question-and-answer cards as four-choice questions: the card's answer and three other cards' answers (from the
/// same unit first). `None` when the cards can't make five such questions.
pub fn card_pool(cards: &[Card], rng: &mut Rng) -> Option<Vec<DuelItem>> {
    let usable: Vec<&Card> = cards
        .iter()
        .filter(|c| {
            c.kind == CardKind::Basic
                && !c.suspended
                && !c.front.trim().is_empty()
                && !c.back.trim().is_empty()
                && c.back.chars().count() <= CHOICE_MAX
        })
        .collect();
    let key = |s: &str| s.trim().to_lowercase();
    // one card per distinct answer: two cards answering the same would make two right choices
    let mut seen = std::collections::HashSet::new();
    let distinct: Vec<&Card> = usable.into_iter().filter(|c| seen.insert(key(&c.back))).collect();
    if distinct.len() < DUEL_SIZE.max(4) {
        return None;
    }
    let items = distinct
        .iter()
        .map(|c| {
            let mut others: Vec<&&Card> = distinct.iter().filter(|o| o.id != c.id).collect();
            rng.shuffle(&mut others);
            others.sort_by_key(|o| o.unit_id != c.unit_id);
            let mut choices = vec![c.back.trim().to_owned()];
            choices.extend(others.iter().take(3).map(|o| o.back.trim().to_owned()));
            DuelItem { kind: QuestionKind::Mcq, prompt: c.front.trim().to_owned(), choices, answer: 0 }
        })
        .collect();
    Some(items)
}
