//! The textbook voice (docs/voice.md): which pages of a book its voice card is written from, and where the card goes
//! into an agent's instructions. The card only changes wording, layout and symbols; how the learner learns still
//! decides the teaching order.

use std::collections::BTreeSet;

use contract::{CourseVoice, SourceKind};

use crate::pagemap::PageMap;

/// Pages read for a card: the writer is given about this many.
pub const SAMPLE: usize = 18;
/// Never more than this many pages.
pub const MAX_PAGES: usize = 20;
/// Sections a sample opens: each gives its opening page and one from its middle.
const SECTIONS: usize = SAMPLE / 2;
/// A page with less text than this (in characters) is a figure, a chapter title or blank: no voice to read.
const PROSE: usize = 400;
/// A PDF shorter than this is a handout, not a book with a voice of its own.
pub const MIN_PAGES: u32 = 100;

/// Where a card can be followed, each behind its own switch.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Place {
    /// Tutor chats (and the course guide, which teaches too).
    Tutor,
    /// The notes writer.
    Notes,
    /// The quiz writer and the question maker ("New one like this", twins of misses).
    Quizzes,
}

/// Whether a source can lend the course its voice: a book, by its page map (mapped, with text, at least [`MIN_PAGES`]
/// long), that isn't a syllabus, a past exam or a web page.
pub fn lends_voice(kind: SourceKind, map: Option<&PageMap>) -> bool {
    !matches!(kind, SourceKind::Syllabus | SourceKind::PastExam | SourceKind::Link)
        && map.is_some_and(|m| m.pages >= MIN_PAGES && m.texted > 0)
}

/// The PDF pages (1-based, ascending) a card is written from: up to [`SAMPLE`] pages of prose spread across the
/// book's sections, each sampled section's opening page (where its notation and names come in) and one from its
/// middle (where its worked examples are). A book without sections (no page map found any) is sampled evenly across
/// its pages of prose. Front matter before the first section is skipped, and so is the back matter after the last
/// section (an index, answers). A book with fewer pages of prose gives them all; a scan gives none.
pub fn sample(map: &PageMap, pages: &[&str]) -> Vec<u32> {
    let total = u32::try_from(pages.len()).unwrap_or(u32::MAX);
    let is_prose = |p: u32| {
        let i = usize::try_from(p.saturating_sub(1)).unwrap_or(usize::MAX);
        pages.get(i).is_some_and(|t| t.trim().chars().count() >= PROSE)
    };
    let spans = spans(map, total);
    let prose_in = |&(a, b): &(u32, u32)| (a..=b).filter(|&p| is_prose(p)).collect::<Vec<u32>>();
    let pool: Vec<u32> = spans.iter().flat_map(prose_in).collect();
    if pool.len() <= SAMPLE {
        return pool;
    }
    let mut picked = BTreeSet::new();
    if !map.sections.is_empty() {
        for i in spread(spans.len(), SECTIONS) {
            let prose = prose_in(&spans[i]);
            if let Some(&opening) = prose.first() {
                picked.insert(opening);
            }
            if prose.len() > 1 {
                picked.insert(prose[prose.len() / 2]);
            }
        }
    }
    // the rest evenly over the body, each at the centre of its share, the next free page where that one is taken
    let need = SAMPLE.saturating_sub(picked.len());
    for i in 0..need {
        let at = (2 * i + 1) * pool.len() / (2 * need);
        if let Some(&p) = pool[at..].iter().chain(&pool[..at]).find(|p| !picked.contains(*p)) {
            picked.insert(p);
        }
    }
    picked.into_iter().take(MAX_PAGES).collect()
}

/// The book's body as runs of PDF pages, one per section: from each section's start to the next one's. The last runs
/// as long as a typical section, not on through the back matter. A book without sections is one run.
fn spans(map: &PageMap, total: u32) -> Vec<(u32, u32)> {
    let mut starts: Vec<u32> = map.sections.iter().map(|s| s.page).filter(|p| (1..=total).contains(p)).collect();
    starts.sort_unstable();
    starts.dedup();
    let Some(&last) = starts.last() else { return if total == 0 { Vec::new() } else { vec![(1, total)] } };
    let mut spans: Vec<(u32, u32)> = starts.windows(2).map(|w| (w[0], w[1] - 1)).collect();
    let mut lengths: Vec<u32> = spans.iter().map(|(a, b)| b - a + 1).collect();
    lengths.sort_unstable();
    let end = lengths.get(lengths.len() / 2).map_or(total, |typical| (last + typical - 1).min(total));
    spans.push((last, end));
    spans
}

/// `k` of the indices `0..n`, evenly spread from the first to the last (all of them when `k >= n`).
fn spread(n: usize, k: usize) -> Vec<usize> {
    match k {
        _ if k >= n => (0..n).collect(),
        0 => Vec::new(),
        1 => vec![n / 2],
        _ => (0..k).map(|i| (i * (n - 1) + (k - 1) / 2) / (k - 1)).collect(),
    }
}

/// The card for an agent working at `place`, when its switch is on and there is one. A card being rewritten (or whose
/// rewrite failed) is still the card.
pub fn card_for(voice: &CourseVoice, place: Place) -> Option<&str> {
    let on = match place {
        Place::Tutor => voice.tutor,
        Place::Notes => voice.notes,
        Place::Quizzes => voice.quizzes,
    };
    let card = voice.card.trim();
    (on && voice.source_id.is_some() && !card.is_empty()).then_some(card)
}

/// The card as an agent is told it: follow the book's wording, symbols and example layout, while the learner's own way
/// of learning keeps the teaching order.
pub fn block(book: &str, card: &str) -> String {
    format!(
        "## The book's voice\n\nThe learner turned on the voice of {book}: word things the way it does. Use its symbols \
         and notation, lay out worked examples the way it does, keep its tone, and call rules and theorems by its \
         names. It changes wording, layout and symbols only: how this learner learns (their study recipe and rules) \
         still decides the teaching order, what comes first, how much at once and when to ask. A plain request from \
         the learner beats both. Imitate the manner; never copy the book's passages.\n\nThe voice card (written from \
         sample pages of the book; the learner may have edited it):\n\n{}\n",
        card.trim()
    )
}

#[cfg(test)]
mod tests;
