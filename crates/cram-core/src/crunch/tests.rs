use super::*;
use crate::graph::unit_states;
use crate::testutil::*;
use crate::{Gating, HOUR, Prereq, UnitStatus};
use contract::{Prior, PriorSource};

fn view<'a>(course: &'a Course, units: &'a [Unit], prereqs: &'a [Prereq]) -> CourseView<'a> {
    CourseView { course, units, prereqs, cards: &[], checkpoints: &[], weights: &crate::fsrs::DEFAULT_WEIGHTS }
}

fn at(now: Ms) -> Clock {
    Clock { now, offset_min: 0 }
}

/// `n` units in one chain-free module, weights cycling 1–3.
fn units(n: usize) -> Vec<Unit> {
    (0..n).map(|i| unit(&format!("u{i:02}"), "M", (i % 3 + 1) as u8, NOW + i as Ms)).collect()
}

fn primed(mut course: Course) -> Course {
    course.priming = PrimingStatus::Done;
    course
}

fn kinds(p: &Plan, day: usize) -> Vec<PlanItemKind> {
    p.days[day].items.iter().map(|it| it.kind).collect()
}

fn all_items(p: &Plan) -> impl Iterator<Item = &PlanItem> {
    p.days.iter().flat_map(|d| &d.items)
}

fn depth_of(p: &Plan, id: &str) -> Option<Depth> {
    p.units.iter().find(|u| u.unit_id == id).and_then(|u| u.depth)
}

/// Every covered unit's lesson is planned, for its minutes, before the exam.
fn assert_lessons_match(p: &Plan) {
    for u in &p.units {
        let planned: u16 = all_items(p)
            .filter(|it| it.unit_id.as_deref() == Some(u.unit_id.as_str()))
            .filter(|it| matches!(it.kind, PlanItemKind::OnceOver | PlanItemKind::Learn))
            .map(|it| it.minutes)
            .sum();
        assert_eq!(planned, if u.depth.is_some() { u.minutes } else { 0 }, "{}", u.unit_id);
    }
    for d in &p.days {
        let used: u32 = d.items.iter().map(|it| u32::from(it.minutes)).sum();
        assert!(used <= u32::from(d.available), "{} uses {used} of {}", d.day, d.available);
    }
}

#[test]
fn horizon_counts_windows_sleep_and_caps() {
    // Monday 10:00, exam Wednesday 08:00, bed 23:30, wake 07:30, 60 min a day.
    let course = course(Some(NOW + 46 * HOUR));
    let h = horizon(&course, &[], clock());
    assert_eq!(h.nights, 2);
    assert_eq!(h.mode, PlanMode::Short);
    let days: Vec<(&str, u32, bool)> = h.days.iter().map(|d| (d.day.as_str(), d.minutes, d.exam_day)).collect();
    // Exam morning: up at 06:45 (75 min before), study until the 15-minute buffer.
    assert_eq!(days, [("2026-12-07", 60, false), ("2026-12-08", 60, false), ("2026-12-09", 60, true)]);
    assert_eq!(h.usable_minutes, 180);
    // The night before keeps 7 hours: bed by 23:45 at the latest, so the usual 23:30 holds.
    assert_eq!(hhmm(h.days[1].bedtime.unwrap(), clock(), true), "23:30");
    // A day override replaces the cap.
    let o = [DayOverride { day: "2026-12-08".into(), minutes: 300 }];
    assert_eq!(horizon(&course, &o, clock()).days[1].minutes, 300);
    // A late bedtime is pulled in to protect the night before.
    let mut late = course.clone();
    late.settings.bedtime = "01:30".into();
    let h = horizon(&late, &o, clock());
    assert_eq!(hhmm(h.days[1].bedtime.unwrap(), clock(), true), "23:45");
    assert_eq!(h.days[1].minutes, 300);
    // No exam: Open. A passed exam: After.
    assert_eq!(horizon(&crate::testutil::course(None), &[], clock()).mode, PlanMode::Open);
    assert_eq!(horizon(&crate::testutil::course(Some(NOW - HOUR)), &[], clock()).mode, PlanMode::After);
}

#[test]
fn modes_follow_nights_and_minutes() {
    let mode = |exam: Ms, now: Ms| horizon(&course(Some(exam)), &[], at(now)).mode;
    // Exam at 17:00 today, 10:00 now: no night left.
    assert_eq!(mode(NOW + 7 * HOUR, NOW), PlanMode::Sprint);
    // Within 90 minutes, or under an hour of study: last look.
    assert_eq!(mode(NOW + 80 * 60_000, NOW), PlanMode::LastLook);
    assert_eq!(mode(NOW + 22 * HOUR, NOW), PlanMode::OneNight);
    assert_eq!(mode(NOW + 46 * HOUR, NOW), PlanMode::Short);
    assert_eq!(mode(NOW + 70 * HOUR, NOW), PlanMode::Short);
    assert_eq!(mode(NOW + 94 * HOUR, NOW), PlanMode::Full);
    // 02:00 the night before an 08:00 exam: no sleep counted any more, an hour of study in the morning.
    assert_eq!(mode(NOW + 22 * HOUR, NOW + 16 * HOUR), PlanMode::Sprint);
}

#[test]
fn last_look_plans_no_new_topics() {
    let course = primed(course(Some(NOW + 80 * 60_000)));
    let us = units(5);
    let p = plan::build(&view(&course, &us, &[]), &[], &[], clock());
    assert_eq!(p.mode, PlanMode::LastLook);
    assert_eq!(kinds(&p, 0), [PlanItemKind::LastLook, PlanItemKind::Review]);
    assert_eq!(p.days[0].items[0].minutes, 20);
    assert!(!all_items(&p).any(|it| matches!(it.kind, PlanItemKind::Learn | PlanItemKind::OnceOver)));
    assert!(p.headline.contains("no new topics"), "{}", p.headline);
    // The exam is close: Begin opens the last look whatever the plan says.
    let blocks = session(&view(&course, &us, &[]), &p, 30, clock());
    assert_eq!(
        blocks.iter().map(|b| (b.kind, b.minutes)).collect::<Vec<_>>(),
        [(PlanItemKind::LastLook, 20), (PlanItemKind::Review, 10)]
    );
}

#[test]
fn sprint_covers_everything_then_recap_and_last_look() {
    // 10:00, exam 17:00 today: 6 h 45 of study, uncapped on exam day.
    let course = primed(course(Some(NOW + 7 * HOUR)));
    let us = units(6);
    let p = plan::build(&view(&course, &us, &[]), &[], &[], clock());
    assert_eq!(p.mode, PlanMode::Sprint);
    assert_eq!(p.days.len(), 1);
    assert!(p.days[0].is_exam_day);
    let k = kinds(&p, 0);
    assert_eq!(&k[k.len() - 2..], [PlanItemKind::Recap, PlanItemKind::LastLook]);
    assert!(k.contains(&PlanItemKind::Break));
    // Sprint lessons are condensed at most.
    assert!(p.units.iter().all(|u| u.depth.is_some_and(|d| d <= Depth::Condensed)));
    assert!(p.units.iter().any(|u| u.depth == Some(Depth::Condensed)));
    assert_lessons_match(&p);
}

#[test]
fn one_night_ends_with_bedtime_recall_and_warms_up() {
    // Monday 21:30 (UTC), exam Tuesday 08:00.
    let now = NOW + 11 * HOUR + 30 * 60_000;
    let mut course = primed(course(Some(NOW + 22 * HOUR)));
    course.settings.daily_minutes = [180; 7];
    let us = units(8);
    let p = plan::build(&view(&course, &us, &[]), &[], &[], at(now));
    assert_eq!(p.mode, PlanMode::OneNight);
    assert_eq!(p.days.len(), 2);
    let tonight = &p.days[0];
    assert_eq!(tonight.bedtime.as_deref(), Some("23:30"));
    assert_eq!(tonight.available, 120);
    let last = tonight.items.last().unwrap();
    assert_eq!((last.kind, last.title.as_str()), (PlanItemKind::Recap, "Recall tonight's units before bed"));
    assert_eq!(kinds(&p, 1), [PlanItemKind::Warmup]);
    assert!(p.units.iter().all(|u| u.depth.is_some()));
    assert_lessons_match(&p);
}

#[test]
fn the_floor_covers_all_26_units_with_one_night_left() {
    // Monday 21:30, exam Tuesday 08:00: 2 h tonight, warm-up in the morning.
    let now = NOW + 11 * HOUR + 30 * 60_000;
    let mut course = primed(course(Some(NOW + 22 * HOUR)));
    course.settings.daily_minutes = [180; 7];
    let us = units(26);
    let prereqs: Vec<Prereq> = (1..26).map(|i| edge(&format!("u{:02}", i - 1), &format!("u{i:02}"))).collect();
    let p = plan::build(&view(&course, &us, &prereqs), &[], &[], at(now));
    assert_eq!(p.mode, PlanMode::OneNight);
    assert_eq!(p.units.len(), 26);
    assert!(p.units.iter().all(|u| u.depth == Some(Depth::OnceOver)), "{:?}", p.units);
    assert!(matches!(p.fit, PlanFit::Tight | PlanFit::Comfortable));
    assert!(p.headline.contains("Every one of the 26 units gets a once-over"), "{}", p.headline);
    // Prerequisite order holds.
    let order: Vec<&str> = p.units.iter().map(|u| u.unit_id.as_str()).collect();
    let mut sorted = order.clone();
    sorted.sort_unstable();
    assert_eq!(order, sorted);
    assert_lessons_match(&p);
}

#[test]
fn units_are_skipped_only_when_the_floor_does_not_fit() {
    // 10:00, exam 13:00: 105 minutes of study, one recap and the last look: about 50 minutes of lessons.
    let course = primed(course(Some(NOW + 3 * HOUR)));
    let mut us = units(26);
    us[0].flag = Some(UnitFlag::Pinned);
    us[1].flag = Some(UnitFlag::Excluded);
    let v = view(&course, &us, &[]);
    let p = plan::build(&v, &[], &[], clock());
    assert_eq!(p.mode, PlanMode::Sprint);
    assert_eq!(p.units.len(), 25, "excluded units never appear");
    assert!(!p.units.iter().any(|u| u.unit_id == "u01"));
    let covered: Vec<&UnitCoverage> = p.units.iter().filter(|u| u.depth.is_some()).collect();
    assert!(!covered.is_empty() && covered.len() < 25);
    // Under 2 h: essentials only; the pinned weight-1 unit is in, then the densest (heaviest per minute), so no other
    // weight-1 unit and every weight-3 one.
    assert!(covered.iter().all(|u| u.depth == Some(Depth::OnceOver)));
    assert_eq!(depth_of(&p, "u00"), Some(Depth::OnceOver));
    let weight = |id: &str| us.iter().find(|u| u.id == id).unwrap().weight;
    assert!(us.iter().filter(|u| u.weight == 3).all(|u| depth_of(&p, &u.id).is_some()));
    let light = covered.iter().any(|u| u.unit_id != "u00" && weight(&u.unit_id) == 1);
    assert!(!light || us.iter().filter(|u| u.weight == 2 && u.id != "u01").all(|u| depth_of(&p, &u.id).is_some()));
    assert!(matches!(p.fit, PlanFit::Over { short_minutes } if short_minutes > 0));
    assert!(p.headline.contains("you'll skip"), "{}", p.headline);
    assert!(p.one_more_hour.is_some());
    // Skipped units' cards wait until after the exam.
    let scope = review_scope_for(&v, &[], clock()).unwrap();
    assert!(scope.contains(&"u00".to_string()) && !scope.contains(&"u01".to_string()));
    assert_eq!(scope.len(), covered.len());
    assert_lessons_match(&p);

    // With the whole day it fits: nothing skipped.
    let course = primed(crate::testutil::course(Some(NOW + 9 * HOUR)));
    let p = plan::build(&view(&course, &us, &[]), &[], &[], clock());
    assert!(p.units.iter().all(|u| u.depth.is_some()));
}

#[test]
fn pins_are_deepened_first() {
    let mut course = primed(course(Some(NOW + 46 * HOUR)));
    course.settings.daily_minutes = [120; 7];
    let mut us = units(10);
    // A weight-1 unit nobody depends on: last by density, first when pinned.
    us[0].flag = Some(UnitFlag::Pinned);
    let p = plan::build(&view(&course, &us, &[]), &[], &[], clock());
    assert!(depth_of(&p, "u00") > Some(Depth::OnceOver), "{:?}", p.units);
    assert!(p.units.iter().find(|u| u.unit_id == "u00").unwrap().pinned);
    us[0].flag = None;
    let p = plan::build(&view(&course, &us, &[]), &[], &[], clock());
    assert_eq!(depth_of(&p, "u00"), Some(Depth::OnceOver));
}

#[test]
fn short_mode_spaces_reviews_and_gates_the_mini_mock() {
    let mut course = primed(course(Some(NOW + 46 * HOUR)));
    course.settings.daily_minutes = [300; 7];
    // Few units, lots of time: most are learned in depth, so the mini mock runs.
    let us = units(4);
    let p = plan::build(&view(&course, &us, &[]), &[], &[], clock());
    assert_eq!(p.mode, PlanMode::Short);
    assert!(kinds(&p, 1).contains(&PlanItemKind::MiniMock));
    assert_eq!(p.days[1].items[0].title, "Spaced review: earlier days' units");
    assert!(!kinds(&p, 0).iter().any(|k| *k == PlanItemKind::Review && p.days[0].items[0].title.starts_with("Spaced")));
    assert_eq!(kinds(&p, 2), [PlanItemKind::Warmup]);
    assert!(p.units.iter().all(|u| u.depth > Some(Depth::OnceOver)));
    assert_lessons_match(&p);
    // Many units, little time: mostly once-overs, no mini mock.
    course.settings.daily_minutes = [60; 7];
    let us = units(20);
    let p = plan::build(&view(&course, &us, &[]), &[], &[], clock());
    assert!(!all_items(&p).any(|it| it.kind == PlanItemKind::MiniMock));
    assert!(p.notes.iter().any(|n| n.starts_with("No mini mock")));
    assert_lessons_match(&p);
}

#[test]
fn full_over_keeps_rituals_and_triages() {
    // 10 days, 60 minutes a day, 20 units of 45 minutes: the classic plan does not fit.
    let mut course = primed(course(Some(NOW + 10 * DAY - 2 * HOUR)));
    course.settings.daily_minutes = [60; 7];
    let us = units(20);
    let p = plan::build(&view(&course, &us, &[]), &[], &[], clock());
    assert_eq!(p.mode, PlanMode::FullOver);
    assert!(all_items(&p).any(|it| it.kind == PlanItemKind::Mock));
    let eve = &p.days[p.days.len() - 2];
    assert!(eve.items.iter().any(|it| it.kind == PlanItemKind::Consolidate));
    assert!(p.days.last().unwrap().is_exam_day);
    assert!(p.units.iter().all(|u| u.depth.is_some()), "every unit still gets a once-over");
    assert_lessons_match(&p);
}

#[test]
fn full_and_open_keep_the_classic_plan_and_describe_it() {
    let course = primed(course(Some(NOW + 20 * DAY)));
    let us = units(3);
    let p = plan::build(&view(&course, &us, &[]), &[], &[], clock());
    assert_eq!(p.mode, PlanMode::Full);
    assert_eq!(p.coverage, 1.0);
    assert_eq!(p.units.len(), 3);
    assert!(p.headline.contains("every unit fits"), "{}", p.headline);
    assert!(p.usable_minutes > 0);
    let p = plan::build(&view(&primed(course_open()), &us, &[]), &[], &[], clock());
    assert_eq!(p.mode, PlanMode::Open);
    assert_eq!(p.days.len(), 14);
}

fn course_open() -> Course {
    course(None)
}

#[test]
fn after_the_exam_plans_reviews_only() {
    let course = primed(course(Some(NOW - HOUR)));
    let us = units(3);
    let cards = [reviewed_card("k", "u00", 2.0, 3.0)];
    let v = CourseView {
        course: &course,
        units: &us,
        prereqs: &[],
        cards: &cards,
        checkpoints: &[],
        weights: &crate::fsrs::DEFAULT_WEIGHTS,
    };
    let p = plan::build(&v, &[], &[], clock());
    assert_eq!(p.mode, PlanMode::After);
    assert_eq!(p.days.len(), 1);
    assert_eq!(kinds(&p, 0), [PlanItemKind::Review]);
    assert!(p.units.is_empty());
    assert_eq!(review_scope_for(&v, &[], clock()), None);
}

#[test]
fn auto_gating_opens_covered_units_when_time_is_short() {
    let us = vec![unit("a", "M", 2, NOW), unit("b", "M", 2, NOW + 1), unit("c", "M", 2, NOW + 2)];
    let prereqs = [edge("a", "b"), edge("b", "c")];
    let status = |gating: Gating, exam: Ms| {
        let mut course = course(Some(exam));
        course.settings.gating = gating;
        unit_states(&view(&course, &us, &prereqs), clock()).into_iter().map(|s| s.status).collect::<Vec<_>>()
    };
    let soon = NOW + 46 * HOUR;
    assert_eq!(status(Gating::Strict, soon), [UnitStatus::Ready, UnitStatus::Locked, UnitStatus::Locked]);
    assert_eq!(status(Gating::Auto, soon), [UnitStatus::Ready; 3]);
    // Plenty of time: Auto is Strict.
    assert_eq!(status(Gating::Auto, NOW + 20 * DAY), [UnitStatus::Ready, UnitStatus::Locked, UnitStatus::Locked]);
    // Deepened units fold their unmet prerequisites in as refreshers.
    let mut course = primed(course(Some(soon)));
    course.settings.daily_minutes = [90; 7];
    let p = plan::build(&view(&course, &us, &prereqs), &[], &[], clock());
    let deep: Vec<&UnitCoverage> = p.units.iter().filter(|u| u.depth > Some(Depth::OnceOver)).collect();
    assert!(!deep.is_empty());
    for u in deep {
        for r in &u.refreshers {
            assert!(depth_of(&p, r) < Some(Depth::Condensed));
        }
    }
}

#[test]
fn a_session_follows_the_plan_with_recall_breaks_and_recap() {
    let mut course = primed(course(Some(NOW + 46 * HOUR)));
    course.settings.daily_minutes = [240; 7];
    let us = units(12);
    let v = view(&course, &us, &[]);
    let p = plan::build(&v, &[], &[], clock());
    let blocks = session(&v, &p, 120, clock());
    let total: u16 = blocks.iter().map(|b| b.minutes).sum();
    assert_eq!(total, 120);
    assert_eq!(blocks.last().unwrap().kind, PlanItemKind::Recap);
    assert!(blocks.iter().any(|b| b.kind == PlanItemKind::Break));
    assert!(blocks.iter().any(|b| b.kind == PlanItemKind::Review));
    // Lessons come in plan order.
    let planned: Vec<&str> = all_items(&p)
        .filter(|it| matches!(it.kind, PlanItemKind::OnceOver | PlanItemKind::Learn))
        .filter_map(|it| it.unit_id.as_deref())
        .collect();
    let started: Vec<&str> = blocks.iter().filter_map(|b| b.unit_id.as_deref()).collect();
    assert_eq!(started, planned[..started.len()]);
    assert!(blocks.iter().all(|b| b.status == CramBlockStatus::Pending));
    // Fifteen minutes: lessons only.
    let short = session(&v, &p, 15, clock());
    assert_eq!(short.iter().map(|b| b.minutes).sum::<u16>(), 15);
    assert!(short.iter().all(|b| b.kind != PlanItemKind::Recap));
}

// ───────────────────────────── MATH 151 ─────────────────────────────

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct Fixture {
    exam_at: Ms,
    daily_minutes: [u16; 7],
    mock_exam_days_before: u8,
    units: Vec<FixtureUnit>,
    prereqs: Vec<(String, String)>,
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct FixtureUnit {
    id: String,
    title: String,
    module: String,
    weight: u8,
    est_minutes: u16,
    started_at: Option<Ms>,
    prior: Option<String>,
    created_at: Ms,
}

/// MATH 151 as it is in the live library on Tue Dec 8 (26 units, 29 prerequisites, priming done).
fn math151() -> (Course, Vec<Unit>, Vec<Prereq>) {
    let f: Fixture = serde_json::from_str(include_str!("../../tests/fixtures/math151.json")).unwrap();
    let mut course = primed(course(Some(f.exam_at)));
    course.title = "MATH 151".into();
    course.settings.daily_minutes = f.daily_minutes;
    course.settings.mock_exam_days_before = f.mock_exam_days_before;
    course.settings.gating = Gating::Auto;
    let units = f
        .units
        .into_iter()
        .map(|u| Unit {
            title: u.title,
            est_minutes: u.est_minutes,
            started_at: u.started_at,
            prior: u.prior.map(|level| Prior {
                level: match level.as_str() {
                    "known" => Familiarity::Known,
                    "partial" => Familiarity::Partial,
                    _ => Familiarity::New,
                },
                source: PriorSource::Asked,
                missed_objectives: Vec::new(),
                at: u.created_at,
            }),
            ..unit(&u.id, &u.module, u.weight, u.created_at)
        })
        .collect();
    let prereqs = f.prereqs.into_iter().map(|(from, to)| Prereq { from, to }).collect();
    (course, units, prereqs)
}

/// Tue Dec 8 2026, 21:30 in College Station (UTC-6).
fn tuesday_night() -> Clock {
    Clock { now: 20_795 * DAY + 27 * HOUR + 30 * 60_000, offset_min: -360 }
}

#[test]
fn math151_tuesday_night() {
    let (course, units, prereqs) = math151();
    assert_eq!((units.len(), prereqs.len()), (26, 29));
    let clock = tuesday_night();
    assert_eq!(clock.today(), "2026-12-08");
    let v = view(&course, &units, &prereqs);
    let p = plan::build(&v, &[], &[], clock);

    eprintln!(
        "{}\nmode {:?}, usable {} min, coverage {:.0}%",
        p.headline,
        p.mode,
        p.usable_minutes,
        p.coverage * 100.0
    );
    for d in &p.days {
        eprintln!(
            "{} ({} min{}{})",
            d.day,
            d.available,
            d.bedtime.as_ref().map_or(String::new(), |b| format!(", bed {b}")),
            if d.is_exam_day { ", exam" } else { "" }
        );
        for it in &d.items {
            eprintln!("  {:>3}  {}", it.minutes, it.title);
        }
    }
    for n in &p.notes {
        eprintln!("note: {n}");
    }
    eprintln!(
        "one more hour: {:?}",
        p.one_more_hour.as_ref().and_then(|id| units.iter().find(|u| &u.id == id)).map(|u| &u.title)
    );

    assert_eq!(p.mode, PlanMode::Short);
    assert_eq!(p.days.iter().map(|d| d.day.as_str()).collect::<Vec<_>>(), ["2026-12-08", "2026-12-09", "2026-12-10"]);
    // Every unit, vectors and limits included, gets at least a once-over.
    assert_eq!(p.units.len(), 26);
    assert!(p.units.iter().all(|u| u.depth.is_some()), "{:?}", p.units);
    for id in ["01M982F70KPXHNJ7A2J90ZHPHP", "01M982F70KT46GWETTYDNJTD8G"] {
        assert!(all_items(&p).any(|it| it.unit_id.as_deref() == Some(id)), "{id} planned");
    }
    // Deepened: the heavy post-midterm units (and a prerequisite they lean on); nothing light.
    let unit_of = |id: &str| units.iter().find(|u| u.id == id).unwrap();
    let deep: Vec<&UnitCoverage> = p.units.iter().filter(|u| u.depth > Some(Depth::OnceOver)).collect();
    assert!(deep.iter().all(|u| unit_of(&u.unit_id).weight >= 2), "{deep:?}");
    let heavy_late = deep
        .iter()
        .filter(|u| {
            let unit = unit_of(&u.unit_id);
            unit.weight == 3 && ["3.", "4.", "5."].iter().any(|m| unit.module.starts_with(m))
        })
        .count();
    assert!(heavy_late >= 3 && heavy_late * 2 > deep.len(), "{deep:?}");
    // Lessons follow prerequisites: the chain rule before related rates, etc.
    let position = |id: &str| p.units.iter().position(|u| u.unit_id == id).unwrap();
    for (from, to) in prereqs.iter().map(|e| (e.from.as_str(), e.to.as_str())) {
        assert!(position(from) < position(to), "{} before {}", unit_of(from).title, unit_of(to).title);
    }
    // The mini mock runs only when 60% are learned beyond a once-over by Wednesday evening.
    let share = deep.len() as f64 / 26.0;
    assert_eq!(all_items(&p).any(|it| it.kind == PlanItemKind::MiniMock), share >= 0.6);
    // Thursday: the warm-up, and nothing new.
    let thursday = &p.days[2];
    assert!(thursday.is_exam_day);
    assert_eq!(kinds(&p, 2), [PlanItemKind::Warmup]);
    assert_eq!(p.days[0].bedtime.as_deref(), Some("23:30"));
    assert_lessons_match(&p);
    // Auto gating: nothing covered is locked.
    assert!(unit_states(&v, clock).iter().all(|s| s.status != UnitStatus::Locked));
}

#[test]
fn math151_sessions_tonight_fill_the_time_in_plan_order() {
    let (course, units, prereqs) = math151();
    let clock = tuesday_night();
    let v = view(&course, &units, &prereqs);
    let p = plan::build(&v, &[], &[], clock);
    // Lessons not yet done, in plan order (tonight first, then Wednesday). Nothing was practiced today, so tonight
    // starts with the plan's first item: Computing limits and the Squeeze Theorem.
    let tonight: Vec<&str> = all_items(&p)
        .filter(|it| !it.done && matches!(it.kind, PlanItemKind::OnceOver | PlanItemKind::Learn))
        .filter_map(|it| it.unit_id.as_deref())
        .collect();
    assert_eq!(tonight[0], "01M982F70KT46GWETTYDNJTD8G");
    // Vectors was opened today (started_at) but nothing of it practiced: still open.
    assert!(tonight.contains(&"01M982F70KPXHNJ7A2J90ZHPHP"));
    for minutes in [15u16, 20, 30, 45, 59, 60, 90, 120] {
        let blocks = session(&v, &p, minutes, clock);
        let line: Vec<String> = blocks.iter().map(|b| format!("{}:{}", b.minutes, b.title)).collect();
        eprintln!("{minutes}: {}", line.join(" | "));
        assert_eq!(blocks.iter().map(|b| b.minutes).sum::<u16>(), minutes, "{line:?}");
        let studied: u16 = blocks
            .iter()
            .filter(|b| matches!(b.kind, PlanItemKind::OnceOver | PlanItemKind::Learn))
            .map(|b| b.minutes)
            .sum();
        let recap = blocks.iter().find(|b| b.kind == PlanItemKind::Recap).map_or(0, |b| b.minutes);
        assert!(recap <= RECAP_MINUTES && recap <= studied.div_ceil(6), "{line:?}");
        // The plan's open lessons, in order from the first, none skipped over.
        let started: Vec<&str> = blocks.iter().filter_map(|b| b.unit_id.as_deref()).collect();
        assert!(!started.is_empty());
        assert_eq!(started, tonight[..started.len()], "{line:?}");
    }

    // A card of the first unit reviewed today: its once-over is done and the session starts with the next one.
    let mut card = reviewed_card("k", "01M982F70KT46GWETTYDNJTD8G", 1.0, 0.0);
    card.memory.last_review = Some(clock.now - 30 * 60_000);
    let cards = [card];
    let v = CourseView { cards: &cards, ..v };
    let p = plan::build(&v, &[], &[], clock);
    let first = all_items(&p).find(|it| it.unit_id.as_deref() == Some("01M982F70KT46GWETTYDNJTD8G")).unwrap();
    assert!(first.done);
    let blocks = session(&v, &p, 30, clock);
    assert_eq!(blocks[0].unit_id.as_deref(), Some(tonight[1]));
}
