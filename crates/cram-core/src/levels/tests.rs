use super::*;
use crate::testutil::{NOW, clock};
use crate::{DAY, HOUR, QuestionKind, QuizKind, Rating};

/// A first try `days` before now (fractions allowed through `at`), right or not, at `demand`.
fn t(id: &str, at: Ms, demand: u8, right: bool) -> Try {
    Try { id: id.into(), at, demand, right, sure: false, from_memory: true, review: false, twin_of: None }
}

fn twin(id: &str, at: Ms, of: &str, right: bool) -> Try {
    Try { twin_of: Some(of.into()), ..t(id, at, 1, right) }
}

fn at_level(level: u8, since: Ms) -> Standing {
    Standing { level, since, held: false, dropped_on: None }
}

const H: Ms = HOUR;

#[test]
fn the_move_up_rule() {
    // (what, tries in order, ready?)
    let base = NOW - 10 * H;
    let cases: Vec<(&str, Vec<Try>, bool)> = vec![
        ("nothing yet", vec![], false),
        ("two right is not three", vec![t("a", base, 1, true), t("b", base + H, 1, true)], false),
        (
            "three right of three",
            vec![t("a", base, 1, true), t("b", base + H, 1, true), t("c", base + 2 * H, 1, true)],
            true,
        ),
        (
            "3 of the last 4, the miss fixed by a twin",
            vec![
                t("a", base, 1, false),
                t("b", base + H, 1, true),
                t("c", base + 2 * H, 1, true),
                twin("d", base + 3 * H, "a", true),
            ],
            true,
        ),
        (
            "3 of the last 4 but the miss has no twin yet",
            vec![
                t("a", base, 1, true),
                t("b", base + H, 1, false),
                t("c", base + 2 * H, 1, true),
                t("d", base + 3 * H, 1, true),
            ],
            false,
        ),
        (
            "a missed twin does not fix it",
            vec![
                t("a", base, 1, false),
                twin("b", base + H, "a", false),
                t("c", base + 2 * H, 1, true),
                t("d", base + 3 * H, 1, true),
                t("e", base + 4 * H, 1, true),
            ],
            false,
        ),
        (
            "a second twin right fixes it",
            vec![
                t("a", base, 1, false),
                twin("b", base + H, "a", false),
                twin("c", base + 2 * H, "a", true),
                t("d", base + 3 * H, 1, true),
                t("e", base + 4 * H, 1, true),
            ],
            true,
        ),
        (
            "2 of the last 4 is not enough",
            vec![
                t("a", base, 1, true),
                t("b", base + H, 1, true),
                t("c", base + 2 * H, 1, true),
                twin("d", base + 3 * H, "x", false),
                twin("e", base + 4 * H, "x", false),
            ],
            false,
        ),
        (
            "none of the rights from memory",
            vec![
                Try { from_memory: false, ..t("a", base, 1, true) },
                Try { from_memory: false, ..t("b", base + H, 1, true) },
                Try { from_memory: false, ..t("c", base + 2 * H, 1, true) },
            ],
            false,
        ),
        (
            "one right from memory is enough",
            vec![
                Try { from_memory: false, ..t("a", base, 1, true) },
                t("b", base + H, 1, true),
                Try { from_memory: false, ..t("c", base + 2 * H, 1, true) },
            ],
            true,
        ),
        (
            "harder questions count toward an easier step",
            vec![t("a", base, 1, true), t("b", base + H, 1, true), t("c", base + 2 * H, 2, true)],
            true,
        ),
        (
            "a card review miss needs no twin",
            vec![
                Try { review: true, ..t("a", base, 1, false) },
                t("b", base + H, 1, true),
                t("c", base + 2 * H, 1, true),
                t("d", base + 3 * H, 1, true),
            ],
            true,
        ),
    ];
    for (what, tries, ready) in cases {
        assert_eq!(climb(&at_level(0, 0), &tries, clock()).ready, ready, "{what}");
    }
}

#[test]
fn only_tries_since_the_level_changed_and_at_the_next_steps_demand_count() {
    let base = NOW - 10 * H;
    let tries = vec![
        t("old1", base - 5 * H, 2, true),
        t("old2", base - 4 * H, 2, true),
        t("easy", base + H, 1, true),
        t("a", base + 2 * H, 2, true),
        t("b", base + 3 * H, 3, true),
    ];
    let c = climb(&at_level(1, base), &tries, clock());
    assert_eq!(c.window, vec![true, true]);
    assert!(!c.ready);
    // a miss before the level changed needs no fixing
    let tries = vec![
        t("old", base - H, 2, false),
        t("a", base + H, 2, true),
        t("b", base + 2 * H, 2, true),
        t("c", base + 3 * H, 2, true),
    ];
    assert!(climb(&at_level(1, base), &tries, clock()).ready);
}

#[test]
fn the_window_is_the_last_four() {
    let base = NOW - 20 * H;
    let rights = [false, false, true, true, true, false, true];
    let tries: Vec<Try> = rights
        .iter()
        .enumerate()
        .map(|(i, r)| Try { review: true, ..t(&format!("{i}"), base + i as Ms * H, 1, *r) })
        .collect();
    let c = climb(&at_level(0, 0), &tries, clock());
    assert_eq!(c.window, vec![true, true, false, true]);
    assert!(c.ready);
}

#[test]
fn a_sure_miss_needs_a_second_twin_on_a_later_day() {
    let day0 = NOW - 2 * DAY;
    let miss = Try { sure: true, ..t("m", day0, 1, false) };
    let mut tries =
        vec![miss, t("a", day0 + H, 1, true), t("b", day0 + 2 * H, 1, true), twin("w1", day0 + 3 * H, "m", true)];
    let c = climb(&at_level(0, 0), &tries, clock());
    assert!(!c.ready, "one twin is not enough for a sure miss");
    assert_eq!(c.fixes.len(), 1);
    assert_eq!(c.fixes[0].done, 1);
    assert_eq!(c.fixes[0].needs, 2);
    assert_eq!(c.fixes[0].due, Some(clock().start_of_day(&clock().day_of(day0 + DAY))));
    // a second twin the same day does not count
    tries.push(twin("w2", day0 + 4 * H, "m", true));
    assert!(!climb(&at_level(0, 0), &tries, clock()).ready);
    // a day later it does
    tries.push(twin("w3", day0 + DAY + H, "m", true));
    let c = climb(&at_level(0, 0), &tries, clock());
    assert!(c.fixes.is_empty());
    assert!(c.ready);
}

#[test]
fn settle_moves_up_once_and_held_units_wait() {
    let base = NOW - 10 * H;
    let tries = vec![t("a", base, 1, true), t("b", base + H, 1, true), t("c", base + 2 * H, 1, true)];
    let mut st = at_level(0, 0);
    assert_eq!(settle(&mut st, &tries, &tries[2], clock()), Some(Change::Up(1)));
    assert_eq!(st.level, 1);
    assert_eq!(st.since, base + 2 * H);
    // the same tries don't count again
    assert_eq!(settle(&mut st, &tries, &tries[2], clock()), None);

    let mut held = Standing { held: true, ..at_level(0, 0) };
    assert_eq!(settle(&mut held, &tries, &tries[2], clock()), None);
    assert_eq!(held.level, 0);
    assert!(climb(&held, &tries, clock()).ready, "a held unit shows it is ready");

    // tries sharing one instant (one quiz) move a unit at most one step
    let quiz: Vec<Try> = (0..8).map(|i| t(&format!("q{i}"), base, 5, true)).collect();
    let mut st = at_level(0, 0);
    let ups: Vec<_> = quiz.iter().filter_map(|x| settle(&mut st, &quiz, x, clock())).collect();
    assert_eq!(ups, vec![Change::Up(1)]);

    let top = Standing { level: TOP, ..at_level(0, 0) };
    let mut st = top.clone();
    assert_eq!(settle(&mut st, &quiz, &quiz[7], clock()), None);
}

#[test]
fn a_missed_surprise_review_drops_one_level_at_most_once_a_day() {
    let long_ago = NOW - 5 * DAY;
    let mut tries = vec![t("old", long_ago, 3, true)];
    let mut st = at_level(3, long_ago);
    let miss = Try { review: true, ..t("m", NOW - H, 1, false) };
    tries.push(miss.clone());
    assert_eq!(settle(&mut st, &tries, &miss, clock()), Some(Change::Drop(2)));
    assert_eq!(st.level, 2);
    assert_eq!(st.dropped_on, Some(clock().today()));
    assert_eq!(st.since, NOW - H);

    // a second surprise miss the same day (another unit's worth of gap) does not drop again
    let mut st2 = Standing { dropped_on: Some(clock().today()), ..at_level(2, long_ago) };
    let tries2 = vec![t("old", long_ago, 3, true), miss.clone()];
    assert_eq!(settle(&mut st2, &tries2, &miss, clock()), None);
    assert_eq!(st2.level, 2);

    // practised two days ago: not a surprise
    let mut st3 = at_level(3, long_ago);
    let tries3 = vec![t("recent", NOW - 2 * DAY, 3, true), miss.clone()];
    assert_eq!(settle(&mut st3, &tries3, &miss, clock()), None);
    // a right answer after days away is no drop
    let right = t("r", NOW - H, 1, true);
    let mut st4 = at_level(3, long_ago);
    assert_eq!(settle(&mut st4, &[t("old", long_ago, 3, true), right.clone()], &right, clock()), None);
    // nothing below the floor
    let mut st5 = at_level(0, 0);
    assert_eq!(settle(&mut st5, &tries, &miss, clock()), None);
}

#[test]
fn move_up_anyway_and_stay_here_always_work() {
    let mut st = at_level(2, 5);
    act(&mut st, LevelAction::Up, NOW);
    assert_eq!((st.level, st.since, st.held), (3, NOW, false));
    act(&mut st, LevelAction::Stay, NOW + 1);
    assert!(st.held);
    assert_eq!(st.level, 3, "staying keeps the level");
    act(&mut st, LevelAction::Up, NOW + 2);
    assert_eq!(st.level, 4, "moving up works while staying");
    act(&mut st, LevelAction::Up, NOW + 3);
    act(&mut st, LevelAction::Up, NOW + 4);
    assert_eq!(st.level, TOP, "never past the top");
    act(&mut st, LevelAction::Release, NOW + 5);
    assert!(!st.held);
}

#[test]
fn what_counts_as_right_and_how_hard_a_question_is() {
    // half right is not yet
    assert!(right(1.0));
    assert!(!right(0.5));
    assert!(!right(0.99));
    assert!(!right(0.0));
    // a review is right unless it was Again
    assert!(!review_right(Rating::Again));
    assert!(review_right(Rating::Hard));
    assert!(review_right(Rating::Good));
    assert!(review_right(Rating::Easy));
    // recognition kinds by difficulty, working kinds a step up, a mock exam one more
    assert_eq!(demand(QuestionKind::Mcq, 1, QuizKind::Practice), 1);
    assert_eq!(demand(QuestionKind::Mcq, 3, QuizKind::Practice), 3);
    assert_eq!(demand(QuestionKind::Numeric, 1, QuizKind::Practice), 2);
    assert_eq!(demand(QuestionKind::Problem, 3, QuizKind::Practice), 4);
    assert_eq!(demand(QuestionKind::Problem, 3, QuizKind::Mock), 5);
    assert_eq!(demand(QuestionKind::Mcq, 9, QuizKind::Mock), 4);
    assert_eq!(card_demand(crate::CardKind::Basic), 1);
    assert_eq!(card_demand(crate::CardKind::Problem), 2);
    // from memory: a later day than the unit was last taught, or never taught here
    let c = clock();
    assert!(from_memory(NOW, None, c));
    assert!(from_memory(NOW, Some(NOW - DAY), c));
    assert!(!from_memory(NOW, Some(NOW - H), c));
}

#[test]
fn the_seen_list_rejects_repeats_but_not_twins() {
    let seen = vec![
        seen_key("Find $y'$ for $x^2 + xy + y^2 = 7$."),
        seen_key("Which rule differentiates a product of two functions?"),
    ];
    // the same question with other spacing, case or punctuation
    assert!(repeats("find  y' for x^2+xy+y^2=7", &seen));
    // a rewording that keeps the numbers
    assert!(repeats("Which rule differentiates the product of two functions?", &seen));
    // new numbers: a twin, not a repeat
    assert!(!repeats("Find $y'$ for $x^2 + xy + y^2 = 13$.", &seen));
    // a new setting
    assert!(!repeats("A ladder slides down a wall; find how fast its top falls.", &seen));
    assert!(!repeats("anything", &[]));
    assert_eq!(seen_key("  A,  b!  "), "a b");
}
