//! The checked bank (docs/levels.md § New one like this): the step each maker writes at, which unit a combo question
//! pairs with, what an exam-style question is modelled on, and which spares a unit keeps ready.

use contract::{LikeWay, Source, SourceKind};

use crate::levels::TOP;
use crate::{DAY, Ms, Prereq, Unit};

/// A unit keeps spares only while it was touched (a first try, or tutor teaching) within this many days.
pub const ACTIVE_DAYS: i64 = 14;
/// Spares kept at the unit's working step.
pub const SAME_SPARES: usize = 2;
/// Spares kept one step above it.
pub const HARDER_SPARES: usize = 1;

/// The step a new question asks for, made `way` from a question at step `at`: the same step, the next one (Harder
/// and Combo), or exam style, which asks step 4 or 5.
pub fn level_for(way: LikeWay, at: u8) -> u8 {
    match way {
        LikeWay::Same => at.clamp(1, TOP),
        LikeWay::Harder | LikeWay::Combo => (at + 1).clamp(1, TOP),
        LikeWay::Exam => (at + 1).clamp(4, TOP),
    }
}

/// Whether CRAM keeps spares for the unit: started, not mastered or tested out, and touched within [`ACTIVE_DAYS`]
/// of `now` (`last_touch`: its latest first try or tutor teaching). Spares cost the learner's agent usage, so only
/// the units being studied get them.
pub fn active(unit: &Unit, last_touch: Option<Ms>, now: Ms) -> bool {
    unit.started_at.is_some()
        && unit.mastered_at.is_none()
        && !unit.tested_out
        && last_touch.is_some_and(|t| now - t <= ACTIVE_DAYS * DAY)
}

/// The spares a unit at `level` (steps cleared) keeps, as (step, how many): [`SAME_SPARES`] at its working step and
/// [`HARDER_SPARES`] at the step above it, when there is one.
pub fn spare_targets(level: u8) -> Vec<(u8, usize)> {
    let step = (level + 1).min(TOP);
    let mut targets = vec![(step, SAME_SPARES)];
    if step < TOP {
        targets.push((step + 1, HARDER_SPARES));
    }
    targets
}

/// The step the unit's next spare is made at: the first of its targets with fewer ready than wanted (`stock`: ready
/// spares per step), skipping the `blocked` steps (one failed lately). `None` when the pool is full.
pub fn next_spare(level: u8, stock: &[(u8, usize)], blocked: &[u8]) -> Option<u8> {
    let have = |step: u8| stock.iter().filter(|(s, _)| *s == step).map(|(_, n)| n).sum::<usize>();
    spare_targets(level).into_iter().find(|&(step, want)| have(step) < want && !blocked.contains(&step)).map(|(s, _)| s)
}

/// The unit a combo question pairs `unit_id` with: one joined to it on the map (it builds on, or it leads to).
/// Units the learner has started come first, then the ones it builds on, then by title (and id), so the choice is
/// the same every time. `None` when no unit is joined to it.
pub fn partner<'a>(unit_id: &str, units: &'a [Unit], prereqs: &[Prereq]) -> Option<&'a Unit> {
    let builds_on = |id: &str| prereqs.iter().any(|p| p.to == unit_id && p.from == id);
    let leads_to = |id: &str| prereqs.iter().any(|p| p.from == unit_id && p.to == id);
    let started = |u: &Unit| u.started_at.is_some() || u.mastered_at.is_some() || u.tested_out;
    units
        .iter()
        .filter(|u| u.id != unit_id && (builds_on(&u.id) || leads_to(&u.id)))
        .min_by_key(|u| (!started(u), !builds_on(&u.id), u.title.as_str(), u.id.as_str()))
}

/// What an exam-style question is modelled on.
#[derive(Debug, PartialEq)]
pub enum ExamModel<'a> {
    /// The course's past exams (sources tagged Past exam, on this machine).
    Past(Vec<&'a Source>),
    /// No past exam: the end-of-section exercises of the sections the unit cites, as (source, locator).
    Sections(Vec<(&'a Source, &'a str)>),
    /// Neither: the step's own description of an exam question.
    Plain,
}

/// The model for an exam-style question on `unit`, from the course's `sources`.
pub fn exam_model<'a>(unit: &'a Unit, sources: &'a [Source]) -> ExamModel<'a> {
    let readable = |s: &Source| s.accepted && !s.path.is_empty();
    let past: Vec<&Source> = sources.iter().filter(|s| s.kind == SourceKind::PastExam && readable(s)).collect();
    if !past.is_empty() {
        return ExamModel::Past(past);
    }
    let sections: Vec<(&Source, &str)> = unit
        .source_refs
        .iter()
        .filter_map(|r| {
            let s = sources.iter().find(|s| s.id == r.source_id && readable(s) && s.kind != SourceKind::Syllabus)?;
            Some((s, r.locator.as_str()))
        })
        .collect();
    if sections.is_empty() { ExamModel::Plain } else { ExamModel::Sections(sections) }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::testutil::{NOW, unit};

    fn source(id: &str, kind: SourceKind, path: &str) -> Source {
        Source {
            id: id.into(),
            course_id: "c".into(),
            name: format!("{id}.pdf"),
            kind,
            path: path.into(),
            bytes: 1,
            added_at: 0,
            accepted: true,
            priority: false,
            note: String::new(),
        }
    }

    fn edge(from: &str, to: &str) -> Prereq {
        Prereq { from: from.into(), to: to.into() }
    }

    #[test]
    fn each_maker_asks_its_own_step() {
        for at in 1..=TOP {
            assert_eq!(level_for(LikeWay::Same, at), at);
            assert_eq!(level_for(LikeWay::Harder, at), (at + 1).min(TOP));
            assert_eq!(level_for(LikeWay::Combo, at), (at + 1).min(TOP), "a combo counts at the next step");
            let exam = level_for(LikeWay::Exam, at);
            assert!((4..=TOP).contains(&exam), "exam style asks step 4 or 5, not {exam}");
        }
        assert_eq!(level_for(LikeWay::Exam, 1), 4);
        assert_eq!(level_for(LikeWay::Exam, 4), 5);
    }

    #[test]
    fn combos_pair_with_a_started_unit_joined_on_the_map() {
        let mut units: Vec<Unit> = ["a", "b", "c", "d", "lone"].iter().map(|id| unit(id, "m", 1, 0)).collect();
        // c builds on a and b, and leads to d
        let prereqs = vec![edge("a", "c"), edge("b", "c"), edge("c", "d")];
        assert_eq!(partner("c", &units, &prereqs).map(|u| u.id.as_str()), Some("a"), "builds-on first, by title");
        // started beats builds-on: d (which c leads to) is the only started neighbour
        units[3].started_at = Some(NOW);
        assert_eq!(partner("c", &units, &prereqs).map(|u| u.id.as_str()), Some("d"));
        // among started ones, a unit it builds on beats one it leads to
        units[1].started_at = Some(NOW);
        assert_eq!(partner("c", &units, &prereqs).map(|u| u.id.as_str()), Some("b"));
        // the same input gives the same answer whatever the edge order
        let mut flipped = prereqs.clone();
        flipped.reverse();
        assert_eq!(partner("c", &units, &flipped).map(|u| u.id.as_str()), Some("b"));
        // never itself, never an unjoined unit
        assert_eq!(partner("lone", &units, &prereqs), None);
        assert_eq!(partner("c", &units, &[edge("c", "c")]), None);
    }

    #[test]
    fn exam_style_follows_past_exams_and_falls_back_to_the_cited_sections() {
        let mut u = unit("u", "m", 1, 0);
        u.source_refs = vec![
            contract::SourceRef { source_id: "book".into(), locator: "§3.5".into() },
            contract::SourceRef { source_id: "gone".into(), locator: "§1".into() },
        ];
        let book = source("book", SourceKind::Other, "/data/stewart.pdf");
        let exam = source("kang", SourceKind::PastExam, "/data/kang final.pdf");
        let shared = source("old", SourceKind::PastExam, "");
        let all = vec![book.clone(), exam.clone(), shared.clone()];
        assert_eq!(exam_model(&u, &all), ExamModel::Past(vec![&all[1]]), "the past exam on this machine");
        // without a readable past exam: the end-of-section style of the sections the unit cites
        let no_exam = vec![book.clone(), shared];
        assert_eq!(exam_model(&u, &no_exam), ExamModel::Sections(vec![(&no_exam[0], "§3.5")]));
        // a past exam the learner hasn't allowed yet doesn't count
        let mut waiting = exam;
        waiting.accepted = false;
        let held = vec![book, waiting];
        assert_eq!(exam_model(&u, &held), ExamModel::Sections(vec![(&held[0], "§3.5")]));
        u.source_refs.clear();
        assert_eq!(exam_model(&u, &held), ExamModel::Plain);
    }

    #[test]
    fn only_units_being_studied_keep_spares() {
        let mut u = unit("u", "m", 1, 0);
        let lately = Some(NOW - 3 * DAY);
        assert!(!active(&u, lately, NOW), "not started");
        u.started_at = Some(NOW - 20 * DAY);
        assert!(active(&u, lately, NOW));
        assert!(active(&u, Some(NOW - ACTIVE_DAYS * DAY), NOW), "two weeks to the day still counts");
        assert!(!active(&u, Some(NOW - ACTIVE_DAYS * DAY - 1), NOW), "untouched for over two weeks");
        assert!(!active(&u, None, NOW), "never touched");
        u.mastered_at = Some(NOW - DAY);
        assert!(!active(&u, lately, NOW), "mastered");
        u.mastered_at = None;
        u.tested_out = true;
        assert!(!active(&u, lately, NOW), "tested out");
    }

    #[test]
    fn the_pool_fills_its_working_step_first_and_stops_when_full() {
        assert_eq!(spare_targets(0), vec![(1, SAME_SPARES), (2, HARDER_SPARES)]);
        assert_eq!(spare_targets(4), vec![(5, SAME_SPARES)], "no step above the top");
        assert_eq!(spare_targets(5), vec![(5, SAME_SPARES)]);
        assert_eq!(next_spare(1, &[], &[]), Some(2));
        assert_eq!(next_spare(1, &[(2, 1)], &[]), Some(2));
        assert_eq!(next_spare(1, &[(2, 2)], &[]), Some(3));
        assert_eq!(next_spare(1, &[(2, 2), (3, 1)], &[]), None, "full: nothing more is made");
        assert_eq!(next_spare(1, &[(2, 5), (3, 4)], &[]), None, "over the target is still full");
        // spares at other steps don't fill this one
        assert_eq!(next_spare(1, &[(1, 3), (4, 3)], &[]), Some(2));
        // using one makes room again (refill)
        assert_eq!(next_spare(1, &[(2, 1), (3, 1)], &[]), Some(2));
        // a step that failed lately waits; the other is still filled
        assert_eq!(next_spare(1, &[], &[2]), Some(3));
        assert_eq!(next_spare(1, &[], &[2, 3]), None);
    }
}
