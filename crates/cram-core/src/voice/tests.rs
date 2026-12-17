use contract::{SourceKind, VoiceStatus};

use super::*;
use crate::pagemap::{Method, Section};

/// A page of prose, long enough to read a voice from.
fn prose(n: u32) -> String {
    format!("{n}\n\n{}", "We define the derivative of a function as the limit of its difference quotient. ".repeat(8))
}

/// A book of `pages` pages (PDF page 1 first) with `sections` starting at their PDF pages; `short` pages hold only a
/// figure caption.
fn book(pages: u32, sections: &[u32], short: &[u32]) -> (PageMap, Vec<String>) {
    let text: Vec<String> =
        (1..=pages).map(|p| if short.contains(&p) { format!("Figure {p}") } else { prose(p) }).collect();
    let map = PageMap {
        pages,
        texted: pages,
        method: if sections.is_empty() { Method::Unnumbered } else { Method::Printed },
        labels: vec![String::new(); pages as usize],
        sections: sections
            .iter()
            .enumerate()
            .map(|(i, &page)| Section { number: format!("1.{}", i + 1), title: format!("Section {i}"), page })
            .collect(),
    };
    (map, text)
}

fn pick(map: &PageMap, text: &[String]) -> Vec<u32> {
    let refs: Vec<&str> = text.iter().map(String::as_str).collect();
    sample(map, &refs)
}

/// The section a page is in: its index among `starts`.
fn section_of(starts: &[u32], page: u32) -> Option<usize> {
    starts.iter().rposition(|&s| s <= page)
}

fn ascending_and_unique(pages: &[u32]) -> bool {
    pages.windows(2).all(|w| w[0] < w[1])
}

#[test]
fn a_long_book_is_sampled_across_its_sections_with_their_openings() {
    // 30 front pages, 40 sections of 12 pages, then 80 pages of answers and index
    let starts: Vec<u32> = (0..40).map(|i| 31 + i * 12).collect();
    let last_end = 31 + 40 * 12 - 1;
    let (map, text) = book(last_end + 80, &starts, &[]);
    let got = pick(&map, &text);
    assert!((15..=MAX_PAGES).contains(&got.len()), "{got:?}");
    assert!(ascending_and_unique(&got), "{got:?}");
    assert!(got.iter().all(|&p| p >= starts[0] && p <= last_end), "front and back matter are skipped: {got:?}");
    let sections: std::collections::BTreeSet<usize> = got.iter().filter_map(|&p| section_of(&starts, p)).collect();
    assert!(sections.len() >= 8, "spread over many sections: {sections:?}");
    assert!(sections.contains(&0) && sections.contains(&39), "from the first section to the last: {sections:?}");
    let openings = got.iter().filter(|p| starts.contains(p)).count();
    assert!(openings >= 8, "each sampled section's opening page: {got:?}");
    // never two pages crowded together while the rest of the book goes unread
    let biggest_gap = got.windows(2).map(|w| w[1] - w[0]).max().unwrap_or(0);
    assert!(biggest_gap <= (last_end - starts[0]) / 4, "{got:?}");
}

#[test]
fn a_book_with_few_sections_still_gets_a_full_sample_from_each() {
    let starts = [11, 111, 211];
    let (map, text) = book(320, &starts, &[]);
    let got = pick(&map, &text);
    assert!((15..=MAX_PAGES).contains(&got.len()), "{got:?}");
    assert!(ascending_and_unique(&got), "{got:?}");
    for (i, s) in starts.iter().enumerate() {
        assert!(got.contains(s), "section {i} opens the sample: {got:?}");
        assert!(got.iter().filter(|&&p| section_of(&starts, p) == Some(i)).count() >= 4, "{got:?}");
    }
    assert!(got.iter().all(|&p| p >= 11), "{got:?}");
}

#[test]
fn pages_without_prose_are_passed_over() {
    let starts: Vec<u32> = (0..10).map(|i| 5 + i * 20).collect();
    // every section opens on a full-page figure
    let (map, text) = book(210, &starts, &starts);
    let got = pick(&map, &text);
    assert!((15..=MAX_PAGES).contains(&got.len()), "{got:?}");
    assert!(got.iter().all(|p| !starts.contains(p)), "{got:?}");
    // in each section sampled, the page after the figure opens it instead
    let sampled: std::collections::BTreeSet<usize> = got.iter().filter_map(|&p| section_of(&starts, p)).collect();
    assert!(sampled.len() >= 8, "{got:?}");
    assert!(sampled.iter().all(|&i| got.contains(&(starts[i] + 1))), "{got:?}");
}

#[test]
fn a_book_without_a_page_map_is_sampled_evenly() {
    let short: Vec<u32> = (1..=400).filter(|p| p % 7 == 0).collect();
    let (map, text) = book(400, &[], &short);
    let got = pick(&map, &text);
    assert!((15..=MAX_PAGES).contains(&got.len()), "{got:?}");
    assert!(ascending_and_unique(&got), "{got:?}");
    assert!(got.iter().all(|p| !short.contains(p)), "{got:?}");
    let gaps: Vec<u32> = got.windows(2).map(|w| w[1] - w[0]).collect();
    assert!(gaps.iter().all(|g| (10..=40).contains(g)), "evenly spread: {got:?}");
    assert!(got[0] > 1 && *got.last().unwrap() < 400, "not the very first or last page: {got:?}");
}

#[test]
fn a_short_book_gives_every_page_of_prose_and_a_scan_none() {
    let (map, text) = book(12, &[2], &[1, 5]);
    assert_eq!(pick(&map, &text), [2, 3, 4, 6, 7, 8, 9, 10, 11, 12]);

    let (mut map, _) = book(50, &[3, 20], &[]);
    map.texted = 0;
    let blank = vec![String::new(); 50];
    assert!(pick(&map, &blank).is_empty());
}

fn voice(card: &str, tutor: bool, notes: bool, quizzes: bool) -> CourseVoice {
    CourseVoice {
        course_id: "c".into(),
        source_id: Some("s".into()),
        source_name: "Stewart.pdf".into(),
        status: VoiceStatus::Ready,
        card: card.into(),
        error: String::new(),
        read: String::new(),
        tutor,
        notes,
        quizzes,
        started_at: None,
        written_at: None,
        books: vec!["s".into()],
    }
}

const PLACES: [Place; 3] = [Place::Tutor, Place::Notes, Place::Quizzes];

#[test]
fn each_switch_lets_the_card_into_its_place_only() {
    for (i, only) in PLACES.iter().enumerate() {
        let v = voice("Notation: f′(x).", i == 0, i == 1, i == 2);
        for place in PLACES {
            assert_eq!(card_for(&v, place).is_some(), place == *only, "{only:?} on, asked for {place:?}");
        }
    }
    let all = voice("Notation: f′(x).", true, true, true);
    assert!(PLACES.iter().all(|&p| card_for(&all, p) == Some("Notation: f′(x).")));
    let none = voice("Notation: f′(x).", false, false, false);
    assert!(PLACES.iter().all(|&p| card_for(&none, p).is_none()));
}

#[test]
fn no_card_yet_goes_nowhere() {
    // the first card is still being written
    let mut v = voice("  \n", true, true, true);
    v.status = VoiceStatus::Writing;
    assert!(PLACES.iter().all(|&p| card_for(&v, p).is_none()));
    let mut off = voice("", true, true, true);
    off.status = VoiceStatus::Off;
    off.source_id = None;
    assert!(PLACES.iter().all(|&p| card_for(&off, p).is_none()));
}

#[test]
fn a_rewrite_keeps_the_last_card_in_use_until_the_new_one_lands() {
    let mut v = voice("Tone: formal, “we”.", true, true, true);
    v.status = VoiceStatus::Writing;
    assert_eq!(card_for(&v, Place::Tutor), Some("Tone: formal, “we”."));
    v.status = VoiceStatus::Failed;
    assert_eq!(card_for(&v, Place::Notes), Some("Tone: formal, “we”."));
}

#[test]
fn the_block_carries_the_card_and_the_book() {
    let b = block("Stewart.pdf", "Examples: EXAMPLE 1 then SOLUTION.");
    assert!(b.contains("Examples: EXAMPLE 1 then SOLUTION."), "{b}");
    assert!(b.contains("Stewart.pdf"), "{b}");
    assert!(b.trim_start().starts_with('#'), "its own section: {b}");
}

#[test]
fn only_a_book_length_textbook_lends_its_voice() {
    let (long, _) = book(MIN_PAGES, &[3], &[]);
    let (short, _) = book(MIN_PAGES - 1, &[3], &[]);
    let (mut scan, _) = book(800, &[], &[]);
    scan.texted = 0;
    for kind in [SourceKind::Textbook, SourceKind::Other, SourceKind::Notes, SourceKind::Slides] {
        assert!(lends_voice(kind, Some(&long)), "{kind:?}");
    }
    for kind in [SourceKind::Syllabus, SourceKind::PastExam, SourceKind::Link] {
        assert!(!lends_voice(kind, Some(&long)), "{kind:?} is no book, however long");
    }
    assert!(!lends_voice(SourceKind::Textbook, Some(&short)), "a handout");
    assert!(!lends_voice(SourceKind::Textbook, Some(&scan)), "no text to read a voice from");
    assert!(!lends_voice(SourceKind::Textbook, None), "not mapped (yet)");
}
