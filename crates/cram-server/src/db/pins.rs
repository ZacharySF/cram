//! Pinned units when the map turned vertical. The map used to flow left to right (dagre `rankdir: 'LR'`) and now flows
//! top to bottom (`'TB'`, web/src/lib/components/map/layout.ts). A pin is the unit's centre in map coordinates, so a
//! pin saved across lands in a meaningless spot on the vertical map. Turning one keeps where it sat in the flow:
//! its rank (how far along the prerequisites it was) becomes its height, and its place within the rank becomes its
//! left-to-right place, each rescaled from the old layout's spacing to the new one's so cards neither overlap nor
//! drift apart.

use contract::Pos;
use rusqlite::{Connection, params};

/// The schema version that was current when the map turned vertical: a library below it has only ever been shown
/// the map left to right, so its pins are all across ones.
pub const TURNED_DOWN_AT: i64 = 13;

/// A card's size and the gaps between cards, as layout.ts lays them out, across (before) and down (now).
const NODE_W: f64 = 200.0;
const NODE_H: f64 = 104.0;
const MARGIN: f64 = 24.0;
const ACROSS: Spacing = Spacing { nodesep: 26.0, ranksep: 74.0 };
const DOWN: Spacing = Spacing { nodesep: 28.0, ranksep: 70.0 };

struct Spacing {
    /// between cards in one rank
    nodesep: f64,
    /// between ranks
    ranksep: f64,
}

/// A pin saved on the left-to-right map, moved to the same place in the top-to-bottom one.
pub fn across_to_down(p: Pos) -> Pos {
    // Across, ranks step along x by a card's width plus the rank gap, and cards in a rank along y by a card's
    // height plus the card gap; the first card's centre sits a margin plus half a card in from the corner.
    let rank = (p.x - MARGIN - NODE_W / 2.0) / (NODE_W + ACROSS.ranksep);
    let place = (p.y - MARGIN - NODE_H / 2.0) / (NODE_H + ACROSS.nodesep);
    Pos {
        x: MARGIN + NODE_W / 2.0 + place * (NODE_W + DOWN.nodesep),
        y: MARGIN + NODE_H / 2.0 + rank * (NODE_H + DOWN.ranksep),
    }
}

/// Turns every pinned unit in the library from the across layout to the down one.
pub fn turn_down(c: &Connection) -> rusqlite::Result<usize> {
    let pinned: Vec<(String, String)> = c
        .prepare("SELECT id, pos FROM units WHERE pos IS NOT NULL AND pos != 'null'")?
        .query_map([], |r| Ok((r.get(0)?, r.get(1)?)))?
        .collect::<rusqlite::Result<_>>()?;
    let mut turned = 0;
    for (id, json) in pinned {
        // A pin that doesn't parse can't be placed either way; it is left for the map to ignore as before.
        let Ok(p) = serde_json::from_str::<Pos>(&json) else { continue };
        let down = serde_json::to_string(&across_to_down(p)).unwrap_or(json);
        turned += c.execute("UPDATE units SET pos = ?1 WHERE id = ?2", params![down, id])?;
    }
    Ok(turned)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::{self, Db};

    fn near(a: Pos, b: Pos) -> bool {
        (a.x - b.x).abs() < 1e-6 && (a.y - b.y).abs() < 1e-6
    }

    #[test]
    fn the_first_card_stays_in_the_corner_and_ranks_become_rows() {
        let first = Pos { x: MARGIN + NODE_W / 2.0, y: MARGIN + NODE_H / 2.0 };
        assert!(near(across_to_down(first), first));
        // one rank further along: one row further down, same column
        let next_rank = across_to_down(Pos { x: first.x + NODE_W + ACROSS.ranksep, y: first.y });
        assert!(near(next_rank, Pos { x: first.x, y: first.y + NODE_H + DOWN.ranksep }));
        // the next card in the same rank: one column to the right, same row, with room for a card between
        let beside = across_to_down(Pos { x: first.x, y: first.y + NODE_H + ACROSS.nodesep });
        assert!(near(beside, Pos { x: first.x + NODE_W + DOWN.nodesep, y: first.y }));
        assert!(beside.x - first.x >= NODE_W, "neighbours in a rank don't overlap");
    }

    /// A library from before the vertical map (schema 12) keeps its pins, turned; an unpinned unit stays unpinned,
    /// and opening the upgraded library again turns nothing twice.
    #[tokio::test]
    async fn pins_are_turned_once_when_an_old_library_opens() {
        let dir = std::env::temp_dir().join(format!("cram-pins-{}", crate::app::new_id()));
        std::fs::create_dir_all(&dir).expect("dir");
        let path = dir.join("cram.db");
        let across = Pos { x: 124.0 + 2.0 * 274.0, y: 76.0 + 130.0 };
        {
            let c = Connection::open(&path).expect("open");
            for sql in &db::MIGRATIONS[..usize::try_from(TURNED_DOWN_AT - 1).expect("index")] {
                c.execute_batch(sql).expect("old migration");
            }
            c.pragma_update(None, "user_version", TURNED_DOWN_AT - 1).expect("version");
            c.execute(
                "INSERT INTO courses (id, title, subject, exam_label, settings, created_at) \
                 VALUES ('c', 'Old', 'MATH 151', '', ?1, 1)",
                params![serde_json::to_string(&crate::ops::default_settings()).expect("settings")],
            )
            .expect("course");
            for (id, pos) in [("pinned", Some(serde_json::to_string(&across).expect("pos"))), ("free", None)] {
                c.execute(
                    "INSERT INTO units (id, course_id, title, summary, objectives, est_minutes, weight, source_refs, \
                     module, pos, created_at) VALUES (?1, 'c', ?1, '', '[]', 30, 2, '[]', '', ?2, 1)",
                    params![id, pos],
                )
                .expect("unit");
            }
        }
        let down = across_to_down(across);
        assert!(near(down, Pos { x: 124.0 + 228.0, y: 76.0 + 2.0 * 174.0 }), "third rank, second card");

        let db = Db::open(&path).expect("migrate");
        let units = db.call(|c| Ok((db::unit(c, "pinned")?.pos, db::unit(c, "free")?.pos))).await.expect("read");
        assert!(units.0.is_some_and(|p| near(p, down)), "the pin is kept and turned: {:?}", units.0);
        assert_eq!(units.1, None);
        drop(db);
        let db = Db::open(&path).expect("reopen");
        let again = db.call(|c| Ok(db::unit(c, "pinned")?.pos)).await.expect("read");
        assert!(again.is_some_and(|p| near(p, down)), "turned only once");
    }
}
