//! The room on its own (joining, limits, codes, the timer, the chat strip, duels and rematches), the pieces between
//! servers (invites, addresses, the event stream), and two real servers in one room.

use std::net::{IpAddr, Ipv4Addr};
use std::sync::Arc;

use tokio::sync::broadcast;
use tokio_util::sync::CancellationToken;

use super::room::*;
use super::*;
use crate::agent::Agents;
use crate::app::AppRef;
use crate::db::Db;
use crate::share::Imports;
use crate::share_client::ShareClient;

const CODE: &str = "ABCD2345";
const T0: Ms = 1_000_000;
const MIN: Ms = 60_000;

fn ip(last: u8) -> IpAddr {
    IpAddr::V4(Ipv4Addr::new(192, 168, 1, last))
}

fn member(id: &str, name: &str) -> NewMember {
    NewMember { id: id.into(), token: format!("tok-{id}"), name: name.into(), picture: String::new() }
}

fn room() -> RoomState {
    RoomState::new(CODE.into(), "c1".into(), "C++".into(), member("h", "Ann Lee"), T0)
}

fn with_guest() -> RoomState {
    let mut r = room();
    r.join(ip(2), CODE, member("g", "Marcus"), T0).expect("join");
    r
}

fn mcq(prompt: &str, answer: u16) -> DuelItem {
    DuelItem {
        kind: QuestionKind::Mcq,
        prompt: prompt.into(),
        choices: vec!["a".into(), "b".into(), "c".into(), "d".into()],
        answer,
    }
}

fn pool(n: usize) -> Vec<DuelItem> {
    (0..n).map(|i| mcq(&format!("q{i}"), (i % 4) as u16)).collect()
}

#[test]
fn codes_are_compared_whole_and_typed_loosely() {
    assert!(same_secret("ABCD2345", "ABCD2345"));
    assert!(!same_secret("ABCD2345", "ABCD2346"));
    assert!(!same_secret("ABCD2345", "ABCD234"));
    assert_eq!(normal_code("abcd-2345"), "ABCD2345");
    assert_eq!(normal_code(" ab cd 23 45 "), "ABCD2345");
    assert!(valid_code("ABCD2345"));
    for bad in ["ABCD234", "ABCD23450", "ABCD2340", "ABCDI345", "ABCD234!"] {
        assert!(!valid_code(bad), "{bad}");
    }
    let c = code();
    assert!(valid_code(&c), "{c}");
    assert_ne!(code(), c, "random each time");
    assert_eq!(token().len(), 32);
}

#[test]
fn joining_takes_the_right_code_and_starts_the_clock() {
    let mut r = room();
    assert!(!r.timer.started);
    assert_eq!(r.join(ip(2), "WRONG234", member("x", "X"), T0), Err(Refusal::WrongCode));
    assert_eq!(r.members(), 1);
    assert_eq!(r.join(ip(2), "abcd-2345", member("g", "  Marcus\n "), T0 + 5).as_deref(), Ok("g"));
    let v = r.view("g", T0 + 5);
    assert_eq!(v.me, "g");
    assert_eq!(v.members.len(), 2);
    assert!(v.members[0].host && !v.members[1].host);
    assert_eq!(v.members[1].name, "Marcus");
    assert!(!v.members[1].online, "here once their stream opens");
    assert_eq!((v.timer.minutes, v.timer.left_ms, v.timer.running_since), (25, 25 * MIN, Some(T0 + 5)));
    r.connected("g", true);
    assert!(r.view("h", T0).members[1].online);
    r.connected("g", false);
    assert!(!r.view("h", T0).members[1].online);
}

#[test]
fn a_blank_name_is_friend_and_only_https_photos_pass() {
    let mut r = room();
    let mut who = member("g", "   ");
    who.picture = "javascript:alert(1)".into();
    r.join(ip(2), CODE, who, T0).expect("join");
    let mut who = member("k", &"x".repeat(100));
    who.picture = "https://lh3.googleusercontent.com/a/photo".into();
    r.join(ip(3), CODE, who, T0).expect("join");
    let v = r.view("h", T0);
    assert_eq!((v.members[1].name.as_str(), v.members[1].picture.as_str()), ("Friend", ""));
    assert_eq!(v.members[2].name.chars().count(), 40);
    assert_eq!(v.members[2].picture, "https://lh3.googleusercontent.com/a/photo");
}

#[test]
fn four_people_at_most() {
    let mut r = room();
    for (i, id) in ["a", "b", "c"].into_iter().enumerate() {
        r.join(ip(10 + i as u8), CODE, member(id, id), T0).expect("join");
    }
    assert_eq!(r.join(ip(20), CODE, member("d", "d"), T0), Err(Refusal::Full));
    r.leave("b", T0).expect("leave");
    assert!(r.join(ip(20), CODE, member("d", "d"), T0).is_ok(), "a seat came free");
}

#[test]
fn wrong_codes_are_rate_limited_per_address_and_lock_the_door_in_all() {
    let mut r = room();
    for _ in 0..FAILS_PER_MINUTE {
        assert_eq!(r.join(ip(9), "WRONG234", member("x", "x"), T0), Err(Refusal::WrongCode));
    }
    // even the right code waits out the minute from that address
    assert_eq!(r.join(ip(9), CODE, member("x", "x"), T0 + 1000), Err(Refusal::TooMany));
    assert!(r.join(ip(9), CODE, member("x", "x"), T0 + MIN + 1).is_ok(), "a minute later");
    // spread over many addresses, enough wrong codes shut the door on everyone new
    let mut r = room();
    for i in 0..FAILS_TOTAL {
        let from = IpAddr::V4(Ipv4Addr::new(10, 0, (i / 250) as u8, (i % 250) as u8));
        assert_eq!(r.join(from, "WRONG234", member("x", "x"), T0), Err(Refusal::WrongCode));
    }
    assert_eq!(r.join(ip(2), CODE, member("g", "g"), T0), Err(Refusal::Locked));
}

#[test]
fn members_show_the_code_and_their_own_token() {
    let mut r = with_guest();
    assert_eq!(r.member(ip(2), CODE, "tok-g", T0).as_deref(), Ok("g"));
    assert_eq!(r.member(ip(2), CODE, "tok-h", T0).as_deref(), Ok("h"));
    assert_eq!(r.member(ip(2), CODE, "tok-nobody", T0), Err(Refusal::NotMember));
    assert_eq!(r.member(ip(2), "WRONG234", "tok-g", T0), Err(Refusal::WrongCode));
    assert_eq!(r.member(ip(2), CODE, "", T0), Err(Refusal::NotMember));
    r.leave("g", T0).expect("leave");
    assert_eq!(r.member(ip(2), CODE, "tok-g", T0), Err(Refusal::NotMember), "gone");
    assert!(r.leave("h", T0).is_err(), "the host ends the room instead");
    r.end();
    assert_eq!(r.member(ip(2), CODE, "tok-h", T0), Err(Refusal::Ended));
    assert_eq!(r.join(ip(3), CODE, member("k", "k"), T0), Err(Refusal::Ended));
}

#[test]
fn the_timer_runs_pauses_and_restarts_from_the_hosts_clock() {
    let mut t = Timer::new(25);
    assert_eq!(t.left(T0), 25 * MIN);
    t.start(T0);
    assert_eq!(t.left(T0 + 6 * MIN), 19 * MIN);
    t.pause(T0 + 6 * MIN);
    assert_eq!((t.left(T0 + 60 * MIN), t.running_since), (19 * MIN, None), "paused: no time passes");
    t.start(T0 + 10 * MIN);
    assert_eq!(t.left(T0 + 11 * MIN), 18 * MIN);
    assert_eq!(t.left(T0 + 99 * MIN), 0, "never below zero");
    t.start(T0 + 99 * MIN);
    assert_eq!(t.left(T0 + 99 * MIN), 25 * MIN, "start at zero goes from the top");
    t.restart(Some(50), T0);
    assert_eq!((t.minutes, t.left(T0 + MIN)), (50, 49 * MIN));
    t.restart(Some(0), T0);
    assert_eq!(t.minutes, 1, "at least a minute");
    t.restart(Some(999), T0);
    assert_eq!(t.minutes, 180);

    let mut r = with_guest();
    let pause = RoomTimerChange { action: TimerAction::Pause, minutes: None };
    assert_eq!(r.change_timer("g", &pause, T0), Err(Refusal::NotHost));
    r.change_timer("h", &pause, T0 + MIN).expect("pause");
    let v = r.view("g", T0 + 5 * MIN);
    assert_eq!((v.timer.left_ms, v.timer.running_since), (24 * MIN, None));
    r.change_timer("h", &RoomTimerChange { action: TimerAction::Restart, minutes: Some(30) }, T0 + 2 * MIN)
        .expect("restart");
    let v = r.view("g", T0 + 2 * MIN);
    assert_eq!((v.timer.minutes, v.timer.left_ms, v.timer.running_since), (30, 30 * MIN, Some(T0 + 2 * MIN)));
}

#[test]
fn a_guest_shifts_the_hosts_times_into_its_own_clock() {
    let mut r = with_guest();
    r.say("h", "hi", "m1".into(), T0 + 10).expect("say");
    let mut v = r.view("g", T0 + 20);
    shift(&mut v, 5_000);
    assert_eq!((v.at, v.timer.running_since, v.chat[0].at), (T0 + 5_020, Some(T0 + 5_000), T0 + 5_010));
}

#[test]
fn progress_and_the_chat_strip() {
    let mut r = with_guest();
    r.progress("g", &RoomProgress { done: 40, total: 30, course: "  C++ ".into() }, T0).expect("progress");
    let m = &r.view("h", T0).members[1];
    assert_eq!((m.done, m.total, m.course.as_str()), (30, 30, "C++"), "never past the total");
    assert!(r.say("g", "   ", "m0".into(), T0).is_err());
    assert!(r.say("g", &"x".repeat(SAY_MAX + 1), "m0".into(), T0).is_err());
    assert!(r.say("nobody", "hi", "m0".into(), T0).is_err());
    for i in 0..CHAT_KEEP + 5 {
        r.say(if i % 2 == 0 { "h" } else { "g" }, &format!(" m{i} "), format!("id{i}"), T0 + i as Ms).expect("say");
    }
    let chat = r.view("g", T0).chat;
    assert_eq!(chat.len(), CHAT_KEEP);
    assert_eq!(chat[0].text, "m5", "the oldest go");
    assert_eq!((chat.last().unwrap().name.as_str(), chat.last().unwrap().from.as_str()), ("Ann Lee", "h"));
}

#[test]
fn activity_keeps_the_room_from_going_idle() {
    let mut r = with_guest();
    assert_eq!(r.idle_since(), T0);
    r.say("g", "still here", "m".into(), T0 + 50 * MIN).expect("say");
    assert_eq!(r.idle_since(), T0 + 50 * MIN);
    // a wrong code is not activity
    let _ = r.member(ip(7), "WRONG234", "x", T0 + 90 * MIN);
    assert_eq!(r.idle_since(), T0 + 50 * MIN);
}

#[test]
fn a_duel_needs_a_friend_five_questions_and_the_host() {
    let mut rng = Rng::seeded(7);
    let mut r = room();
    assert!(
        matches!(r.start_duel("h", "Q".into(), pool(5), &mut rng, T0), Err(Refusal::Bad(m)) if m.contains("friend"))
    );
    r.join(ip(2), CODE, member("g", "Marcus"), T0).expect("join");
    assert!(
        matches!(r.start_duel("h", "Q".into(), pool(4), &mut rng, T0), Err(Refusal::Bad(m)) if m.contains("there are 4"))
    );
    assert_eq!(r.start_duel("g", "Q".into(), pool(5), &mut rng, T0), Err(Refusal::NotHost));
    r.start_duel("h", "Pointers".into(), pool(8), &mut rng, T0).expect("duel");
    let d = r.view("g", T0).duel.expect("duel");
    assert_eq!(
        (d.round, d.title.as_str(), d.questions.len(), d.players.len(), d.finished),
        (1, "Pointers", 5, 2, false)
    );
    assert!(d.questions.iter().all(|q| q.answer.is_none() && q.choices.len() == 4), "no answers before the end");
}

/// Plays a whole duel: `h` gets every question right, `g` the first three; nobody sees anything until both finish.
#[test]
fn the_duel_is_graded_by_choice_index_and_revealed_when_everyone_finishes() {
    let mut rng = Rng::seeded(3);
    let mut r = with_guest();
    let items: Vec<DuelItem> = (0..5).map(|i| mcq(&format!("q{i}"), 2)).collect();
    r.start_duel("h", "Five".into(), items, &mut rng, T0).expect("duel");
    // the right choice is still "c" after the shuffle
    let d = r.view("h", T0).duel.expect("duel");
    let answers: Vec<u16> =
        d.questions.iter().map(|q| q.choices.iter().position(|c| c == "c").unwrap() as u16).collect();
    let ans = |i: usize, choice: u16| DuelAnswer { round: 1, index: i as u8, choice };
    for (i, a) in answers.iter().enumerate() {
        r.answer("h", &ans(i, *a), T0).expect("host answers");
    }
    let d = r.view("h", T0).duel.expect("duel");
    assert!(!d.finished);
    assert_eq!(d.players[0].picks.len(), 5, "your own picks");
    assert!(d.players[1].picks.is_empty() && d.players[1].marks.is_empty() && d.players[1].score.is_none());
    let g = r.view("g", T0).duel.expect("duel");
    assert!(g.players[0].picks.is_empty(), "the guest doesn't see the host's picks yet");
    assert_eq!(g.players[0].answered, 5);

    assert!(r.answer("g", &ans(5, 0), T0).is_err(), "no such question");
    assert!(r.answer("g", &ans(0, 4), T0).is_err(), "no such choice");
    assert!(r.answer("g", &DuelAnswer { round: 2, index: 0, choice: 0 }, T0).is_err(), "another round");
    for (i, a) in answers.iter().enumerate() {
        let pick = if i < 3 { *a } else { (*a + 1) % 4 };
        r.answer("g", &ans(i, pick), T0).expect("guest answers");
    }
    assert!(r.answer("g", &ans(0, answers[0]), T0).is_ok(), "the same pick again is fine");
    assert!(r.answer("g", &ans(4, answers[4]), T0).is_err(), "but not a change");

    let d = r.view("g", T0).duel.expect("duel");
    assert!(d.finished);
    assert_eq!(d.questions.iter().map(|q| q.answer.unwrap()).collect::<Vec<_>>(), answers);
    assert_eq!((d.players[0].score, d.players[1].score), (Some(5), Some(3)));
    assert_eq!(d.players[1].marks, vec![true, true, true, false, false]);
    assert_eq!(d.players[0].picks.len(), 5, "everyone's picks once finished");
}

#[test]
fn someone_leaving_mid_duel_doesnt_hold_it_up_and_latecomers_wait() {
    let mut rng = Rng::seeded(1);
    let mut r = with_guest();
    r.join(ip(3), CODE, member("k", "Kai"), T0).expect("join");
    r.start_duel("h", "Q".into(), pool(5), &mut rng, T0).expect("duel");
    r.join(ip(4), CODE, member("late", "Late"), T0).expect("join");
    assert!(
        matches!(r.answer("late", &DuelAnswer { round: 1, index: 0, choice: 0 }, T0), Err(Refusal::Bad(m)) if m.contains("next one"))
    );
    for who in ["h", "g"] {
        for i in 0..5 {
            r.answer(who, &DuelAnswer { round: 1, index: i, choice: 0 }, T0).expect("answer");
        }
    }
    assert!(!r.view("h", T0).duel.unwrap().finished, "Kai is still playing");
    r.leave("k", T0).expect("leave");
    let d = r.view("h", T0).duel.unwrap();
    assert!(d.finished);
    assert_eq!(d.players.len(), 2);
}

#[test]
fn a_rematch_is_five_new_questions_from_the_same_source() {
    let mut rng = Rng::seeded(11);
    let mut r = with_guest();
    assert!(r.rematch("h", &mut rng, T0).is_err(), "nothing to play again");
    r.start_duel("h", "Q".into(), pool(10), &mut rng, T0).expect("duel");
    let first: Vec<String> = r.view("h", T0).duel.unwrap().questions.into_iter().map(|q| q.prompt).collect();
    r.answer("h", &DuelAnswer { round: 1, index: 0, choice: 0 }, T0).expect("answer");
    assert_eq!(r.rematch("g", &mut rng, T0), Err(Refusal::NotHost));
    r.rematch("h", &mut rng, T0).expect("rematch");
    let d = r.view("h", T0).duel.unwrap();
    assert_eq!((d.round, d.title.as_str()), (2, "Q"));
    let second: Vec<String> = d.questions.iter().map(|q| q.prompt.clone()).collect();
    assert!(second.iter().all(|p| !first.contains(p)), "{first:?} then {second:?}");
    assert!(d.players.iter().all(|p| p.answered == 0), "answers start over");
    assert!(r.answer("h", &DuelAnswer { round: 1, index: 0, choice: 0 }, T0).is_err(), "the old round is over");
    // a pool of exactly five asks the same five again, shuffled
    let mut r = with_guest();
    r.start_duel("h", "Q".into(), pool(5), &mut rng, T0).expect("duel");
    r.rematch("h", &mut rng, T0).expect("rematch");
    let mut again: Vec<String> = r.view("h", T0).duel.unwrap().questions.into_iter().map(|q| q.prompt).collect();
    again.sort();
    assert_eq!(again, (0..5).map(|i| format!("q{i}")).collect::<Vec<_>>());
}

#[test]
fn true_false_keeps_its_order_and_mcq_shuffles_with_its_answer() {
    let mut rng = Rng::seeded(5);
    let mut r = with_guest();
    let mut items = pool(4);
    items.push(DuelItem {
        kind: QuestionKind::TrueFalse,
        prompt: "tf".into(),
        choices: vec!["True".into(), "False".into()],
        answer: 1,
    });
    r.start_duel("h", "Q".into(), items, &mut rng, T0).expect("duel");
    let d = r.view("h", T0).duel.unwrap();
    let tf = d.questions.iter().find(|q| q.prompt == "tf").unwrap();
    assert_eq!(tf.choices, vec!["True", "False"]);
}

fn question(kind: QuestionKind, choices: &[&str], answer: &str) -> Question {
    Question {
        id: "q".into(),
        unit_id: "u".into(),
        kind,
        prompt: "p".into(),
        choices: choices.iter().map(|c| (*c).into()).collect(),
        answer: answer.into(),
        tolerance: 0.0,
        explanation: String::new(),
        objective: String::new(),
        difficulty: 1,
    }
}

#[test]
fn a_quiz_gives_its_multiple_choice_questions_only() {
    let qs = vec![
        question(QuestionKind::Mcq, &["a", "b", "c"], "2"),
        question(QuestionKind::TrueFalse, &["True", "False"], " 0 "),
        question(QuestionKind::Short, &[], "an answer"),
        question(QuestionKind::MultiSelect, &["a", "b"], "0,1"),
        question(QuestionKind::Mcq, &["a", "b"], "5"),
        question(QuestionKind::Mcq, &["a", "b"], "b"),
    ];
    let pool = quiz_pool(&qs);
    assert_eq!(
        pool.iter().map(|q| (q.kind, q.answer)).collect::<Vec<_>>(),
        vec![(QuestionKind::Mcq, 2), (QuestionKind::TrueFalse, 0)]
    );
}

fn card(id: &str, unit: &str, kind: CardKind, front: &str, back: &str) -> Card {
    Card {
        id: id.into(),
        unit_id: unit.into(),
        kind,
        front: front.into(),
        back: back.into(),
        explanation: String::new(),
        hint: String::new(),
        source_locator: String::new(),
        provenance: None,
        memory: Memory {
            phase: Phase::New,
            stability: 0.0,
            difficulty: 0.0,
            due: 0,
            last_review: None,
            reps: 0,
            lapses: 0,
            stability_fast: 0.0,
            model: 7,
        },
        suspended: false,
        leech: false,
        origin: Origin::Agent,
        created_at: 0,
    }
}

#[test]
fn cards_become_four_choice_questions_when_there_are_enough() {
    let mut rng = Rng::seeded(2);
    let mut cards: Vec<Card> = (0..5)
        .map(|i| {
            card(
                &format!("c{i}"),
                if i < 3 { "u1" } else { "u2" },
                CardKind::Basic,
                &format!("Q{i}?"),
                &format!("A{i}"),
            )
        })
        .collect();
    let pool = card_pool(&cards, &mut rng).expect("five cards");
    assert_eq!(pool.len(), 5);
    for (q, c) in pool.iter().zip(&cards) {
        assert_eq!((q.prompt.as_str(), q.answer, q.choices.len()), (c.front.as_str(), 0, 4));
        assert_eq!(q.choices[0], c.back);
        let mut distinct = q.choices.clone();
        distinct.sort();
        distinct.dedup();
        assert_eq!(distinct.len(), 4, "{:?}", q.choices);
    }
    // the same unit's answers come first: u1 has three cards, so c0's wrong choices start with c1's and c2's
    assert!(pool[0].choices[1..3].iter().all(|c| c == "A1" || c == "A2"), "{:?}", pool[0].choices);

    // not enough: cloze, suspended, long and repeated answers don't count
    cards[4].kind = CardKind::Cloze;
    assert!(card_pool(&cards, &mut rng).is_none());
    cards[4].kind = CardKind::Basic;
    cards[4].back = "A0".into();
    assert!(card_pool(&cards, &mut rng).is_none(), "two cards with one answer count once");
    cards[4].back = "x".repeat(200);
    assert!(card_pool(&cards, &mut rng).is_none());
    cards[4].back = "A4".into();
    cards[4].suspended = true;
    assert!(card_pool(&cards, &mut rng).is_none());
}

#[test]
fn invites_parse_as_links_or_address_and_code() {
    let ok = |s: &str| parse_invite(s).expect(s);
    assert_eq!(ok("cram-room://100.101.102.103:7400/ABCD2345"), ("100.101.102.103:7400".into(), "ABCD2345".into()));
    assert_eq!(ok("  cram-room://192.168.1.4:7400/abcd-2345/ "), ("192.168.1.4:7400".into(), "ABCD2345".into()));
    assert_eq!(ok("100.101.102.103:7400 ABCD2345"), ("100.101.102.103:7400".into(), "ABCD2345".into()));
    assert_eq!(ok("abcd 2345 marcus-laptop:7400"), ("marcus-laptop:7400".into(), "ABCD2345".into()));
    assert_eq!(ok("[fd7a::1]:7400 ABCD2345").0, "[fd7a::1]:7400");
    for bad in [
        "",
        "ABCD2345",
        "100.101.102.103:7400",
        "cram-room://100.101.102.103:7400",
        "cram-room://100.101.102.103:7400/ABC",
        "100.1.1.1:0 ABCD2345",
        "100.1.1.1:99999 ABCD2345",
        "evil/path:80 ABCD2345",
        "a:1 b:2 ABCD2345",
    ] {
        assert!(parse_invite(bad).is_err(), "{bad}");
    }
}

#[test]
fn addresses_are_this_computers_and_tailscale_comes_first() {
    let trie = "Main:\n  +-- 0.0.0.0/0 3 0 5\n     |-- 0.0.0.0\n        /0 universe UNICAST\n     |-- 192.168.1.23\n        /32 host LOCAL\n  \
                +-- 100.64.0.0/10\n     |-- 100.101.102.103\n        /32 host LOCAL\n     |-- 192.168.1.255\n        /32 link BROADCAST\n\
                Local:\n     |-- 127.0.0.1\n        /32 host LOCAL\n     |-- 192.168.1.23\n        /32 host LOCAL\n";
    let ips = parse_fib_trie(trie);
    assert_eq!(ips, vec![Ipv4Addr::new(192, 168, 1, 23), Ipv4Addr::new(100, 101, 102, 103), Ipv4Addr::LOCALHOST]);
    assert_eq!(kind("100.101.102.103".parse().unwrap()), AddressKind::Tailscale);
    assert_eq!(kind("100.128.0.1".parse().unwrap()), AddressKind::Other, "outside 100.64.0.0/10");
    assert_eq!(kind("10.0.0.5".parse().unwrap()), AddressKind::Lan);
    assert_eq!(kind("127.0.0.1".parse().unwrap()), AddressKind::Loopback);
    let found = find_addresses(false);
    assert!(found.iter().all(|a| a.kind != AddressKind::Loopback && a.ip != "0.0.0.0"), "{found:?}");
    assert!(find_addresses(true).iter().any(|a| a.ip == "127.0.0.1"));
    let order: Vec<AddressKind> = find_addresses(true).iter().map(|a| a.kind).collect();
    let mut sorted = order.clone();
    sorted.sort_by_key(|k| *k != AddressKind::Tailscale);
    assert_eq!(order.first(), sorted.first());
}

#[test]
fn the_event_stream_parses_across_reads() {
    let mut buf = b": connected\n\ndata: {\"a\":1}\n\ndata: {\"b\":".to_vec();
    assert_eq!(wire::take_events(&mut buf), vec!["{\"a\":1}".to_owned()]);
    buf.extend_from_slice("\"é".as_bytes().split_at(2).0);
    assert!(wire::take_events(&mut buf).is_empty(), "waits for the rest");
    buf.extend_from_slice(&"\"é".as_bytes()[2..]);
    buf.extend_from_slice(b"\"}\n\ndata: x\ndata: y\n\n");
    assert_eq!(wire::take_events(&mut buf), vec!["{\"b\":\"é\"}".to_owned(), "x\ny".to_owned()]);
    assert!(buf.is_empty());
}

// ───────────────────────────── two servers ─────────────────────────────

fn app(tag: &str) -> AppRef {
    let data = std::env::temp_dir().join(format!("cram-together-{tag}-{}", new_id()));
    std::fs::create_dir_all(data.join("courses")).expect("data dir");
    let (events, _) = broadcast::channel(256);
    Arc::new(App {
        db: Db::open(&data.join("cram.db")).expect("db"),
        events,
        data,
        agents: Agents::new(None),
        shutdown: CancellationToken::new(),
        share: ShareClient::new("http://127.0.0.1:9"),
        imports: Imports::default(),
        fitting: Default::default(),
        together: Together::new(TogetherConfig { port: 0, allow_loopback: true, idle: IDLE }),
        auth: Default::default(),
    })
}

async fn course_with_cards(app: &AppRef) -> Course {
    let c = app
        .create_course(NewCourse {
            title: "C++".into(),
            subject: "Programming".into(),
            exam_at: None,
            exam_label: String::new(),
            settings: None,
            visibility: None,
        })
        .await
        .expect("course");
    let u = app
        .create_unit(
            c.id.clone(),
            UnitInput {
                title: "Pointers".into(),
                summary: String::new(),
                objectives: vec![],
                est_minutes: 20,
                weight: 3,
                module: String::new(),
                source_refs: vec![],
            },
        )
        .await
        .expect("unit");
    let qa = [
        ("&x gives", "x's address"),
        ("*p gives", "what p points to"),
        ("nullptr is", "a pointer to nothing"),
        ("new returns", "a pointer"),
        ("delete frees", "heap memory"),
        ("p->m is", "(*p).m"),
    ];
    let inputs = qa
        .iter()
        .map(|(f, b)| CardInput {
            unit_id: u.id.clone(),
            kind: CardKind::Basic,
            front: (*f).into(),
            back: (*b).into(),
            explanation: String::new(),
            hint: String::new(),
            source_locator: String::new(),
            provenance: None,
        })
        .collect();
    app.create_cards(u.id, inputs, Origin::User).await.expect("cards");
    c
}

/// The next `TogetherChanged` that passes `ok`.
async fn until(rx: &mut broadcast::Receiver<Event>, what: &str, ok: impl Fn(&TogetherState) -> bool) -> TogetherState {
    let wait = async {
        loop {
            match rx.recv().await {
                Ok(Event::TogetherChanged { together }) if ok(&together) => return together,
                Ok(_) | Err(broadcast::error::RecvError::Lagged(_)) => {}
                Err(e) => panic!("{what}: {e}"),
            }
        }
    };
    tokio::time::timeout(std::time::Duration::from_secs(10), wait)
        .await
        .unwrap_or_else(|_| panic!("timed out waiting for {what}"))
}

fn view(s: &TogetherState) -> &RoomView {
    s.room.as_ref().expect("in a room")
}

#[tokio::test(flavor = "multi_thread", worker_threads = 4)]
async fn two_servers_study_and_duel_in_one_room() {
    let (a, b) = (app("host"), app("guest"));
    let c = course_with_cards(&a).await;
    let mut ha = a.events.subscribe();
    let mut hb = b.events.subscribe();

    // only this computer's reachable addresses; loopback because the test allows it
    let addrs = a.together.addresses();
    assert!(addrs.iter().any(|x| x.ip == "127.0.0.1"));
    let e =
        a.together.host(&a, HostRoom { course_id: c.id.clone(), addresses: vec!["0.0.0.0".into()] }).await.unwrap_err();
    assert!(e.message.contains("isn’t one of"), "{}", e.message);
    let e = a.together.host(&a, HostRoom { course_id: c.id.clone(), addresses: vec![] }).await.unwrap_err();
    assert!(e.message.contains("at least one"), "{}", e.message);

    let hosting = a
        .together
        .host(&a, HostRoom { course_id: c.id.clone(), addresses: vec!["127.0.0.1".into()] })
        .await
        .expect("host");
    assert_eq!(hosting.role, RoomRole::Host);
    let invite = hosting.invite.clone().expect("invite");
    assert!(valid_code(&invite.code));
    assert_eq!(invite.links.len(), 1);
    let link = &invite.links[0];
    assert_eq!((link.kind, link.addr.clone()), (AddressKind::Loopback, format!("127.0.0.1:{}", invite.port)));
    assert_eq!(link.url, format!("cram-room://127.0.0.1:{}/{}", invite.port, invite.code));
    assert_eq!(view(&hosting).course_title, "C++");
    assert!(
        a.together.host(&a, HostRoom { course_id: c.id.clone(), addresses: vec!["127.0.0.1".into()] }).await.is_err(),
        "one room at a time"
    );

    // the listener answers the room's routes only, and never a browser
    let raw = reqwest::Client::new();
    let base = format!("http://{}", link.addr);
    let res = raw.get(format!("{base}/api/courses")).send().await.expect("get");
    assert_eq!(res.status(), reqwest::StatusCode::NOT_FOUND);
    let res = raw
        .post(format!("{base}/room/join"))
        .header(wire::CODE_HEADER, &invite.code)
        .header("origin", "http://evil.example")
        .json(&wire::Hello { name: "x".into(), picture: String::new() })
        .send()
        .await
        .expect("post");
    assert_eq!(res.status(), reqwest::StatusCode::FORBIDDEN);

    // a wrong code is refused in the host's words; the right one joins
    let wrong =
        format!("cram-room://{}/{}", link.addr, if invite.code == "ZZZZZZZZ" { "YYYYYYYY" } else { "ZZZZZZZZ" });
    let e = b.together.join(&b, JoinRoom { invite: wrong }).await.unwrap_err();
    assert_eq!(e.status, StatusCode::UNAUTHORIZED);
    assert!(e.message.contains("code isn’t right"), "{}", e.message);
    let joined = b.together.join(&b, JoinRoom { invite: link.url.clone() }).await.expect("join");
    assert_eq!(joined.role, RoomRole::Guest);
    assert!(joined.invite.is_none(), "only the host shows the invite");
    let gv = view(&joined);
    assert_eq!(gv.members.len(), 2);
    assert_eq!(gv.members[0].name, "Friend");
    assert!(gv.timer.running_since.is_some(), "the clock started for both");
    let guest_id = gv.me.clone();

    // the host sees the guest arrive and come online
    let s = until(&mut ha, "the guest online", |s| {
        s.room.as_ref().is_some_and(|r| r.members.len() == 2 && r.members[1].online)
    })
    .await;
    assert_eq!(view(&s).members[1].id, guest_id);

    // progress and chat go both ways
    b.together.progress(RoomProgress { done: 3, total: 12, course: "My C++".into() }).await.expect("progress");
    let s = until(&mut ha, "guest progress", |s| s.room.as_ref().is_some_and(|r| r.members[1].done == 3)).await;
    assert_eq!((view(&s).members[1].total, view(&s).members[1].course.as_str()), (12, "My C++"));
    a.together.progress(RoomProgress { done: 5, total: 30, course: "C++".into() }).await.expect("host progress");
    until(&mut hb, "host progress", |s| s.room.as_ref().is_some_and(|r| r.members[0].done == 5)).await;
    b.together.say(RoomSay { text: "ok 5 more then break?".into() }).await.expect("say");
    until(&mut ha, "guest chat", |s| {
        s.room.as_ref().is_some_and(|r| r.chat.iter().any(|m| m.text == "ok 5 more then break?"))
    })
    .await;
    a.together.say(RoomSay { text: "deal".into() }).await.expect("say");
    let s = until(&mut hb, "host chat", |s| s.room.as_ref().is_some_and(|r| r.chat.len() == 2)).await;
    assert_eq!(view(&s).chat[1].from, view(&s).members[0].id);

    // only the host runs the timer and starts duels
    assert!(b.together.timer(RoomTimerChange { action: TimerAction::Pause, minutes: None }).is_err());
    a.together.timer(RoomTimerChange { action: TimerAction::Pause, minutes: None }).expect("pause");
    until(&mut hb, "the timer paused", |s| s.room.as_ref().is_some_and(|r| r.timer.running_since.is_none())).await;
    assert!(b.together.duel(&b, StartDuel { course_id: c.id.clone(), quiz_id: None }).await.is_err());

    // a duel from the host's cards: the same five questions on both sides, answers hidden until both finish
    let s = a.together.duel(&a, StartDuel { course_id: c.id.clone(), quiz_id: None }).await.expect("duel");
    let hd = view(&s).duel.clone().expect("duel");
    assert_eq!(hd.title, "Five from my cards", "the host has no name here");
    let s = until(&mut hb, "the duel", |s| s.room.as_ref().is_some_and(|r| r.duel.is_some())).await;
    let gd = view(&s).duel.clone().expect("duel");
    assert_eq!(
        gd.questions.iter().map(|q| (&q.prompt, &q.choices)).collect::<Vec<_>>(),
        hd.questions.iter().map(|q| (&q.prompt, &q.choices)).collect::<Vec<_>>()
    );
    assert!(gd.questions.iter().all(|q| q.answer.is_none()));
    // the right choice is the card's answer
    let backs: std::collections::HashMap<&str, &str> = [
        ("&x gives", "x's address"),
        ("*p gives", "what p points to"),
        ("nullptr is", "a pointer to nothing"),
        ("new returns", "a pointer"),
        ("delete frees", "heap memory"),
        ("p->m is", "(*p).m"),
    ]
    .into_iter()
    .collect();
    let right: Vec<u16> = gd
        .questions
        .iter()
        .map(|q| q.choices.iter().position(|c| c == backs[q.prompt.as_str()]).unwrap() as u16)
        .collect();
    for (i, r) in right.iter().enumerate() {
        a.together.answer(DuelAnswer { round: 1, index: i as u8, choice: *r }).await.expect("host answers");
        let pick = if i == 0 { (*r + 1) % 4 } else { *r };
        b.together.answer(DuelAnswer { round: 1, index: i as u8, choice: pick }).await.expect("guest answers");
    }
    let s =
        until(&mut hb, "the results", |s| s.room.as_ref().and_then(|r| r.duel.as_ref()).is_some_and(|d| d.finished))
            .await;
    let d = view(&s).duel.clone().unwrap();
    let score = |id: &str| d.players.iter().find(|p| p.member == id).and_then(|p| p.score);
    assert_eq!((score(&view(&s).members[0].id), score(&guest_id)), (Some(5), Some(4)));
    assert_eq!(d.questions.iter().map(|q| q.answer.unwrap()).collect::<Vec<_>>(), right);

    // a rematch: round two for both
    a.together.rematch().expect("rematch");
    until(&mut hb, "the rematch", |s| {
        s.room.as_ref().and_then(|r| r.duel.as_ref()).is_some_and(|d| d.round == 2 && !d.finished)
    })
    .await;

    // the host ends the room: the guest hears, and the listener closes
    a.together.leave(&a).await.expect("end");
    let s = until(&mut hb, "the end", |s| s.room.as_ref().is_some_and(|r| r.ended)).await;
    assert_eq!(s.notice, "The host ended the room.");
    assert_eq!(a.together.state().role, RoomRole::None);
    tokio::time::sleep(std::time::Duration::from_millis(600)).await;
    assert!(raw.post(format!("{base}/room/join")).send().await.is_err(), "the listener is gone");
    // the guest closes it out and can join again later
    assert_eq!(b.together.leave(&b).await.expect("leave").role, RoomRole::None);

    std::fs::remove_dir_all(&a.data).ok();
    std::fs::remove_dir_all(&b.data).ok();
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn a_guest_who_leaves_is_gone_from_the_room_and_an_idle_room_closes() {
    let (a, b) = (app("host2"), app("guest2"));
    let c = course_with_cards(&a).await;
    let mut ha = a.events.subscribe();
    let s = a
        .together
        .host(&a, HostRoom { course_id: c.id.clone(), addresses: vec!["127.0.0.1".into()] })
        .await
        .expect("host");
    let url = s.invite.unwrap().links[0].url.clone();
    b.together.join(&b, JoinRoom { invite: url.clone() }).await.expect("join");
    until(&mut ha, "joined", |s| s.room.as_ref().is_some_and(|r| r.members.len() == 2)).await;
    b.together.leave(&b).await.expect("leave");
    until(&mut ha, "left", |s| s.room.as_ref().is_some_and(|r| r.members.len() == 1)).await;
    a.together.leave(&a).await.expect("end");

    // a room with a short idle time closes by itself
    let quiet = Arc::new(App {
        db: Db::open(&a.data.join("cram.db")).expect("db"),
        events: a.events.clone(),
        data: a.data.clone(),
        agents: Agents::new(None),
        shutdown: CancellationToken::new(),
        share: ShareClient::new("http://127.0.0.1:9"),
        imports: Imports::default(),
        fitting: Default::default(),
        together: Together::new(TogetherConfig {
            port: 0,
            allow_loopback: true,
            idle: std::time::Duration::from_millis(200),
        }),
        auth: Default::default(),
    });
    quiet
        .together
        .host(&quiet, HostRoom { course_id: c.id.clone(), addresses: vec!["127.0.0.1".into()] })
        .await
        .expect("host");
    until(&mut ha, "idle close", |s| s.room.as_ref().is_some_and(|r| r.ended)).await;
    std::fs::remove_dir_all(&a.data).ok();
    std::fs::remove_dir_all(&b.data).ok();
}
