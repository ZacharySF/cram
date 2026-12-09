//! "Tell omp about this course": the course, the exam, the topics, the worries and the minutes a day, picked out of
//! what the learner said (or typed) on the first step of New course. Plain word rules, no model. Speech arrives
//! with little or no punctuation, so every rule reads words up to the next cue word ("I", "my", "exam", …) as well
//! as to the next comma or full stop.

use contract::Heard;

use crate::{Clock, civil_from_days, day_string, days_from_civil, days_in_month, weekday};

/// Everything heard in `text`, with dates resolved against `clock`'s today (never in the past).
pub fn hear(text: &str, clock: Clock) -> Heard {
    let t = tokens(text);
    let today = clock.day_number(clock.now);
    let code = course_code(&t);
    let title = match code {
        Some((_, start, end)) => title_after(&t, end).or_else(|| title_before(&t, start)).or_else(|| title_by_cue(&t)),
        None => title_by_cue(&t),
    };
    let exam_at = exam_date(&t, today);
    let time_from = exam_at.map(|(_, i)| i).or_else(|| t.iter().position(|x| EXAM_WORDS.contains(&x.low.as_str())));
    Heard {
        code: code.map(|(c, _, _)| c).unwrap_or_default(),
        title: title.unwrap_or_default(),
        exam_label: exam_label(&t),
        exam_day: exam_at.map(|(d, _)| day_string(d)),
        exam_time: time_from.and_then(|i| exam_time(&t, i)).map(|(h, m)| format!("{h:02}:{m:02}")),
        topics: lists(&t, TOPIC_CUES),
        worries: lists(&t, WORRY_CUES),
        minutes: minutes_a_day(&t),
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Brk {
    None,
    /// A comma (or colon, dash) after the word.
    Comma,
    /// A full stop, question mark, semicolon or line break after the word.
    Stop,
}

#[derive(Debug, Clone)]
struct Tok {
    /// As said, punctuation around it removed.
    raw: String,
    low: String,
    brk: Brk,
}

fn tokens(text: &str) -> Vec<Tok> {
    let mut out: Vec<Tok> = Vec::new();
    for line in text.split('\n') {
        for word in line.split_whitespace() {
            let w = word.replace('’', "'").replace(['“', '”', '"', '(', ')'], "");
            let mut core = w.as_str();
            let mut brk = Brk::None;
            while let Some(c) = core.chars().last() {
                if !",.;:!?".contains(c) {
                    break;
                }
                // "a.m." keeps its dots and ends nothing
                if c == '.' && matches!(core, "a.m." | "p.m.") {
                    core = &core[..core.len() - 1];
                    break;
                }
                if ".;!?".contains(c) {
                    brk = Brk::Stop;
                } else if brk == Brk::None {
                    brk = Brk::Comma;
                }
                core = &core[..core.len() - c.len_utf8()];
            }
            if core.is_empty() || core.chars().all(|c| "-–—&/".contains(c)) {
                if core == "&" {
                    out.push(Tok { raw: "&".into(), low: "and".into(), brk });
                } else if let Some(last) = out.last_mut() {
                    last.brk = if brk == Brk::Stop || last.brk == Brk::Stop { Brk::Stop } else { Brk::Comma };
                }
                continue;
            }
            out.push(Tok { raw: core.to_owned(), low: core.to_lowercase(), brk });
        }
        if let Some(last) = out.last_mut() {
            last.brk = Brk::Stop;
        }
    }
    out
}

const EXAM_WORDS: &[&str] = &["exam", "exams", "midterm", "midterms", "final", "finals", "test", "quiz"];

const MONTHS: &[(&str, u32)] = &[
    ("january", 1),
    ("jan", 1),
    ("february", 2),
    ("feb", 2),
    ("march", 3),
    ("mar", 3),
    ("april", 4),
    ("apr", 4),
    ("may", 5),
    ("june", 6),
    ("jun", 6),
    ("july", 7),
    ("jul", 7),
    ("august", 8),
    ("aug", 8),
    ("september", 9),
    ("sept", 9),
    ("sep", 9),
    ("october", 10),
    ("oct", 10),
    ("november", 11),
    ("nov", 11),
    ("december", 12),
    ("dec", 12),
];

const WEEKDAYS: &[&str] = &["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

/// Words that end a name, a topic or a worry: the start of the next thing said.
const CUES: &[&str] = &[
    "i",
    "i'm",
    "im",
    "i've",
    "ive",
    "i'll",
    "i'd",
    "me",
    "my",
    "we",
    "we're",
    "our",
    "us",
    "exam",
    "exams",
    "midterm",
    "midterms",
    "final",
    "finals",
    "test",
    "quiz",
    "it's",
    "its",
    "it",
    "but",
    "so",
    "because",
    "which",
    "that",
    "also",
    "then",
    "worried",
    "worry",
    "scared",
    "nervous",
    "minutes",
    "minute",
    "hours",
    "hour",
    "can",
    "can't",
    "cannot",
    "have",
    "has",
    "had",
    "is",
    "are",
    "was",
    "were",
    "will",
    "would",
    "should",
    "need",
    "want",
    "really",
    "especially",
    "though",
    "although",
    "when",
    "where",
    "on",
    "this",
    "next",
    "tomorrow",
    "today",
    "there",
    "there's",
    "theyre",
    "they're",
    "they",
    "about",
    "like",
    "um",
    "uh",
    "okay",
    "ok",
    "anyway",
    "please",
];

/// Words a course name never starts with.
const NOT_A_NAME: &[&str] =
    &["the", "a", "an", "and", "for", "with", "in", "at", "to", "of", "from", "by", "as", "or", "one", "some", "how"];

const TOPIC_CUES: &[&[&str]] = &[
    &["topics", "are"],
    &["topics", "include"],
    &["topics"],
    &["covers"],
    &["covering"],
    &["cover"],
    &["includes"],
    &["including"],
    &["goes", "over"],
    &["going", "over"],
    &["stuff", "like"],
    &["things", "like"],
];

const WORRY_CUES: &[&[&str]] = &[
    &["worried", "about"],
    &["worry", "about"],
    &["worries", "are"],
    &["nervous", "about"],
    &["scared", "of"],
    &["afraid", "of"],
    &["struggle", "with"],
    &["struggling", "with"],
    &["struggled", "with"],
    &["bad", "at"],
    &["weak", "at"],
    &["weak", "on"],
    &["weak", "in"],
    &["don't", "get"],
    &["dont", "get"],
    &["don't", "understand"],
    &["dont", "understand"],
    &["confused", "about"],
    &["confused", "by"],
    &["trouble", "with"],
    &["hard", "time", "with"],
    &["stuck", "on"],
    &["problems", "with"],
];

/// Letters before a number that are a phrase, not a course code ("in 2026", "about 120").
const NOT_A_CODE: &[&str] = &[
    "in", "on", "at", "by", "to", "of", "is", "it", "my", "the", "and", "or", "for", "from", "room", "page", "pages",
    "about", "exam", "test", "quiz", "until", "till", "til", "than", "like", "unit", "units", "week", "weeks", "day",
    "days", "since", "year", "class", "fall", "winter", "after", "under", "over", "near", "only", "just", "also",
    "every", "each", "per", "maybe", "around", "worth", "do", "have", "has", "was", "are", "got", "its", "into",
    "with", "ch", "chap", "pg", "pp", "sec", "part", "parts", "level", "grade", "top", "best", "max", "min", "mins",
    "hours",
];

fn is_word(t: &Tok, w: &str) -> bool {
    t.low == w
}

fn seq_at(t: &[Tok], i: usize, words: &[&str]) -> bool {
    words.iter().enumerate().all(|(k, w)| {
        let Some(x) = t.get(i + k) else { return false };
        // a sequence never runs across a sentence end
        is_word(x, w) && (k + 1 == words.len() || x.brk != Brk::Stop)
    })
}

fn month(w: &str) -> Option<u32> {
    MONTHS.iter().find(|(n, _)| *n == w).map(|&(_, m)| m)
}

const UNITS: &[(&str, u32)] = &[
    ("zero", 0),
    ("one", 1),
    ("two", 2),
    ("three", 3),
    ("four", 4),
    ("five", 5),
    ("six", 6),
    ("seven", 7),
    ("eight", 8),
    ("nine", 9),
    ("ten", 10),
    ("eleven", 11),
    ("twelve", 12),
    ("thirteen", 13),
    ("fourteen", 14),
    ("fifteen", 15),
    ("sixteen", 16),
    ("seventeen", 17),
    ("eighteen", 18),
    ("nineteen", 19),
];
const TENS: &[(&str, u32)] = &[
    ("twenty", 20),
    ("thirty", 30),
    ("forty", 40),
    ("fifty", 50),
    ("sixty", 60),
    ("seventy", 70),
    ("eighty", 80),
    ("ninety", 90),
];
const ORDINALS: &[(&str, u32)] = &[
    ("first", 1),
    ("second", 2),
    ("third", 3),
    ("fourth", 4),
    ("fifth", 5),
    ("sixth", 6),
    ("seventh", 7),
    ("eighth", 8),
    ("ninth", 9),
    ("tenth", 10),
    ("eleventh", 11),
    ("twelfth", 12),
    ("thirteenth", 13),
    ("fourteenth", 14),
    ("fifteenth", 15),
    ("sixteenth", 16),
    ("seventeenth", 17),
    ("eighteenth", 18),
    ("nineteenth", 19),
    ("twentieth", 20),
    ("thirtieth", 30),
];

fn lookup(table: &[(&str, u32)], w: &str) -> Option<u32> {
    table.iter().find(|(n, _)| *n == w).map(|&(_, v)| v)
}

/// A whole number at `i` ("45", "forty-five", "forty five", "twelve") and how many words it took.
fn number_at(t: &[Tok], i: usize) -> Option<(u32, usize)> {
    let w = t.get(i)?.low.as_str();
    if !w.is_empty() && w.len() <= 4 && w.chars().all(|c| c.is_ascii_digit()) {
        return w.parse().ok().map(|n| (n, 1));
    }
    if let Some((tens, unit)) = w.split_once('-') {
        return Some((lookup(TENS, tens)? + lookup(UNITS, unit).filter(|u| (1..10).contains(u))?, 1));
    }
    if let Some(n) = lookup(UNITS, w) {
        return Some((n, 1));
    }
    let tens = lookup(TENS, w)?;
    let unit = t
        .get(i + 1)
        .filter(|_| t[i].brk == Brk::None)
        .and_then(|x| lookup(UNITS, &x.low))
        .filter(|u| (1..10).contains(u));
    Some(unit.map_or((tens, 1), |u| (tens + u, 2)))
}

/// A day of the month at `i`: "20", "20th", "twentieth", "twenty-first", "twenty first". `ordinal` requires the
/// ordinal form (for "the 20th" without a month).
fn day_at(t: &[Tok], i: usize, ordinal: bool) -> Option<(u32, usize)> {
    let w = t.get(i)?.low.as_str();
    let digits: String = w.chars().take_while(char::is_ascii_digit).collect();
    let out = if !digits.is_empty() {
        let rest = &w[digits.len()..];
        let suffix = matches!(rest, "st" | "nd" | "rd" | "th");
        if !(rest.is_empty() && !ordinal || suffix) {
            return None;
        }
        (digits.parse().ok()?, 1)
    } else if let Some(n) = lookup(ORDINALS, w) {
        (n, 1)
    } else if let Some((tens, unit)) = w.split_once('-') {
        (lookup(TENS, tens)? + lookup(ORDINALS, unit).filter(|u| *u < 10)?, 1)
    } else if let Some(tens) = lookup(TENS, w) {
        let unit = t.get(i + 1).and_then(|x| lookup(ORDINALS, &x.low)).filter(|u| *u < 10)?;
        (tens + unit, 2)
    } else if !ordinal {
        number_at(t, i)?
    } else {
        return None;
    };
    (1..=31).contains(&out.0).then_some(out)
}

/// The next `month`/`day` on or after `today`.
fn next_date(today: i64, month: u32, day: u32) -> Option<i64> {
    let (y, _, _) = civil_from_days(today);
    [y, y + 1]
        .into_iter()
        .filter(|&y| day <= days_in_month(y, month))
        .map(|y| days_from_civil(y, month, day))
        .find(|&n| n >= today)
}

/// A date said at `i` (day number) and how many words it took.
fn date_at(t: &[Tok], i: usize, today: i64) -> Option<(i64, usize)> {
    let w = t[i].low.as_str();
    // "December 20", "Dec 20th"; "may" and "march" are verbs too, so they need "on May 5" or "May 5th"
    let verb = matches!(w, "may" | "march")
        && (i == 0
            || !matches!(t[i - 1].low.as_str(), "on" | "is" | "by" | "of" | "until" | "before" | "after" | "in"));
    if let Some(m) = month(w)
        && let Some((d, n)) = day_at(t, i + 1, verb)
    {
        let year = t.get(i + 1 + n).filter(|x| x.low.len() == 4 && x.low.starts_with("20")).map_or(0, |_| 1);
        return next_date(today, m, d).map(|day| (day, 1 + n + year));
    }
    // "the 20th of December", "20 December"
    if let Some((d, n)) = day_at(t, i, false) {
        let of = usize::from(t.get(i + n).is_some_and(|x| x.low == "of"));
        if let Some(m) = t.get(i + n + of).and_then(|x| month(&x.low)) {
            return next_date(today, m, d).map(|day| (day, n + of + 1));
        }
    }
    // "12/20"
    if let Some((a, b)) = w.split_once('/') {
        let b = b.split('/').next().unwrap_or("");
        let (m, d) = (a.parse::<u32>().ok()?, b.parse::<u32>().ok()?);
        return ((1..=12).contains(&m)).then(|| next_date(today, m, d)).flatten().map(|day| (day, 1));
    }
    match w {
        "today" | "tonight" => return Some((today, 1)),
        "tomorrow" => return Some((today + 1, 1)),
        _ => {}
    }
    // "in 10 days", "in two weeks", "in a week"
    if w == "in" {
        let (n, k) = match t.get(i + 1).map(|x| x.low.as_str()) {
            Some("a" | "one") => (1, 1),
            _ => number_at(t, i + 1)?,
        };
        return match t.get(i + 1 + k).map(|x| x.low.as_str())? {
            "day" | "days" => Some((today + i64::from(n), 2 + k)),
            "week" | "weeks" => Some((today + 7 * i64::from(n), 2 + k)),
            _ => None,
        };
    }
    if seq_at(t, i, &["next", "week"]) {
        return Some((today + 7, 2));
    }
    // "on Friday", "next Friday": the next one after today
    let wd = WEEKDAYS.iter().position(|d| *d == w)?;
    let ahead = (wd as i64 - weekday(today) as i64).rem_euclid(7);
    Some((today + if ahead == 0 { 7 } else { ahead }, 1))
}

/// The exam's day and the word index it was said at: the first date said near an exam word, else the first date.
fn exam_date(t: &[Tok], today: i64) -> Option<(i64, usize)> {
    let mut dates: Vec<(i64, usize)> = Vec::new();
    let mut i = 0;
    while i < t.len() {
        // "the 20th" with no month: this month's, or next month's when it has passed
        let the = is_word(&t[i], "the") && t.get(i + 2).is_none_or(|x| month(&x.low).is_none() && x.low != "of");
        if the && let Some((d, n)) = day_at(t, i + 1, true) {
            let (y, m, _) = civil_from_days(today);
            let this = (d <= days_in_month(y, m)).then(|| days_from_civil(y, m, d)).filter(|&x| x >= today);
            let (ny, nm) = if m == 12 { (y + 1, 1) } else { (y, m + 1) };
            let next = (d <= days_in_month(ny, nm)).then(|| days_from_civil(ny, nm, d));
            if let Some(day) = this.or(next) {
                dates.push((day, i + 1));
            }
            i += 1 + n;
            continue;
        }
        match date_at(t, i, today) {
            Some((day, n)) => {
                dates.push((day, i));
                i += n;
            }
            None => i += 1,
        }
    }
    // the date closest to an exam word wins ("lab due tomorrow and the final is on Dec 18"); an exam word after
    // the date counts a little farther than one before it
    let distance = |at: usize| {
        t.iter()
            .enumerate()
            .filter(|(_, x)| EXAM_WORDS.contains(&x.low.as_str()))
            .map(|(e, _)| if e <= at { at - e } else { e - at + 3 })
            .min()
            .filter(|&d| d <= 12)
    };
    dates
        .iter()
        .copied()
        .filter_map(|d| distance(d.1).map(|k| (k, d)))
        .min_by_key(|&(k, (_, at))| (k, at))
        .map(|(_, d)| d)
        .or_else(|| dates.first().copied())
}

/// A clock time at `i`: hour, minute, words taken.
fn time_at(t: &[Tok], i: usize) -> Option<(u32, u32, usize)> {
    let w = t[i].low.as_str();
    if matches!(w, "noon" | "midday") {
        return Some((12, 0, 1));
    }
    let meridiem = |s: &str| match s {
        "am" | "a.m" | "a.m." => Some(false),
        "pm" | "p.m" | "p.m." => Some(true),
        _ => None,
    };
    // "9:30", "9:30am", "9am"
    let digits: String = w.chars().take_while(char::is_ascii_digit).collect();
    let (mut h, mut m, mut pm, mut n) = (None::<u32>, 0, None, 1);
    if !digits.is_empty() && digits.len() <= 2 {
        let rest = &w[digits.len()..];
        let (mins, tail) = match rest.strip_prefix(':') {
            Some(r) => {
                let mm: String = r.chars().take_while(char::is_ascii_digit).collect();
                if mm.len() != 2 {
                    return None;
                }
                (mm.parse().ok()?, &r[2..])
            }
            None => (0, rest),
        };
        if !tail.is_empty() {
            pm = Some(meridiem(tail)?);
        }
        h = digits.parse().ok();
        m = mins;
        if !rest.is_empty() && rest.starts_with(':') && tail.is_empty() {
            // "9:30" is a time on its own
        } else if tail.is_empty() {
            h = h.filter(|_| {
                i > 0 && is_word(&t[i - 1], "at")
                    || t.get(i + 1).is_some_and(|x| meridiem(&x.low).is_some() || x.low == "o'clock")
            });
        }
    } else if let Some((v, k)) = number_at(t, i) {
        let said = i > 0 && is_word(&t[i - 1], "at")
            || t.get(i + k).is_some_and(|x| meridiem(&x.low).is_some() || x.low == "o'clock");
        h = said.then_some(v);
        n = k;
    }
    let mut h = h.filter(|&h| h <= 23)?;
    if pm.is_none()
        && let Some(x) = t.get(i + n)
    {
        if let Some(p) = meridiem(&x.low) {
            pm = Some(p);
            n += 1;
        } else if x.low == "o'clock" {
            n += 1;
        }
    }
    if pm.is_none() {
        if seq_at(t, i + n, &["in", "the", "morning"]) {
            pm = Some(false);
        } else if seq_at(t, i + n, &["in", "the", "afternoon"]) || seq_at(t, i + n, &["in", "the", "evening"]) {
            pm = Some(true);
        }
    }
    match pm {
        Some(true) if h < 12 => h += 12,
        Some(false) if h == 12 => h = 0,
        Some(_) => {}
        // "at 2" is an afternoon exam, "at 9" a morning one
        None if (1..=7).contains(&h) => h += 12,
        None => {}
    }
    (h <= 23 && m <= 59).then_some((h, m, n))
}

/// The exam's time: the first time said a little before to well after word `from`.
fn exam_time(t: &[Tok], from: usize) -> Option<(u32, u32)> {
    (from.saturating_sub(6)..(from + 12).min(t.len())).find_map(|i| time_at(t, i)).map(|(h, m, _)| (h, m))
}

fn exam_label(t: &[Tok]) -> String {
    for (i, x) in t.iter().enumerate() {
        let num = || {
            t.get(i + 1)
                .filter(|_| x.brk == Brk::None)
                .and_then(|_| number_at(t, i + 1))
                .filter(|(n, _)| (1..10).contains(n))
                .map(|(n, _)| n)
        };
        let followed_by_unit = |k: usize| {
            t.get(i + 1 + k)
                .is_some_and(|y| matches!(y.low.as_str(), "minutes" | "hours" | "days" | "weeks" | "percent"))
        };
        match x.low.as_str() {
            "midterm" => {
                return num().filter(|_| !followed_by_unit(1)).map_or("Midterm".into(), |n| format!("Midterm {n}"));
            }
            "final" | "finals" => {
                let exam = t.get(i + 1).is_some_and(|y| matches!(y.low.as_str(), "exam" | "exams" | "test"));
                let owned = i > 0 && matches!(t[i - 1].low.as_str(), "the" | "my" | "our" | "a");
                if exam || owned {
                    return "Final exam".into();
                }
            }
            "exam" | "test" | "quiz" => {
                if let Some(n) = num().filter(|_| !followed_by_unit(1)) {
                    let mut w = x.raw.to_lowercase();
                    w[..1].make_ascii_uppercase();
                    return format!("{w} {n}");
                }
            }
            _ => {}
        }
    }
    String::new()
}

fn letters(w: &str) -> bool {
    (2..=5).contains(&w.len()) && w.chars().all(|c| c.is_ascii_alphabetic()) && !NOT_A_CODE.contains(&w)
}

fn code_digits(w: &str) -> bool {
    let d = w.chars().take_while(char::is_ascii_digit).count();
    (3..=4).contains(&d) && w.len() - d <= 1 && w[d..].chars().all(|c| c.is_ascii_alphabetic())
}

/// "MATH 251" at `i`: the code and how many words it took.
fn code_at(t: &[Tok], i: usize) -> Option<(String, usize)> {
    let w = t[i].low.as_str();
    if letters(w) && month(w).is_none() && !WEEKDAYS.contains(&w) && t[i].brk == Brk::None {
        let next = t.get(i + 1)?;
        if code_digits(&next.low) {
            return Some((format!("{} {}", w.to_uppercase(), next.low.to_uppercase()), 2));
        }
    }
    // "math251"
    let split = w.find(|c: char| c.is_ascii_digit())?;
    (letters(&w[..split]) && month(&w[..split]).is_none() && code_digits(&w[split..]))
        .then(|| (format!("{} {}", w[..split].to_uppercase(), w[split..].to_uppercase()), 1))
}

/// The course code, the index of its first word and of the word after it.
fn course_code(t: &[Tok]) -> Option<(String, usize, usize)> {
    (0..t.len()).find_map(|i| code_at(t, i).map(|(c, n)| (c, i, i + n)))
}

/// Up to `max` words from `i`, stopping before a cue word or a course code and after a comma or full stop.
fn phrase(t: &[Tok], i: usize, max: usize) -> Vec<&Tok> {
    let mut out = Vec::new();
    for (k, x) in t.iter().enumerate().skip(i) {
        if out.len() == max || CUES.contains(&x.low.as_str()) || code_at(t, k).is_some() {
            break;
        }
        out.push(x);
        if x.brk != Brk::None {
            break;
        }
    }
    out
}

const ROMAN: &[&str] = &["i", "ii", "iii", "iv", "v", "vi"];
const SMALL: &[&str] = &["of", "and", "the", "in", "for", "to", "a", "an", "with", "on"];

fn title_case(words: &[&Tok]) -> String {
    words
        .iter()
        .enumerate()
        .map(|(k, x)| {
            if ROMAN.contains(&x.low.as_str()) && k > 0 {
                x.low.to_uppercase()
            } else if k > 0 && SMALL.contains(&x.low.as_str()) {
                x.low.clone()
            } else if x.raw.chars().any(char::is_uppercase) {
                x.raw.clone()
            } else {
                let mut c = x.raw.chars();
                c.next().map(|f| f.to_uppercase().chain(c).collect()).unwrap_or_default()
            }
        })
        .collect::<Vec<_>>()
        .join(" ")
}

fn name_from(t: &[Tok], i: usize) -> Option<String> {
    let words = phrase(t, i, 6);
    let first = words.first()?;
    if NOT_A_NAME.contains(&first.low.as_str()) || EXAM_WORDS.contains(&first.low.as_str()) {
        return None;
    }
    // trailing filler ("Calc III and") never ends a name
    let mut words = words;
    while words.last().is_some_and(|x| NOT_A_NAME.contains(&x.low.as_str())) {
        words.pop();
    }
    (!words.is_empty()).then(|| title_case(&words))
}

/// The name said right after the course code ("MATH 251, Engineering Math III").
fn title_after(t: &[Tok], end: usize) -> Option<String> {
    if end == 0 || t[end - 1].brk == Brk::Stop {
        return None;
    }
    name_from(t, end)
}

/// The name said right before the course code, ending in a comma ("Calc III, MATH 251").
fn title_before(t: &[Tok], start: usize) -> Option<String> {
    if start == 0 || t[start - 1].brk != Brk::Comma {
        return None;
    }
    let mut from = start;
    while from > 0 && start - from < 6 {
        let x = &t[from - 1];
        let ends = x.brk != Brk::None && from != start;
        if ends
            || CUES.contains(&x.low.as_str())
            || matches!(x.low.as_str(), "called" | "named" | "titled" | "taking" | "studying")
        {
            break;
        }
        from -= 1;
    }
    (from < start).then(|| name_from(t, from)).flatten()
}

/// The name after "called", "taking", "studying".
fn title_by_cue(t: &[Tok]) -> Option<String> {
    (0..t.len()).find_map(|i| {
        let cue =
            matches!(t[i].low.as_str(), "called" | "named" | "titled" | "taking" | "studying") && t[i].brk != Brk::Stop;
        if !cue {
            return None;
        }
        // "taking MATH 251, Calc III": the name follows the code
        match code_at(t, i + 1) {
            Some((_, n)) => title_after(t, i + 1 + n),
            None => name_from(t, i + 1),
        }
    })
}

const LEADING: &[&str] = &["the", "a", "an", "some", "basically", "mostly", "mainly", "how", "to"];

/// Items listed after any of `cues`: split at commas, "and", "plus", "or"; ended by a full stop or a cue word.
fn lists(t: &[Tok], cues: &[&[&str]]) -> Vec<String> {
    let mut out: Vec<String> = Vec::new();
    let mut i = 0;
    while i < t.len() {
        let Some(cue) = cues.iter().find(|c| seq_at(t, i, c)) else {
            i += 1;
            continue;
        };
        if t[i + cue.len() - 1].brk == Brk::Stop {
            i += cue.len();
            continue;
        }
        let mut item: Vec<&Tok> = Vec::new();
        let mut j = i + cue.len();
        let mut done = |item: &mut Vec<&Tok>| {
            while item.first().is_some_and(|x| LEADING.contains(&x.low.as_str())) {
                item.remove(0);
            }
            let words = item.len();
            let text = item.iter().map(|x| x.raw.as_str()).collect::<Vec<_>>().join(" ");
            item.clear();
            let numeric = text.chars().all(|c| c.is_ascii_digit() || c == ' ');
            if words == 0 || words > 6 || numeric || out.iter().any(|o| o.eq_ignore_ascii_case(&text)) {
                return;
            }
            out.push(text);
        };
        while let Some(x) = t.get(j) {
            if CUES.contains(&x.low.as_str())
                || (x.low == "the" && t.get(j + 1).is_some_and(|y| EXAM_WORDS.contains(&y.low.as_str())))
            {
                break;
            }
            if matches!(x.low.as_str(), "and" | "plus" | "or" | "etc" | "etcetera") {
                done(&mut item);
            } else {
                item.push(x);
            }
            j += 1;
            if x.brk != Brk::None {
                done(&mut item);
                if x.brk == Brk::Stop {
                    break;
                }
            }
        }
        done(&mut item);
        i = j.max(i + 1);
    }
    out.truncate(12);
    out
}

/// A length of time at `i` in minutes, and the words it took: "45 minutes", "an hour", "an hour and a half",
/// "half an hour", "two hours", "1.5 hours".
fn duration_at(t: &[Tok], i: usize) -> Option<(u32, usize)> {
    let w = |k: usize| t.get(i + k).map_or("", |x| x.low.as_str());
    if seq_at(t, i, &["half", "an", "hour"]) {
        return Some((30, 3));
    }
    if seq_at(t, i, &["half", "hour"]) {
        return Some((30, 2));
    }
    if seq_at(t, i, &["a", "couple", "of", "hours"]) {
        return Some((120, 4));
    }
    if seq_at(t, i, &["couple", "hours"]) || seq_at(t, i, &["couple", "of", "hours"]) {
        return Some((120, if w(1) == "of" { 3 } else { 2 }));
    }
    // "two and a half hours" says its half before the unit, "an hour and a half" after it
    let (n, k, half_before) = match w(0) {
        "a" | "an" => (1.0, 1, false),
        x if x.contains('.') => (x.parse::<f64>().ok().filter(|v| *v > 0.0 && *v < 24.0)?, 1, false),
        _ => {
            let (n, k) = number_at(t, i)?;
            let half = seq_at(t, i + k, &["and", "a", "half"]);
            (f64::from(n), if half { k + 3 } else { k }, half)
        }
    };
    let hours = matches!(w(k), "hours" | "hour" | "hrs" | "hr");
    if !hours && !matches!(w(k), "minutes" | "minute" | "mins" | "min") {
        return None;
    }
    let half_after = hours && !half_before && seq_at(t, i + k + 1, &["and", "a", "half"]);
    let half = if hours && (half_before || half_after) { 30.0 } else { 0.0 };
    let mins = if hours { n * 60.0 + half } else { n };
    let used = k + 1 + if half_after { 3 } else { 0 };
    (1.0..=900.0).contains(&mins).then(|| (mins.round() as u32, used))
}

/// "a day", "every night", "per day", "daily" at `i`: how many words.
fn per_day_at(t: &[Tok], i: usize) -> Option<usize> {
    let w = t[i].low.as_str();
    if w == "daily" || w == "nightly" {
        return Some(1);
    }
    let next = t.get(i + 1).map(|x| x.low.as_str());
    let each = matches!(w, "a" | "per" | "each" | "every" | "an");
    (each && matches!(next, Some("day" | "night" | "evening" | "weekday")) && t[i].brk == Brk::None).then_some(2)
}

/// Minutes a day: the length of time said closest before "a day" / "every night" (or just after "each day").
fn minutes_a_day(t: &[Tok]) -> Option<u16> {
    // longest first: "half an hour" is one length, not "half" and "an hour"
    let mut durations: Vec<(usize, usize, u32)> = Vec::new();
    let mut i = 0;
    while i < t.len() {
        match duration_at(t, i) {
            Some((m, n)) => {
                durations.push((i, i + n, m));
                i += n;
            }
            None => i += 1,
        }
    }
    for j in (0..t.len()).filter(|&j| per_day_at(t, j).is_some()) {
        let stop_between = |a: usize, b: usize| t[a..b].iter().any(|x| x.brk == Brk::Stop);
        let before = durations
            .iter()
            .rev()
            .find(|&&(_, end, _)| end <= j && j - end <= 6 && !stop_between(end.saturating_sub(1), j));
        let after_at = j + per_day_at(t, j).unwrap_or(1);
        let after = || {
            durations
                .iter()
                .find(|&&(start, _, _)| start >= after_at && start - after_at <= 5 && !stop_between(j, start))
        };
        if let Some(&(_, _, m)) = before.or_else(after) {
            return u16::try_from(m.clamp(5, 600)).ok();
        }
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::testutil::clock;

    /// Today in the tests is Monday 2026-12-07.
    fn h(text: &str) -> Heard {
        hear(text, clock())
    }

    #[test]
    fn a_full_brain_dump_without_punctuation() {
        let got = h("this is math 251 engineering mathematics three the exam is on december 20th at 9 am \
             it covers vectors, partial derivatives and the chain rule I'm worried about lagrange multipliers \
             I can do about 45 minutes a day");
        assert_eq!(got.code, "MATH 251");
        assert_eq!(got.title, "Engineering Mathematics Three");
        assert_eq!(got.exam_day.as_deref(), Some("2026-12-20"));
        assert_eq!(got.exam_time.as_deref(), Some("09:00"));
        assert_eq!(got.topics, vec!["vectors", "partial derivatives", "chain rule"]);
        assert_eq!(got.worries, vec!["lagrange multipliers"]);
        assert_eq!(got.minutes, Some(45));
    }

    #[test]
    fn typed_with_punctuation() {
        let got = h("Calc III, MATH 251. Exam 2 is on Dec 20 and I can do about 45 minutes a day. \
             Topics are gradients, double integrals and Green's theorem. I struggle with surface integrals.");
        assert_eq!(got.code, "MATH 251");
        assert_eq!(got.title, "Calc III");
        assert_eq!(got.exam_label, "Exam 2");
        assert_eq!(got.exam_day.as_deref(), Some("2026-12-20"));
        assert_eq!(got.exam_time, None);
        assert_eq!(got.topics, vec!["gradients", "double integrals", "Green's theorem"]);
        assert_eq!(got.worries, vec!["surface integrals"]);
        assert_eq!(got.minutes, Some(45));
    }

    #[test]
    fn names_from_cue_words() {
        assert_eq!(h("I'm taking organic chemistry this semester").title, "Organic Chemistry");
        assert_eq!(h("the class is called Signals and Systems, ECEN 314").title, "Signals and Systems");
        assert_eq!(h("I'm taking ECEN 214, electrical circuit theory").title, "Electrical Circuit Theory");
        assert_eq!(h("I'm taking ECEN 214, electrical circuit theory").code, "ECEN 214");
        assert_eq!(h("studying for my final").title, "");
        // a year or a phrase before a number is not a course code
        assert_eq!(h("the exam is in 2026 room 1010").code, "");
        assert_eq!(h("chem107 lab").code, "CHEM 107");
    }

    #[test]
    fn exam_days_said_many_ways() {
        let day = |s: &str| h(s).exam_day;
        assert_eq!(day("my midterm is the 20th of December").as_deref(), Some("2026-12-20"));
        assert_eq!(day("final exam 12/18").as_deref(), Some("2026-12-18"));
        assert_eq!(day("the exam is tomorrow").as_deref(), Some("2026-12-08"));
        assert_eq!(day("the test is in two weeks").as_deref(), Some("2026-12-21"));
        assert_eq!(day("the exam is in 10 days").as_deref(), Some("2026-12-17"));
        assert_eq!(day("my final is on Friday").as_deref(), Some("2026-12-11"));
        // Monday today: "Monday" is next week's
        assert_eq!(day("exam on monday").as_deref(), Some("2026-12-14"));
        assert_eq!(day("the exam is on the 3rd").as_deref(), Some("2027-01-03"));
        // a date already past this year is next year's
        assert_eq!(day("midterm on march 4th").as_deref(), Some("2027-03-04"));
        assert_eq!(day("final exam on December twenty-first").as_deref(), Some("2026-12-21"));
        // the date near the exam wins over an earlier one
        assert_eq!(day("lab report due tomorrow and the final is on Dec 18").as_deref(), Some("2026-12-18"));
        assert_eq!(day("I may 5 times").as_deref(), None);
    }

    #[test]
    fn exam_times_and_labels() {
        let got = h("midterm 2 on Thursday at 2");
        assert_eq!(got.exam_label, "Midterm 2");
        assert_eq!(got.exam_day.as_deref(), Some("2026-12-10"));
        assert_eq!(got.exam_time.as_deref(), Some("14:00"));
        assert_eq!(h("the final is December 18 at 10:30").exam_time.as_deref(), Some("10:30"));
        assert_eq!(h("the final is December 18 at 3:30 p.m.").exam_time.as_deref(), Some("15:30"));
        assert_eq!(h("final exam dec 18 8am").exam_time.as_deref(), Some("08:00"));
        assert_eq!(h("final exam dec 18 at noon").exam_time.as_deref(), Some("12:00"));
        assert_eq!(h("the final exam is dec 18").exam_label, "Final exam");
        assert_eq!(h("I have a test in 2 weeks").exam_label, "");
    }

    #[test]
    fn minutes_a_day_said_many_ways() {
        let m = |s: &str| h(s).minutes;
        assert_eq!(m("I can study an hour a day"), Some(60));
        assert_eq!(m("maybe an hour and a half every night"), Some(90));
        assert_eq!(m("half an hour per day"), Some(30));
        assert_eq!(m("two hours daily"), Some(120));
        assert_eq!(m("forty five minutes a day"), Some(45));
        assert_eq!(m("each day I have 30 minutes"), Some(30));
        // a length that is not about each day
        assert_eq!(m("the exam is 90 minutes long"), None);
        assert_eq!(m("the exam is 90 minutes long. I can do 40 minutes a day"), Some(40));
    }

    #[test]
    fn worries_and_topics_stop_at_the_next_thing_said() {
        let got =
            h("I don't understand eigenvectors and I'm scared of proofs the exam covers linear maps and determinants");
        assert_eq!(got.worries, vec!["eigenvectors", "proofs"]);
        assert_eq!(got.topics, vec!["linear maps", "determinants"]);
        assert_eq!(h("").topics, Vec::<String>::new());
        assert_eq!(h("nothing to say here"), Heard::default());
    }
}
