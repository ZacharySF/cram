//! Short titles for courses named before the rule (`cram_core::titles`). A course with a unit title or module name
//! that is too long or cites textbook sections gets new ones once, in the background at startup while omp is
//! available, from one small worker run (prompt `prompts/title_writer.md`, host tool `submit_titles`). Its answer is
//! held to the same rule and must keep every unit title and module name in the course distinct; anything else is
//! sent back to fix, and a run that never gets it right changes nothing and tries again at the next start. Module
//! numbers ("3.") stay. A course is marked checked (`courses.titles_checked_at`) once its titles follow the rule, so
//! this runs once per course: a long name the learner gives later is theirs.
//!
//! Nothing keys on a unit's title but its content hash: pretest questions and cram sheet sections written for a unit
//! stay as fresh as they were (`priming::renamed`), and chats still named for their units follow the new names.

use std::collections::{HashMap, HashSet};
use std::time::Duration;

use contract::{Course, Effort, Event, Id, Unit};
use cram_core::titles::{TitleKind, problem, split_number};
use rusqlite::Connection;
use serde::Deserialize;
use serde_json::Value;

use crate::agent::prompts::Prompt;
use crate::agent::tools::args;
use crate::agent::workers::{Patience, Worker};
use crate::app::{AppRef, Snapshot, now_ms};
use crate::db;
use crate::error::ApiResult;
use crate::priming;

pub const TOOL: &str = "submit_titles";
/// Nobody waits on it, but a stuck one shouldn't hold omp until the next start.
const TIMEOUT: Duration = Duration::from_secs(5 * 60);

/// What a course needs renamed, in map order: units (id, title) and module names.
struct Ask {
    units: Vec<(Id, String)>,
    modules: Vec<String>,
}

impl Ask {
    fn of(units: &[Unit]) -> Ask {
        let mut modules: Vec<String> = Vec::new();
        for u in units {
            if problem(TitleKind::Module, &u.module).is_some() && !modules.contains(&u.module) {
                modules.push(u.module.clone());
            }
        }
        let units = units
            .iter()
            .filter(|u| problem(TitleKind::Unit, &u.title).is_some())
            .map(|u| (u.id.clone(), u.title.clone()))
            .collect();
        Ask { units, modules }
    }

    fn is_empty(&self) -> bool {
        self.units.is_empty() && self.modules.is_empty()
    }
}

/// The new names, checked: unit id → (title asked about, new title), and module name → new name.
#[derive(Default)]
struct Renames {
    units: HashMap<Id, (String, String)>,
    modules: HashMap<String, String>,
}

/// Every unit title in the course, then every module name, stays shortened once; see the module docs.
pub async fn shorten_all(app: &AppRef) {
    if !app.agents.info(app).await.available {
        return;
    }
    let courses = match app.db.call(|c| db::titles_unchecked(c)).await {
        Ok(ids) => ids,
        Err(e) => return tracing::warn!("listing courses whose titles to check: {}", e.message),
    };
    for id in courses {
        match shorten(app, &id).await {
            Ok(0) => {}
            Ok(n) => tracing::info!("shortened the titles of {n} units in course {id}"),
            Err(e) => tracing::warn!("shortening the titles of course {id}: {e}; they stay as they were"),
        }
    }
}

/// One course: marked checked right away when its titles follow the rule, else after its new names are applied.
/// Answers how many units changed.
async fn shorten(app: &AppRef, course_id: &str) -> Result<usize, String> {
    let id = course_id.to_owned();
    let (course, units) =
        app.db.call(move |c| Ok((db::course(c, &id)?, db::units(c, &id)?))).await.map_err(|e| e.message)?;
    let ask = Ask::of(&units);
    if ask.is_empty() {
        let id = course_id.to_owned();
        return app.db.call(move |c| db::set_titles_checked(c, &id, now_ms())).await.map(|()| 0).map_err(|e| e.message);
    }
    let mut worker = Worker::spawn(app, course_id, Prompt::TitleWriter, &[TOOL], Some(Effort::Low)).await?;
    let renames = worker
        .run(&message(&course, &units, &ask), TOOL, Patience::Within(TIMEOUT), 2, |v| validate(v, &units, &ask))
        .await;
    worker.close();
    let renames = renames?;
    let id = course_id.to_owned();
    let changed = app.db.call(move |c| apply(c, &id, &renames)).await.map_err(|e| e.message)?;
    app.emit(Event::GraphChanged { course_id: course_id.to_owned() });
    Ok(changed)
}

/// The course as the agent sees it: modules, then units with their summaries and objectives, the ones to rename marked.
fn message(course: &Course, units: &[Unit], ask: &Ask) -> String {
    let mark = |rename: bool| if rename { " · rename" } else { "" };
    let mut modules: Vec<&str> = Vec::new();
    for u in units {
        if !u.module.trim().is_empty() && !modules.contains(&u.module.as_str()) {
            modules.push(&u.module);
        }
    }
    let mut m = format!("Course: {} ({})\n\nModules:\n", course.title, course.subject);
    for name in modules {
        m.push_str(&format!("- “{name}”{}\n", mark(ask.modules.iter().any(|x| x == name))));
    }
    m.push_str("\nUnits:\n");
    for u in units {
        let rename = ask.units.iter().any(|(id, _)| *id == u.id);
        m.push_str(&format!("- unitId {} · “{}”{} · module “{}”\n", u.id, u.title, mark(rename), u.module));
        if !u.summary.trim().is_empty() {
            m.push_str(&format!("  {}\n", u.summary.split_whitespace().collect::<Vec<_>>().join(" ")));
        }
        if !u.objectives.is_empty() {
            m.push_str(&format!("  Objectives: {}\n", u.objectives.join("; ")));
        }
    }
    m.push_str(&format!(
        "\nCall `{TOOL}` once: a new title for every unit marked rename, and a new name (without its number) for \
         every module marked rename."
    ));
    m
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct UnitName {
    unit_id: String,
    title: String,
}

#[derive(Deserialize)]
struct ModuleName {
    from: String,
    title: String,
}

#[derive(Deserialize)]
struct TitlesArg {
    #[serde(default)]
    units: Vec<UnitName>,
    #[serde(default)]
    modules: Vec<ModuleName>,
}

/// Every title asked about renamed, once, by the rule; module numbers kept; no two units, or two modules, alike.
fn validate(v: Value, units: &[Unit], ask: &Ask) -> Result<Renames, String> {
    let a: TitlesArg = args(TOOL, v)?;
    let mut out = Renames::default();
    for n in a.units {
        let id = n.unit_id.trim();
        let Some((_, old)) = ask.units.iter().find(|(x, _)| x == id) else {
            return Err(format!("“{id}” is not the unitId of a unit marked rename; leave other units out."));
        };
        let title = n.title.trim().to_owned();
        if let Some(p) = problem(TitleKind::Unit, &title) {
            return Err(p);
        }
        if out.units.insert(id.to_owned(), (old.clone(), title)).is_some() {
            return Err(format!("“{old}” is renamed twice; give it one title."));
        }
    }
    if let Some((_, old)) = ask.units.iter().find(|(id, _)| !out.units.contains_key(id)) {
        return Err(format!("“{old}” is marked rename but has no new title."));
    }
    for n in a.modules {
        let from = n.from.trim();
        let Some(old) = ask.modules.iter().find(|m| m.trim() == from) else {
            return Err(format!("“{from}” is not a module marked rename; give `from` exactly as it was sent."));
        };
        let number = split_number(old).0;
        let name = split_number(n.title.trim()).1.trim();
        if name.is_empty() {
            return Err(format!("Module “{old}” needs a name."));
        }
        let title = if number.is_empty() { name.to_owned() } else { format!("{number} {name}") };
        if let Some(p) = problem(TitleKind::Module, &title) {
            return Err(p);
        }
        if out.modules.insert(old.clone(), title).is_some() {
            return Err(format!("Module “{old}” is renamed twice; give it one name."));
        }
    }
    if let Some(old) = ask.modules.iter().find(|m| !out.modules.contains_key(*m)) {
        return Err(format!("Module “{old}” is marked rename but has no new name."));
    }
    let mut titles = HashSet::new();
    for u in units {
        let title = out.units.get(&u.id).map_or(&u.title, |(_, new)| new);
        if !titles.insert(title.trim().to_lowercase()) {
            return Err(format!("Two units would be called “{title}”; every unit title in the course must differ."));
        }
    }
    // "3. Derivatives" and "4. Derivatives" read alike on the map.
    let mut modules: HashMap<String, &str> = HashMap::new();
    for u in units.iter().filter(|u| !u.module.trim().is_empty()) {
        let name = out.modules.get(&u.module).unwrap_or(&u.module);
        if modules.insert(split_number(name).1.trim().to_lowercase(), &u.module).is_some_and(|was| was != u.module) {
            return Err(format!("Two modules would be called “{name}”; every module name in the course must differ."));
        }
    }
    Ok(out)
}

/// Applies the new names to units still named as they were asked about, keeps what was written for them fresh, and
/// marks the course checked. Answers how many units changed.
fn apply(c: &mut Connection, course_id: &str, r: &Renames) -> ApiResult<usize> {
    let tx = c.transaction()?;
    let s = Snapshot::load(&tx, course_id)?;
    let mut after = s.units.clone();
    let mut changed = 0;
    for u in &mut after {
        let title = r.units.get(&u.id).filter(|(old, _)| *old == u.title).map(|(_, new)| new);
        let module = r.modules.get(&u.module);
        if title.is_none() && module.is_none() {
            continue;
        }
        if let Some(t) = title {
            u.title.clone_from(t);
        }
        if let Some(m) = module {
            u.module.clone_from(m);
        }
        db::update_unit(&tx, u)?;
        changed += 1;
    }
    let retitled: Vec<&Unit> = after.iter().filter(|u| s.unit(&u.id).is_some_and(|x| x.title != u.title)).collect();
    priming::renamed(&tx, &s, &retitled)?;
    crate::agent::chat::follow_unit_titles(&tx, course_id, &s.units, &after)?;
    db::set_titles_checked(&tx, course_id, now_ms())?;
    tx.commit()?;
    Ok(changed)
}

#[cfg(test)]
mod tests;
