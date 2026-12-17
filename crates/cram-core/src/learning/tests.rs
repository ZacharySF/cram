use super::*;
use crate::testutil::NOW;
use contract::Habit;

// ───────────────────────────── catalog and profile ─────────────────────────────

#[test]
fn the_catalog_has_the_eight_recipes_in_deck_order_four_styles_and_eight_comfort_settings() {
    let c = catalog();
    let ids: Vec<RecipeId> = c.recipes.iter().map(|r| r.id).collect();
    assert_eq!(ids, RECIPES.to_vec());
    assert!(c.recipes.iter().all(|r| !r.steps.is_empty() && !r.name.is_empty()));
    assert_eq!(c.styles.len(), 4);
    assert_eq!(c.comfort.len(), 8);
    assert_eq!(usize::from(c.max_rules), MAX_RULES);
}

#[test]
fn recipes_start_with_their_own_tweaks() {
    assert_eq!(default_tweaks(RecipeId::Deep), Tweaks { notes: true, cards: false, chat: true });
    assert_eq!(default_tweaks(RecipeId::Solo), Tweaks { notes: true, cards: true, chat: false });
    assert_eq!(default_tweaks(RecipeId::Show), Tweaks { notes: false, cards: true, chat: true });
    assert_eq!(recipe_def(RecipeId::Socratic).style, ChatStyle::Socratic);
}

#[test]
fn a_migrated_profile_reads_the_rest_as_its_recipe_and_fresh_defaults() {
    let p = read_profile(r#"{"recipe":"deep","strictness":75,"updatedAt":5}"#).unwrap();
    assert_eq!(p.recipe, RecipeId::Deep);
    assert_eq!(p.tweaks, default_tweaks(RecipeId::Deep));
    assert_eq!(p.strictness, 75);
    assert!(p.devils_advocate, "devil's advocate starts on");
    assert!(p.rules.is_empty() && p.comfort.is_empty() && p.kept.is_empty());
    assert_eq!(p.updated_at, 5);
    let round = read_profile(&serde_json::to_string(&p).unwrap()).unwrap();
    assert_eq!(round, p);
}

#[test]
fn rules_are_trimmed_blank_ones_dropped_and_at_most_eight() {
    let eight: Vec<String> = (1..=8).map(|i| format!(" rule {i} ")).collect();
    let kept = clean_rules([eight.clone(), vec!["   ".into()]].concat()).unwrap();
    assert_eq!(kept.len(), 8);
    assert_eq!(kept[0], "rule 1");
    let nine: Vec<String> = (1..=9).map(|i| format!("rule {i}")).collect();
    assert!(clean_rules(nine).is_err());
    assert!(clean_rules(vec!["x".repeat(MAX_RULE_CHARS + 1)]).is_err());
    assert!(clean_rules(vec!["x".repeat(MAX_RULE_CHARS)]).is_ok());
}

#[test]
fn a_patch_is_all_or_nothing_and_a_new_recipe_brings_its_tweaks() {
    let mut p = fresh(RecipeId::Show, 0);
    apply(&mut p, LearningPatch { recipe: Some(RecipeId::Deep), ..Default::default() }, 1).unwrap();
    assert_eq!(p.tweaks, default_tweaks(RecipeId::Deep));
    let mine = Tweaks { notes: false, cards: true, chat: true };
    apply(&mut p, LearningPatch { recipe: Some(RecipeId::Solo), tweaks: Some(mine), ..Default::default() }, 2).unwrap();
    assert_eq!((p.recipe, p.tweaks), (RecipeId::Solo, mine));
    let comfort = vec![Comfort::BiggerText, Comfort::Calm, Comfort::BiggerText];
    apply(&mut p, LearningPatch { comfort: Some(comfort), ..Default::default() }, 3).unwrap();
    assert_eq!(p.comfort, [Comfort::BiggerText, Comfort::Calm]);

    let before = p.clone();
    let too_many = (0..9).map(|i| i.to_string()).collect();
    let bad = LearningPatch { recipe: Some(RecipeId::Cram), rules: Some(too_many), ..Default::default() };
    assert!(apply(&mut p, bad, 4).is_err());
    assert!(apply(&mut p, LearningPatch { strictness: Some(101), ..Default::default() }, 4).is_err());
    assert_eq!(p, before, "a refused patch changes nothing");
}

// ───────────────────────────── suggestions ─────────────────────────────

fn on(recipe: RecipeId) -> LearningProfile {
    fresh(recipe, 0)
}

#[test]
fn an_exam_within_three_days_suggests_last_minute_cram() {
    let s = Signals { exam: Some(("MATH 152".into(), 2)), ..Default::default() };
    let got = suggest(&on(RecipeId::Show), &s, NOW).unwrap();
    assert_eq!((got.kind, got.recipe), (SuggestionKind::ExamClose, RecipeId::Cram));
    assert!(got.reason.contains("MATH 152") && got.reason.contains('2'));
    let far = Signals { exam: Some(("MATH 152".into(), 4)), ..Default::default() };
    assert_eq!(suggest(&on(RecipeId::Show), &far, NOW), None);
    assert_eq!(suggest(&on(RecipeId::Cram), &s, NOW), None, "never the recipe already in use");
}

#[test]
fn mostly_sure_but_wrong_misses_suggest_quiz_first() {
    let s = Signals { misses: 6, sure_misses: 3, ..Default::default() };
    assert_eq!(suggest(&on(RecipeId::Show), &s, NOW).map(|x| x.recipe), Some(RecipeId::Quiz));
    let few = Signals { misses: 7, sure_misses: 3, ..Default::default() };
    assert_eq!(suggest(&on(RecipeId::Show), &few, NOW), None, "under half of the misses");
    let thin = Signals { misses: 2, sure_misses: 2, ..Default::default() };
    assert_eq!(suggest(&on(RecipeId::Show), &thin, NOW), None, "too few to say");
}

#[test]
fn just_tell_me_again_and_again_suggests_show_me_then_let_me() {
    let s = Signals { just_tell_me: 3, ..Default::default() };
    let got = suggest(&on(RecipeId::Socratic), &s, NOW).unwrap();
    assert_eq!((got.kind, got.recipe), (SuggestionKind::JustTellMe, RecipeId::Show));
    assert_eq!(suggest(&on(RecipeId::Socratic), &Signals { just_tell_me: 2, ..Default::default() }, NOW), None);
}

#[test]
fn studying_without_the_tutor_suggests_solo_unless_chat_is_already_off() {
    let s = Signals { study_sessions: 5, tutor_messages: 0, ..Default::default() };
    assert_eq!(suggest(&on(RecipeId::Deep), &s, NOW).map(|x| x.recipe), Some(RecipeId::Solo));
    let talked = Signals { tutor_messages: 1, ..s.clone() };
    assert_eq!(suggest(&on(RecipeId::Deep), &talked, NOW), None);
    let mut no_chat = on(RecipeId::Deep);
    no_chat.tweaks.chat = false;
    assert_eq!(suggest(&no_chat, &s, NOW), None);
}

#[test]
fn one_suggestion_at_a_time_the_exam_first() {
    let s = Signals {
        exam: Some(("MATH 152".into(), 1)),
        just_tell_me: 5,
        misses: 4,
        sure_misses: 4,
        study_sessions: 9,
        tutor_messages: 0,
    };
    assert_eq!(suggest(&on(RecipeId::Show), &s, NOW).map(|x| x.kind), Some(SuggestionKind::ExamClose));
    assert_eq!(suggest(&on(RecipeId::Cram), &s, NOW).map(|x| x.kind), Some(SuggestionKind::SureButWrong));
}

#[test]
fn keep_silences_that_suggestion_for_two_weeks_and_the_next_one_shows() {
    let s = Signals { exam: Some(("MATH 152".into(), 2)), just_tell_me: 4, ..Default::default() };
    let mut p = on(RecipeId::Socratic);
    answer(&mut p, SuggestionKind::ExamClose, false, NOW);
    assert_eq!(p.recipe, RecipeId::Socratic, "Keep keeps the recipe");
    assert_eq!(suggest(&p, &s, NOW + DAY).map(|x| x.kind), Some(SuggestionKind::JustTellMe));
    assert_eq!(suggest(&p, &s, NOW + KEEP_FOR - 1).map(|x| x.kind), Some(SuggestionKind::JustTellMe));
    assert_eq!(suggest(&p, &s, NOW + KEEP_FOR).map(|x| x.kind), Some(SuggestionKind::ExamClose));
    answer(&mut p, SuggestionKind::ExamClose, false, NOW + KEEP_FOR);
    assert_eq!(p.kept.len(), 1, "keeping again replaces the old silence");
}

#[test]
fn switch_takes_the_suggested_recipe_with_its_tweaks() {
    let mut p = on(RecipeId::Deep);
    p.tweaks.notes = false;
    answer(&mut p, SuggestionKind::NoTutor, true, NOW);
    assert_eq!((p.recipe, p.tweaks), (RecipeId::Solo, default_tweaks(RecipeId::Solo)));
    assert_eq!(p.updated_at, NOW);
}

// ───────────────────────────── the prompt ─────────────────────────────

#[test]
fn the_learner_block_carries_the_recipe_rules_and_simpler_english() {
    let mut p = on(RecipeId::Deep);
    p.rules = vec!["Use C++17".into(), "Always show a picture first".into()];
    p.comfort = vec![Comfort::SimplerEnglish, Comfort::Calm];
    let writer = learner_block(&Learner { profile: Some(&p), chat: None });
    assert!(writer.contains("Deep notes") && writer.contains("In-depth notes → Quiz"));
    assert!(writer.contains("- Use C++17") && writer.contains("- Always show a picture first"));
    assert!(writer.contains("Simpler English"));
    assert!(!writer.contains("Calm"), "other comfort settings stay out of the prompt");
    assert!(!writer.contains("Style in this chat"), "writers get no chat lines");
}

#[test]
fn a_chat_says_its_style_and_strictness_over_the_profile_and_devils_advocate() {
    let mut p = on(RecipeId::Socratic);
    p.devils_advocate = false;
    let own = learner_block(&Learner { profile: Some(&p), chat: Some(ChatTeaching::default()) });
    assert!(own.contains("socratic") && own.contains("firm"));
    assert!(own.contains("Devil's advocate is off"));
    let chat = ChatTeaching { style: Some(ChatStyle::Answer), strictness: Some(90) };
    let over = learner_block(&Learner { profile: Some(&p), chat: Some(chat) });
    assert!(over.contains("just answer") && over.contains("strict"));
    assert!(!over.contains("Style in this chat: socratic"));
}

#[test]
fn no_profile_teaches_the_default_recipe() {
    let b = learner_block(&Learner { profile: None, chat: Some(ChatTeaching::default()) });
    assert!(b.contains("Show me, then let me") && b.contains("Devil's advocate: now and then"));
}

// ───────────────────────────── tutor habits ─────────────────────────────

#[test]
fn habits_start_on_except_check_what_you_know_first() {
    let p = fresh(RecipeId::Show, 0);
    assert!(!p.habits.contains(&Habit::CheckFirst));
    assert_eq!(p.habits.len(), crate::habits::HABITS.len() - 1);
    assert_eq!(catalog().habits.iter().map(|h| h.id).collect::<Vec<_>>(), crate::habits::HABITS.to_vec());
}

#[test]
fn a_profile_stored_before_habits_reads_them_as_the_defaults_and_keeps_its_switches() {
    let p = read_profile(r#"{"recipe":"quiz","devilsAdvocate":false,"strictness":40,"updatedAt":9}"#).unwrap();
    assert_eq!(p.habits, crate::habits::defaults());
    assert!(!p.devils_advocate, "the existing switch is kept");
    let none = read_profile(r#"{"recipe":"quiz","habits":[],"updatedAt":9}"#).unwrap();
    assert!(none.habits.is_empty(), "all habits turned off stays off");
}

#[test]
fn a_habits_patch_keeps_each_once_in_catalog_order() {
    let mut p = fresh(RecipeId::Show, 0);
    let mine = vec![Habit::NoFlattery, Habit::CheckFirst, Habit::NoFlattery];
    apply(&mut p, LearningPatch { habits: Some(mine), ..Default::default() }, 1).unwrap();
    assert_eq!(p.habits, [Habit::CheckFirst, Habit::NoFlattery]);
}

#[test]
fn each_prompt_habit_puts_its_line_in_a_chat_only_while_on() {
    let all = crate::habits::HABITS;
    let mut p = on(RecipeId::Show);
    p.habits = all.to_vec();
    let chat = || Learner { profile: None, chat: Some(ChatTeaching::default()) };
    for h in all {
        let Some(line) = crate::habits::line(h) else { continue };
        let with = learner_block(&Learner { profile: Some(&p), ..chat() });
        assert!(with.contains(line), "{h:?} on: {with}");
        let mut off = p.clone();
        off.habits.retain(|x| *x != h);
        let without = learner_block(&Learner { profile: Some(&off), ..chat() });
        assert!(!without.contains(line), "{h:?} off");
    }
}

#[test]
fn writers_get_only_five_kinds_of_questions() {
    let mut p = on(RecipeId::Show);
    p.habits = crate::habits::HABITS.to_vec();
    let writer = learner_block(&Learner { profile: Some(&p), chat: None });
    for h in crate::habits::HABITS {
        let Some(line) = crate::habits::line(h) else { continue };
        let writer_line = crate::habits::writer_line(h);
        match writer_line {
            Some(w) => assert!(writer.contains(w), "{h:?} goes to the writers"),
            None => assert!(!writer.contains(line), "{h:?} is for chats only"),
        }
    }
    assert!(crate::habits::writer_line(Habit::FiveKinds).is_some());
    p.habits.clear();
    let bare = learner_block(&Learner { profile: Some(&p), chat: None });
    assert!(!bare.contains(crate::habits::writer_line(Habit::FiveKinds).unwrap()));
}
