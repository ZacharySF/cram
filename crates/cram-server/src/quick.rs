//! Quick cram: go over one thing with the tutor without setting up a course. It is a light course (flagged `quick`,
//! no exam, nothing to place, no map to build) holding one unit, the topic in the learner's words. Their material
//! goes in as its sources the usual way, and the usual Tutor chat teaches that unit with every tool it has; its system
//! prompt gains `prompts/quick.md`. It lists, opens and deletes like any course.

use contract::*;

use crate::agent::chat::clip;
use crate::app::{AppRef, new_id, now_ms};
use crate::db;
use crate::error::{ApiErr, ApiResult};
use crate::ops::default_settings;

/// The longest name the topic gets as the course and unit title; the whole topic stays in the unit's summary.
const TITLE_CHARS: usize = 60;
/// What a quick cram is sized for (the tutor is told 15 to 30 minutes).
const MINUTES: u16 = 20;

pub async fn create(app: &AppRef, input: NewQuickCram) -> ApiResult<QuickCram> {
    let topic = input.topic.split_whitespace().collect::<Vec<_>>().join(" ");
    if topic.is_empty() {
        return Err(ApiErr::bad("Say what you want to go over."));
    }
    let title = clip(&topic, TITLE_CHARS);
    let now = now_ms();
    let course = Course {
        id: new_id(),
        title: title.clone(),
        subject: String::new(),
        exam_at: None,
        exam_label: String::new(),
        settings: default_settings(),
        created_at: now,
        origin: None,
        share: None,
        priming: PrimingStatus::Skipped,
        visibility: Visibility::Private,
        quick: true,
    };
    let unit = Unit {
        id: new_id(),
        course_id: course.id.clone(),
        title,
        summary: format!("What the learner wants to go over, in their words: “{topic}”"),
        objectives: Vec::new(),
        est_minutes: MINUTES,
        weight: 2,
        source_refs: Vec::new(),
        module: String::new(),
        pos: None,
        tested_out: false,
        mastered_at: None,
        started_at: None,
        prior: None,
        flag: None,
        struggling: false,
        created_at: now,
    };
    for dir in [app.sources_dir(&course.id), app.chats_dir(&course.id), app.prompts_dir(&course.id)] {
        tokio::fs::create_dir_all(dir).await?;
    }
    let (c, u) = (course.clone(), unit.clone());
    app.db
        .call(move |db| {
            let tx = db.transaction()?;
            db::insert_course(&tx, &c)?;
            db::insert_unit(&tx, &u)?;
            tx.commit()?;
            Ok(())
        })
        .await?;
    app.emit(Event::CourseChanged { course_id: course.id.clone() });
    app.graph_changed(&course.id);
    Ok(QuickCram { course, unit })
}

#[cfg(test)]
mod tests;
