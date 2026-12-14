use super::*;
use crate::testutil::*;
use contract::{
    Author, ChatMessage, LessonChoice, LessonResponse, PairSide, Widget, WidgetKind, WidgetReply, WorkedStep,
};

fn answer(id: &str, dial: DialId, side: PairSide, ms: u32) -> PairAnswer {
    PairAnswer { pair_id: id.into(), dial, side, ms }
}

fn all(side: PairSide, ms: u32) -> Vec<PairAnswer> {
    let plan = [
        DialId::Start,
        DialId::See,
        DialId::Hook,
        DialId::Pace,
        DialId::Push,
        DialId::Prove,
        DialId::Start,
        DialId::Push,
    ];
    plan.iter().enumerate().map(|(i, d)| answer(&format!("p{i}"), *d, side, ms)).collect()
}

const MID: Dials = Dials { start: 50, see: 50, hook: 50, pace: 50, push: 50, prove: 50 };

// ───────────────────────────── catalog ─────────────────────────────

#[test]
fn the_catalog_has_six_dials_and_six_types_with_three_promises_each() {
    let c = catalog();
    let ids: Vec<DialId> = c.dials.iter().map(|d| d.id).collect();
    assert_eq!(ids, DIALS.to_vec());
    let types: Vec<&str> = c.types.iter().map(|t| t.id.as_str()).collect();
    assert_eq!(types, ["sparring", "apprentice", "cartographer", "storyteller", "tinkerer", "sprinter"]);
    assert!(c.types.iter().all(|t| t.promises.len() == 3 && !t.lineage.is_empty()));
    assert_eq!(c.types[0].dials, Dials { start: 90, see: 35, hook: 30, pace: 35, push: 90, prove: 85 });
    assert_eq!(c.dials[1].high.label, "The picture");
}

// ───────────────────────────── scoring ─────────────────────────────

#[test]
fn no_answers_leave_every_dial_in_the_middle() {
    assert_eq!(score(&[]), MID);
}

#[test]
fn all_high_answers_push_every_dial_high_and_all_low_ones_low() {
    let high = score(&all(PairSide::High, 5000));
    for d in DIALS {
        assert!(get(&high, d) >= 70, "{d:?} = {}", get(&high, d));
    }
    let low = score(&all(PairSide::Low, 5000));
    for d in DIALS {
        assert!(get(&low, d) <= 30, "{d:?} = {}", get(&low, d));
    }
}

#[test]
fn same_keeps_a_dial_at_fifty_and_pulls_a_leaning_one_back() {
    let same = score(&all(PairSide::Same, 3000));
    assert_eq!(same, MID);
    let back = score(&[answer("a", DialId::See, PairSide::High, 6000), answer("b", DialId::See, PairSide::Same, 6000)]);
    let once = score(&[answer("a", DialId::See, PairSide::High, 6000)]);
    assert!(back.see > 50 && back.see < once.see);
}

#[test]
fn two_picks_on_one_dial_move_it_further_than_one() {
    let one = score(&[answer("a", DialId::Start, PairSide::High, 6000)]);
    let two =
        score(&[answer("a", DialId::Start, PairSide::High, 6000), answer("b", DialId::Start, PairSide::High, 6000)]);
    assert!(two.start > one.start);
    assert_eq!(one.see, 50);
}

#[test]
fn a_fast_pick_counts_a_little_more_than_a_slow_one() {
    let fast = score(&[answer("a", DialId::Pace, PairSide::High, 900)]);
    let slow = score(&[answer("a", DialId::Pace, PairSide::High, 12_000)]);
    assert!(fast.pace > slow.pace);
    assert!(fast.pace - slow.pace <= 15);
    assert_eq!(slow.pace, 73);
    assert_eq!(fast.pace, 84);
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
    // 70% of the way from the Tinkerer to the Sparring Partner, the two nearest each other.
    let s = Dials { start: 90, see: 35, hook: 30, pace: 35, push: 90, prove: 85 };
    let c = Dials { start: 95, see: 60, hook: 20, pace: 30, push: 70, prove: 40 };
    let lerp = |a: u8, b: u8| (f64::from(a) * 0.7 + f64::from(b) * 0.3).round() as u8;
    let d = Dials {
        start: lerp(s.start, c.start),
        see: lerp(s.see, c.see),
        hook: lerp(s.hook, c.hook),
        pace: lerp(s.pace, c.pace),
        push: lerp(s.push, c.push),
        prove: lerp(s.prove, c.prove),
    };
    let m = mix(&d);
    assert_eq!(m[0].type_id, "sparring");
    assert_eq!(m[1].type_id, "tinkerer");
    assert!((69..=71).contains(&m[0].share), "{}", m[0].share);
    assert_eq!(m[0].share + m[1].share, 100);
}

#[test]
fn the_nearest_type_always_has_at_least_half() {
    for d in [MID, score(&all(PairSide::High, 2000)), score(&all(PairSide::Low, 2000))] {
        let m = mix(&d);
        assert!(m[0].share >= 50 && m[0].share + m[1].share == 100);
    }
}

#[test]
fn dials_off_the_line_between_two_types_still_give_the_second_a_real_share() {
    // Tries first and wants the picture, small steps: nearest the Tinkerer, then the Sparring Partner, and the
    // projection onto the line between them lands beyond the Tinkerer.
    let d = Dials { start: 94, see: 83, hook: 50, pace: 17, push: 50, prove: 50 };
    let m = mix(&d);
    assert_eq!((m[0].type_id.as_str(), m[1].type_id.as_str()), ("tinkerer", "sparring"));
    assert_eq!((m[0].share, m[1].share), (63, 37));
}

// ───────────────────────────── pairs from the course ─────────────────────────────

struct Fixture {
    units: Vec<Unit>,
    prereqs: Vec<Prereq>,
    cards: Vec<Card>,
    lessons: Vec<Taught>,
}

fn cpp() -> Fixture {
    let mut ptr = unit("ptr", "Memory", 3, NOW);
    ptr.title = "Pointers and references".into();
    ptr.summary = "A pointer holds an address; a reference is another name for an object.".into();
    ptr.objectives = vec!["Dereference a pointer".into(), "Tell a reference from a pointer".into()];
    let mut raii = unit("raii", "Memory", 3, NOW);
    raii.title = "RAII and destructors".into();
    raii.summary = "Resources are owned by objects and freed when they go out of scope.".into();
    let mut tmpl = unit("tmpl", "Generics", 2, NOW);
    tmpl.title = "Function templates".into();
    tmpl.summary = "One definition, instantiated per type.".into();
    let mut vars = unit("vars", "Basics", 1, NOW);
    vars.title = "Variables and types".into();
    let mut empty = unit("lambda", "Generics", 1, NOW);
    empty.title = "Lambdas".into();
    let mut problem = new_card("k1", "ptr");
    problem.kind = CardKind::Problem;
    problem.front = "What does `*p` evaluate to after `int x = 4; int* p = &x;`?".into();
    problem.back = "`4`: `*p` reads the int that `p` points at.".into();
    problem.hint = "`&x` is the address of `x`.".into();
    problem.explanation = "Dereferencing follows the address back to the object.".into();
    let mut basic = new_card("k2", "ptr");
    basic.front = "Can a reference be reseated?".into();
    basic.back = "No: it names one object for its whole life.".into();
    let mut explain = new_card("k3", "raii");
    explain.kind = CardKind::Explain;
    explain.front = "Explain why RAII makes exceptions safe.".into();
    explain.back = "Destructors run during unwinding, so owned resources are released.".into();
    let mut cloze = new_card("k4", "tmpl");
    cloze.kind = CardKind::Cloze;
    cloze.front = "A template is instantiated {{per type}} it is used with.".into();
    cloze.back = String::new();
    let mut vcard = new_card("k6", "vars");
    vcard.front = "What is the type of `3.0f`?".into();
    vcard.back = "`float`".into();
    let mut fig = new_card("k5", "raii");
    fig.back = "Scope ends:\n\n```mermaid\nflowchart LR\n  a[\"open\"] --> b[\"close\"]\n```".into();
    let lessons = vec![Taught {
        unit_ids: vec!["ptr".into()],
        step: LessonStep {
            id: "l1".into(),
            title: "Dereferencing".into(),
            explanation: "Follow the arrow.".into(),
            picture: String::new(),
            worked_example: vec![
                WorkedStep { step: "`p` holds `&x`".into(), why: "it was initialised with x's address".into() },
                WorkedStep { step: "`*p` is `x`, which is `4`".into(), why: "`*` follows the address".into() },
            ],
            objective: "Dereference a pointer".into(),
            outline_step: None,
            awaits: false,
            response: None,
        },
    }];
    Fixture {
        units: vec![ptr, raii, tmpl, vars, empty],
        prereqs: vec![edge("vars", "ptr"), edge("ptr", "raii")],
        cards: vec![problem, basic, explain, cloze, fig, vcard],
        lessons,
    }
}

fn content(f: &Fixture) -> CourseContent<'_> {
    CourseContent { units: &f.units, prereqs: &f.prereqs, cards: &f.cards, lessons: &f.lessons }
}

#[test]
fn eight_pairs_cover_every_dial_with_start_and_push_twice() {
    let f = cpp();
    let ps = pairs(&content(&f)).unwrap();
    assert_eq!(ps.len(), 8);
    for d in DIALS {
        let n = ps.iter().filter(|p| p.dial == d).count();
        let want = if matches!(d, DialId::Start | DialId::Push) { 2 } else { 1 };
        assert_eq!(n, want, "{d:?}");
    }
    let ids: std::collections::HashSet<&str> = ps.iter().map(|p| p.id.as_str()).collect();
    assert_eq!(ids.len(), 8);
}

#[test]
fn pairs_are_built_from_the_courses_own_units_and_cards() {
    let f = cpp();
    let ps = pairs(&content(&f)).unwrap();
    // Weightiest units with cards first; the card-less unit is never drawn.
    let units: Vec<&str> = ps.iter().filter_map(|p| p.unit_id.as_deref()).collect();
    assert_eq!(&units[..4], ["ptr", "raii", "tmpl", "vars"]);
    assert!(!units.contains(&"lambda"));
    let all = serde_json::to_string(&ps).unwrap();
    assert!(all.contains("Pointers and references"));
    assert!(all.contains("int* p = &x"));
    assert!(!all.contains("chain rule"));
    let start = &ps[0];
    assert_eq!(start.dial, DialId::Start);
    assert!(start.low.text.contains("`p` holds `&x`"), "worked example from the lesson: {}", start.low.text);
    assert!(start.high.text.contains("int* p = &x"));
    assert!(start.high.text.contains("Have a go"));
}

#[test]
fn a_cloze_card_is_asked_with_its_blank_hidden() {
    let f = cpp();
    let ps = pairs(&content(&f)).unwrap();
    let all = serde_json::to_string(&ps).unwrap();
    assert!(!all.contains("{{per type}}"));
}

#[test]
fn the_picture_side_uses_a_figure_from_the_course_when_there_is_one() {
    let f = cpp();
    let ps = pairs(&content(&f)).unwrap();
    let see = ps.iter().find(|p| p.dial == DialId::See).unwrap();
    assert_eq!(see.unit_id.as_deref(), Some("raii"));
    let fig = see.high.figure.as_deref().unwrap();
    assert!(fig.starts_with("```mermaid") && fig.contains("open") && fig.trim_end().ends_with("```"), "{fig}");
    assert!(see.low.figure.is_none());
}

#[test]
fn without_a_figure_the_picture_is_the_units_place_on_the_map() {
    let mut f = cpp();
    f.cards.retain(|c| c.id != "k5");
    let ps = pairs(&content(&f)).unwrap();
    let see = ps.iter().find(|p| p.dial == DialId::See).unwrap();
    let fig = see.high.figure.as_deref().unwrap();
    assert!(fig.starts_with("```mermaid\nflowchart LR"), "{fig}");
    assert!(fig.contains("Pointers and references") && fig.contains("RAII and destructors"), "{fig}");
    crate::figure::check_markdown(fig).unwrap();
}

#[test]
fn pairs_are_deterministic() {
    let f = cpp();
    assert_eq!(pairs(&content(&f)).unwrap(), pairs(&content(&f)).unwrap());
}

#[test]
fn a_course_without_units_has_no_pairs() {
    let f = Fixture { units: vec![], prereqs: vec![], cards: vec![], lessons: vec![] };
    assert!(pairs(&content(&f)).is_err());
}

#[test]
fn a_course_without_cards_still_gets_pairs_from_its_units() {
    let mut f = cpp();
    f.cards.clear();
    f.lessons.clear();
    let ps = pairs(&content(&f)).unwrap();
    assert_eq!(ps.len(), 8);
    assert!(ps.iter().all(|p| !p.low.text.trim().is_empty() && !p.high.text.trim().is_empty()));
}

// ───────────────────────────── the profile ─────────────────────────────

#[test]
fn finishing_the_lab_makes_a_personal_profile_worded_with_the_courses_units() {
    let f = cpp();
    let mut answers = all(PairSide::High, 2500);
    answers[3].side = PairSide::Low; // pace: bite-sized
    let p = from_lab("c1", answers.clone(), &["Pointers and references", "RAII and destructors"], NOW);
    assert_eq!(p.answers, answers);
    assert_eq!(p.course_id.as_deref(), Some("c1"));
    assert_eq!(p.lab_at, Some(NOW));
    assert_eq!(p.dials, score(&answers));
    assert_eq!(p.mix, mix(&p.dials));
    assert_eq!(p.promises.len(), 3);
    let you: Vec<&Promise> = p.promises.iter().filter(|x| x.origin == "you").collect();
    assert!(!you.is_empty());
    assert!(you.iter().all(|x| x.dial.is_some() && !x.struck));
    assert!(you[0].text.contains("Pointers and references"), "{}", you[0].text);
    let ids: std::collections::HashSet<&str> = p.promises.iter().map(|x| x.id.as_str()).collect();
    assert_eq!(ids.len(), 3);
    drop(f);
}

#[test]
fn a_lab_with_no_leanings_promises_what_the_nearest_type_promises() {
    let p = from_lab("c1", all(PairSide::Same, 3000), &["Pointers and references"], NOW);
    let nearest = &p.mix[0].type_id;
    assert_eq!(p.promises.len(), 3);
    assert!(p.promises.iter().all(|x| &x.origin == nearest && x.dial.is_none()));
}

#[test]
fn turning_dials_records_one_move_each_and_remixes() {
    let mut p = neutral(NOW);
    let mut to = MID;
    to.see = 90;
    to.hook = 80;
    let moves = turn(&mut p, to, "Dragged on You", NOW + 5);
    assert_eq!(moves.len(), 2);
    assert_eq!(p.moves.len(), 2);
    assert_eq!(p.moves[0], DialMove { dial: DialId::See, from: 50, to: 90, at: NOW + 5, why: "Dragged on You".into() });
    assert_eq!(p.dials.see, 90);
    assert_eq!(p.mix, mix(&p.dials));
    assert!(turn(&mut p, to, "again", NOW + 6).is_empty());
}

// ───────────────────────────── the tutor's prompt ─────────────────────────────

#[test]
fn no_profile_renders_a_neutral_line() {
    let text = learner_block(&Learner { profile: None, mode: None, strictness: None });
    assert!(text.contains("No learning type yet"), "{text}");
}

#[test]
fn the_learner_block_says_what_the_tutor_does_on_each_dial_with_the_promises_and_mix() {
    let mut p = from_lab("c1", all(PairSide::High, 2500), &["Pointers and references"], NOW);
    p.dials.pace = 52;
    p.promises[1].struck = true;
    let struck = p.promises[1].text.clone();
    let text = learner_block(&Learner { profile: Some(&p), mode: None, strictness: None });
    assert!(text.starts_with("## How this learner learns"), "{text}");
    assert!(text.contains("strongly toward “Let me try first”"), "{text}");
    assert!(text.contains("a question first; they reason it out before anything is explained"), "{text}");
    assert!(text.contains("Chunk size: no strong lean"), "{text}");
    assert!(text.contains(&p.promises[0].text));
    assert!(!text.contains(&struck));
    let first = catalog().types.into_iter().find(|t| t.id == p.mix[0].type_id).unwrap();
    assert!(text.contains(&format!("{} {}%", first.name, p.mix[0].share)), "{text}");
}

#[test]
fn a_chats_mode_and_strictness_override_the_profile() {
    let p = from_lab("c1", all(PairSide::High, 2500), &["Pointers and references"], NOW);
    let text = learner_block(&Learner { profile: Some(&p), mode: Some("apprentice"), strictness: Some(10) });
    assert!(text.contains("The Apprentice"), "{text}");
    assert!(text.contains("strongly toward “Show me one solved”"), "{text}");
    assert!(text.contains("Every new idea starts with one fully worked example."), "{text}");
    assert!(!text.contains(&p.promises[0].text));
    assert!(text.contains("strongly toward “Build momentum” (10/100, set for this chat)"), "{text}");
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
fn a_tuning_answer_turns_its_dial_and_records_why() {
    let msgs = [msg(Author::Learner, "Just tell me")];
    let q = tune_question("ch", &msgs).unwrap();
    let mut p = neutral(NOW);
    p.dials.start = 80;
    let i = q.choices.iter().position(|c| c.delta < 0).unwrap();
    let moved = apply_tune(&mut p, &q, i, "Pointers", NOW + 1).unwrap().unwrap();
    assert_eq!(moved.dial, DialId::Start);
    assert_eq!(moved.from, 80);
    assert_eq!(i32::from(moved.to), 80 + i32::from(q.choices[i].delta));
    assert!(moved.why.contains("Pointers") && moved.why.contains(&q.choices[i].label));
    assert_eq!(p.dials.start, moved.to);
    assert_eq!(p.moves.last(), Some(&moved));
    let same = q.choices.iter().position(|c| c.delta == 0).unwrap();
    assert_eq!(apply_tune(&mut p, &q, same, "Pointers", NOW + 2).unwrap(), None);
    assert!(apply_tune(&mut p, &q, 9, "Pointers", NOW + 3).is_err());
}
