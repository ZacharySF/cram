//! Shaky parts (docs/notes.md § "Studying the notes"): a unit with parts of its notes marked Shaky comes back in the
//! plan as a short step that opens its notes at the first shaky part, just before the unit's next quiz (its
//! checkpoint or a practice quiz on it), else first thing today. Got it on the last shaky part clears it; that day
//! the step stays, done.

use contract::PlanItemKind;

use crate::plan::item;
use crate::{Clock, CourseView, Id, Ms, Plan};

/// Minutes per shaky part, and the most the step plans.
const PART_MINUTES: u16 = 5;
const MAX_MINUTES: u16 = 15;

/// One unit's shaky parts, as stored.
#[derive(Debug, Clone, PartialEq)]
pub struct ShakyUnit {
    pub unit_id: Id,
    /// The parts still marked Shaky.
    pub parts: Vec<String>,
    /// When a part once Shaky was last marked Got it.
    pub cleared_at: Option<Ms>,
}

/// Puts each shaky unit's step in the plan (see the module docs).
pub fn bring_back(p: &mut Plan, view: &CourseView, shaky: &[ShakyUnit], clock: Clock) {
    if p.days.is_empty() {
        return;
    }
    let today = clock.day_number(clock.now);
    for s in shaky {
        let Some(unit) = view.units.iter().find(|u| u.id == s.unit_id) else { continue };
        let cleared_today = s.cleared_at.is_some_and(|at| clock.day_number(at) == today);
        if s.parts.is_empty() && !cleared_today {
            continue;
        }
        let parts = u16::try_from(s.parts.len()).unwrap_or(u16::MAX);
        let minutes = PART_MINUTES.saturating_mul(parts).clamp(PART_MINUTES, MAX_MINUTES);
        let mut step =
            item(PlanItemKind::Shaky, Some(unit.id.clone()), format!("Shaky parts: {}", unit.title), minutes);
        if s.parts.is_empty() {
            step.done = true;
            p.days[0].items.insert(0, step);
            continue;
        }
        let next_quiz = p.days.iter().enumerate().find_map(|(d, day)| {
            day.items
                .iter()
                .position(|it| {
                    !it.done
                        && it.unit_id.as_deref() == Some(unit.id.as_str())
                        && matches!(it.kind, PlanItemKind::Checkpoint | PlanItemKind::Practice)
                })
                .map(|i| (d, i))
        });
        let (d, i) = next_quiz.unwrap_or((0, 0));
        p.days[d].items.insert(i, step);
    }
}

#[cfg(test)]
mod tests;
