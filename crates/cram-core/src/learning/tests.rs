use super::*;
use crate::testutil::*;
use contract::{Author, ChatMessage, LessonChoice, LessonResponse, LessonStep, Widget, WidgetKind, WidgetReply};

const MID: Dials = MIDDLE;

// ───────────────────────────── catalog ─────────────────────────────

#[test]
fn the_catalog_has_twelve_dials_in_three_groups_and_six_types_with_three_promises_each() {
    let c = catalog();
    let ids: Vec<DialId> = c.dials.iter().map(|d| d.id).collect();
    assert_eq!(ids, DIALS.to_vec());
    assert_eq!(c.dials.len(), 12);
    assert!(c.dials.iter().all(|d| !d.low.does.is_empty() && !d.high.does.is_empty() && !d.evidence.is_empty()));
    let names: Vec<&str> = c.groups.iter().map(|g| g.name.as_str()).collect();
    assert_eq!(names, ["How it teaches", "How it checks", "How it talks"]);
    let grouped: Vec<DialId> = c.groups.iter().flat_map(|g| g.dials.clone()).collect();
    assert_eq!(grouped, DIALS.to_vec());
    let types: Vec<&str> = c.types.iter().map(|t| t.id.as_str()).collect();
    assert_eq!(types, ["sparring", "apprentice", "cartographer", "storyteller", "tinkerer", "sprinter"]);
    assert!(c.types.iter().all(|t| t.promises.len() == 3 && !t.lineage.is_empty()));
    assert_eq!(c.types[0].dials, dials([90, 35, 30, 35, 85, 85, 90, 70, 90, 90, 85, 80]));
    assert_eq!(c.dials[1].high.label, "The picture");
}

#[test]
fn every_type_takes_a_side_on_the_new_socratic_dials() {
    let sparring = type_def_of("sparring").unwrap().dials;
    for d in [DialId::Place, DialId::Defend, DialId::Stuck, DialId::Tone, DialId::Map] {
        assert!(get(&sparring, d) >= 80, "{d:?}");
    }
    let apprentice = type_def_of("apprentice").unwrap().dials;
    assert!(apprentice.stuck <= 25 && apprentice.defend <= 25);
    assert!(type_def_of("sprinter").unwrap().dials.review >= 90);
}

#[test]
fn a_profile_stored_before_the_new_dials_reads_them_as_the_middle_and_drops_the_lab() {
    let old = r#"{"dials":{"start":90,"see":20,"hook":50,"pace":50,"push":80,"prove":60},"answers":[],"mix":[],
        "promises":[{"id":"x","text":"Pointers comes with a picture","dial":null,"origin":"you","struck":true}],
        "labAt":5,"courseId":"c","moves":[{"dial":"see","from":50,"to":20,"at":4,"why":"From the lab"}],
        "skipped":false,"updatedAt":9}"#;
    let p = read_profile(old).unwrap();
    assert_eq!((p.dials.start, p.dials.see, p.dials.place, p.dials.map), (90, 20, 50, 50));
    let m = &p.moves[0];
    assert_eq!((m.id.as_str(), m.source, m.undone, m.chat_id.as_deref()), ("4-see-0", MoveSource::Hand, false, None));
    assert_eq!(p.since, 9);
    assert_eq!(p.mix, mix(&p.dials));
    assert_eq!(p.promises, promises(&p.dials), "older wordings go");
    // today's shape reads back as written
    let mut now = neutral(NOW);
    preset(&mut now, "tinkerer", NOW + 1).unwrap();
    assert_eq!(read_profile(&serde_json::to_string(&now).unwrap()).unwrap(), now);
}

// ───────────────────────────── mix ─────────────────────────────

#[test]
fn a_types_own_dials_mix_to_that_type_alone() {
    for t in catalog().types {
        let m = mix(&t.dials);
        assert_eq!(m.len(), 2);
        assert_eq!(m[0].type_id, t.id);
        assert_eq!(m[0].share, 100);
        assert_eq!(m[0].share + m[1].share, 100);
    }
}

#[test]
fn dials_between_two_types_mix_the_nearest_two_with_shares() {
    // 70% of the way from the Tinkerer to the Sparring Partner.
    let (s, c) = (type_def_of("sparring").unwrap().dials, type_def_of("tinkerer").unwrap().dials);
    let mut d = MID;
    for id in DIALS {
        set(&mut d, id, (f64::from(get(&s, id)) * 0.7 + f64::from(get(&c, id)) * 0.3).round() as u8);
    }
    let m = mix(&d);
    assert_eq!(m[0].type_id, "sparring");
    assert_eq!(m[1].type_id, "tinkerer");
    assert!((69..=71).contains(&m[0].share), "{}", m[0].share);
    assert_eq!(m[0].share + m[1].share, 100);
}

#[test]
fn the_nearest_type_always_has_at_least_half() {
    for d in [MID, dials([100; 12]), dials([0; 12]), dials([0, 100, 0, 100, 0, 100, 0, 100, 0, 100, 0, 100])] {
        let m = mix(&d);
        assert!(m[0].share >= 50 && m[0].share + m[1].share == 100);
    }
}

// ───────────────────────────── the profile ─────────────────────────────

#[test]
fn promises_come_from_the_dials_leaning_furthest_in_general_words() {
    let mut d = MID;
    d.see = 95;
    d.stuck = 10;
    d.map = 75;
    d.pace = 60;
    let ps = promises(&d);
    let texts: Vec<&str> = ps.iter().map(|p| p.text.as_str()).collect();
    assert_eq!(
        texts,
        [
            "Every new idea comes with a picture you can point at before any formula.",
            "Wrong once? I explain it, then check again from a new angle.",
            "A 0–5 skill map after every level change.",
        ]
    );
    assert!(ps.iter().all(|p| p.origin == "you" && p.dial.is_some()));
    assert!(texts.iter().all(|t| t.len() < 100 && !t.contains('\n')));
}

#[test]
fn every_dial_has_a_short_promise_either_way() {
    for id in DIALS {
        for v in [0, 100] {
            let mut d = MID;
            set(&mut d, id, v);
            let p = &promises(&d)[0];
            assert_eq!(p.dial, Some(id));
            assert!(p.text.len() < 100, "{}", p.text);
        }
    }
}

#[test]
fn dials_with_no_lean_promise_what_the_nearest_type_promises() {
    let p = neutral(NOW);
    let nearest = &p.mix[0].type_id;
    assert_eq!(p.promises.len(), 3);
    assert!(p.promises.iter().all(|x| &x.origin == nearest && x.dial.is_none()));
    assert_eq!(p.since, NOW);
}

#[test]
fn turning_dials_records_one_move_each_remixes_and_rewrites_the_promises() {
    let mut p = neutral(NOW);
    let mut to = MID;
    to.see = 90;
    to.hook = 80;
    let moves = turn(&mut p, to, By::hand("Dragged on You"), NOW + 5);
    assert_eq!(moves.len(), 2);
    assert_eq!(p.moves.len(), 2);
    assert_eq!(
        p.moves[0],
        DialMove {
            id: format!("{}-see", NOW + 5),
            dial: DialId::See,
            from: 50,
            to: 90,
            at: NOW + 5,
            why: "Dragged on You".into(),
            source: MoveSource::Hand,
            chat_id: None,
            undone: false,
        }
    );
    assert_eq!(p.dials.see, 90);
    assert_eq!(p.mix, mix(&p.dials));
    assert_eq!(p.promises, promises(&p.dials));
    assert_eq!(p.promises[0].dial, Some(DialId::See));
    assert!(turn(&mut p, to, By::hand("again"), NOW + 6).is_empty());
}

#[test]
fn starting_from_a_type_loads_its_dials_as_preset_moves() {
    let mut p = neutral(NOW);
    let moved = preset(&mut p, "cartographer", NOW + 1).unwrap();
    assert_eq!(p.dials, type_def_of("cartographer").unwrap().dials);
    assert_eq!(p.mix[0].type_id, "cartographer");
    assert!(moved.iter().all(|m| m.source == MoveSource::Preset && m.why == "Started from The Cartographer"));
    assert!(preset(&mut p, "nobody", NOW + 2).is_err());
}

#[test]
fn undo_moves_the_dial_back_by_what_it_moved_and_marks_it() {
    let mut p = neutral(NOW);
    let mut to = MID;
    to.see = 58;
    let m = turn(&mut p, to, By { source: MoveSource::Session, why: "From X: pictures", chat_id: Some("c") }, NOW + 1)
        .remove(0);
    to.see = 70;
    turn(&mut p, to, By::hand("You moved it"), NOW + 2);
    let back = undo(&mut p, &m.id, NOW + 3).unwrap().unwrap();
    assert_eq!((back.from, back.to), (70, 62));
    assert_eq!(back.source, MoveSource::Hand);
    assert_eq!(back.why, "Undid “From X: pictures”");
    assert!(p.moves.iter().find(|x| x.id == m.id).unwrap().undone);
    assert!(undo(&mut p, &m.id, NOW + 4).is_err());
    assert!(undo(&mut p, "gone", NOW + 4).is_err());
}

#[test]
fn a_profile_keeps_its_newest_hundred_moves() {
    let mut p = neutral(NOW);
    for i in 0..120u8 {
        let mut to = p.dials;
        to.see = if i % 2 == 0 { 60 } else { 40 };
        turn(&mut p, to, By::hand("You moved it"), NOW + Ms::from(i));
    }
    assert_eq!(p.moves.len(), 100);
    assert_eq!(p.moves.last().unwrap().at, NOW + 119);
}

// ───────────────────────────── the tutor's prompt ─────────────────────────────

#[test]
fn no_profile_renders_a_neutral_line() {
    let text = learner_block(&Learner { profile: None, mode: None, strictness: None });
    assert!(text.contains("No learning type yet"), "{text}");
}

#[test]
fn the_learner_block_says_what_the_tutor_does_on_each_dial_with_the_promises_and_mix() {
    let mut p = neutral(NOW);
    preset(&mut p, "sparring", NOW).unwrap();
    let mut to = p.dials;
    to.pace = 52;
    turn(&mut p, to, By::hand("You moved it"), NOW + 1);
    let text = learner_block(&Learner { profile: Some(&p), mode: None, strictness: None });
    assert!(text.starts_with("## How this learner learns"), "{text}");
    assert!(text.contains("strongly toward “Let me try first”"), "{text}");
    assert!(text.contains("a question first; they reason it out before anything is explained"), "{text}");
    assert!(text.contains("Chunk size: no strong lean"), "{text}");
    for pr in &p.promises {
        assert!(text.contains(&pr.text), "{text}");
    }
    let first = catalog().types.into_iter().find(|t| t.id == p.mix[0].type_id).unwrap();
    assert!(text.contains(&format!("{} {}%", first.name, p.mix[0].share)), "{text}");
}

#[test]
fn the_new_dials_reach_the_tutor_with_how_to_do_them() {
    let mut p = neutral(NOW);
    let mut to = MID;
    to.place = 90;
    to.defend = 85;
    to.review = 80;
    to.stuck = 90;
    to.tone = 90;
    to.map = 95;
    turn(&mut p, to, By::hand("You moved it"), NOW + 1);
    let text = learner_block(&Learner { profile: Some(&p), mode: None, strictness: None });
    for want in [
        "Before teaching: strongly toward “Find my level first”",
        "When you’re right: strongly toward “Defend it”",
        "Review: strongly toward “Surprise me”",
        "When you’re stuck: strongly toward “Narrower questions”",
        "Feedback: strongly toward “Blunt, no flattery”",
        "Show progress: strongly toward “Skill map”",
        "ask 3–5 probing ones, easy to hard, one at a time, and teach nothing until they're answered",
        "Explain directly only after 2–3 failed tries",
        "play devil's advocate",
        "re-test an earlier part of the topic without warning",
        "No flattery",
        "0 unaware · 1 heard of it",
    ] {
        assert!(text.contains(want), "missing {want}: {text}");
    }
    // leaning low: the low pole's line and no how-to
    let mut low = neutral(NOW);
    let mut to = MID;
    to.map = 10;
    to.stuck = 10;
    turn(&mut low, to, By::hand("You moved it"), NOW + 1);
    let text = learner_block(&Learner { profile: Some(&low), mode: None, strictness: None });
    assert!(text.contains("Show progress: strongly toward “Out of the way”"), "{text}");
    assert!(text.contains("a wrong answer gets the explanation right away"), "{text}");
    assert!(!text.contains("How to do those"), "{text}");
}

#[test]
fn a_chats_mode_and_strictness_override_the_profile() {
    let mut p = neutral(NOW);
    preset(&mut p, "sparring", NOW).unwrap();
    let text = learner_block(&Learner { profile: Some(&p), mode: Some("apprentice"), strictness: Some(10) });
    assert!(text.contains("The Apprentice"), "{text}");
    assert!(text.contains("strongly toward “Show me one solved”"), "{text}");
    assert!(text.contains("Every new idea starts with one fully worked example."), "{text}");
    assert!(!text.contains(&p.promises[0].text));
    assert!(text.contains("strongly toward “Build momentum” (10/100, set for this chat)"), "{text}");
    assert!(!text.contains("A level goes up only on 2+ independent checks"), "{text}");
}

// ───────────────────────────── tuning ─────────────────────────────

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

fn answered(correct: Option<bool>, stuck: Option<contract::StuckRung>, sure: Option<u8>) -> ChatMessage {
    let mut m = msg(Author::Agent, "");
    m.widget = Some(Widget {
        id: "w".into(),
        kind: WidgetKind::Text,
        prompt: "q".into(),
        choices: vec![],
        ask_confidence: false,
        ask_thinking: false,
        reply: Some(WidgetReply {
            answer: "a".into(),
            confidence: None,
            sure,
            thinking: String::new(),
            stuck,
            correct,
        }),
        answer: None,
        explanation: None,
    });
    m
}

fn taught(choice: Option<LessonChoice>) -> ChatMessage {
    let mut m = msg(Author::Agent, "");
    m.lesson = Some(Box::new(LessonStep {
        id: "l".into(),
        title: "t".into(),
        explanation: "e".into(),
        picture: String::new(),
        worked_example: vec![],
        objective: String::new(),
        outline_step: None,
        awaits: true,
        response: choice.map(|c| LessonResponse { choice: Some(c), text: String::new() }),
    }));
    m
}

#[test]
fn just_tell_me_presses_ask_about_how_a_new_idea_starts() {
    let msgs =
        [msg(Author::Learner, "teach me pointers"), answered(None, None, None), msg(Author::Learner, "Just tell me")];
    let q = tune_question("ch", &msgs).unwrap();
    assert_eq!(q.dial, DialId::Start);
    assert_eq!(q.id, "ch-start");
    assert!(q.choices.iter().any(|c| c.delta < 0) && q.choices.iter().any(|c| c.delta == 0));
}

#[test]
fn explain_it_differently_twice_asks_about_the_picture() {
    let msgs =
        [msg(Author::Learner, "go"), taught(Some(LessonChoice::Differently)), taught(Some(LessonChoice::Differently))];
    assert_eq!(tune_question("ch", &msgs).unwrap().dial, DialId::See);
}

#[test]
fn long_messages_ask_about_chunk_size() {
    let long = "x".repeat(400);
    let msgs = [msg(Author::Learner, &long), msg(Author::Learner, &long)];
    assert_eq!(tune_question("ch", &msgs).unwrap().dial, DialId::Pace);
}

#[test]
fn all_right_and_sure_asks_whether_to_push_harder() {
    let msgs = [
        msg(Author::Learner, "go"),
        answered(Some(true), None, Some(9)),
        answered(Some(true), None, Some(8)),
        answered(Some(true), None, Some(9)),
    ];
    let q = tune_question("ch", &msgs).unwrap();
    assert_eq!(q.dial, DialId::Push);
    assert!(q.choices[0].delta > 0);
}

#[test]
fn a_chat_the_learner_never_spoke_in_asks_nothing() {
    assert!(tune_question("ch", &[msg(Author::Agent, "hello")]).is_none());
}

#[test]
fn a_tuning_answer_turns_its_dial_and_records_why_as_the_learners_choice() {
    let msgs = [msg(Author::Learner, "Just tell me")];
    let q = tune_question("ch", &msgs).unwrap();
    let mut p = neutral(NOW);
    p.dials.start = 80;
    let i = q.choices.iter().position(|c| c.delta < 0).unwrap();
    let moved = apply_tune(&mut p, &q, i, ("ch", "Pointers"), NOW + 1).unwrap().unwrap();
    assert_eq!(moved.dial, DialId::Start);
    assert_eq!(moved.from, 80);
    assert_eq!(i32::from(moved.to), 80 + i32::from(q.choices[i].delta));
    assert!(moved.why.contains("Pointers") && moved.why.contains(&q.choices[i].label));
    assert_eq!((moved.source, moved.chat_id.as_deref()), (MoveSource::Tune, Some("ch")));
    assert_eq!(p.dials.start, moved.to);
    assert_eq!(p.moves.last(), Some(&moved));
    let same = q.choices.iter().position(|c| c.delta == 0).unwrap();
    assert_eq!(apply_tune(&mut p, &q, same, ("ch", "Pointers"), NOW + 2).unwrap(), None);
    assert!(apply_tune(&mut p, &q, 9, ("ch", "Pointers"), NOW + 3).is_err());
}
