//! How long a unit or module (chapter) title may be: a couple of words, at most [`MAX_WORDS`], and no textbook
//! section reference like "(§4.1, 4.3)" (units cite their sources in `sourceRefs`). A module's leading number
//! ("3. Derivatives") is not a word. Agents are held to this; the learner's own renames are not.

/// The most words a unit title, or a module title after its number, may have.
pub const MAX_WORDS: usize = 4;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TitleKind {
    Unit,
    Module,
}

/// The words a title reads as: what spaces and slashes separate ("Increasing/decreasing" is two), counting only
/// pieces with a letter or digit in them ("&", "-" and ":" are not words; "u-Substitution" and "std::vector" are one).
pub fn words(title: &str) -> usize {
    title.split(|c: char| c.is_whitespace() || c == '/').filter(|w| w.chars().any(char::is_alphanumeric)).count()
}

/// A module title's leading number and the name after it: "3. Derivatives" is ("3.", "Derivatives"), "Derivatives"
/// is ("", "Derivatives"). The number is digits and dots, maybe closed by ")" or ":", followed by a space.
pub fn split_number(module: &str) -> (&str, &str) {
    let t = module.trim_start();
    let digits = t.find(|c: char| !c.is_ascii_digit() && c != '.').unwrap_or(t.len());
    let end = if t[digits..].starts_with([')', ':']) { digits + 1 } else { digits };
    let rest = &t[end..];
    let numbered = t.starts_with(|c: char| c.is_ascii_digit()) && rest.starts_with(char::is_whitespace);
    if numbered && !rest.trim().is_empty() { (&t[..end], rest.trim_start()) } else { ("", module) }
}

/// Whether `title` cites textbook sections: a "§", or a parenthesis holding section numbers or naming chapters,
/// sections or pages ("(2.2–2.6)", "(Ch. 4)", "(pp. 12–20)").
pub fn cites_sections(title: &str) -> bool {
    if title.contains('§') {
        return true;
    }
    title.split('(').skip(1).any(|rest| {
        let inside = rest.split(')').next().unwrap_or_default().trim().to_lowercase();
        let named = ["ch.", "ch ", "chap", "sec", "p.", "pp", "page"].iter().any(|w| inside.starts_with(w));
        let numbered =
            inside.as_bytes().windows(3).any(|w| w[0].is_ascii_digit() && w[1] == b'.' && w[2].is_ascii_digit());
        named || numbered
    })
}

/// What is wrong with `title` for an agent to fix, or `None` when it follows the rule.
pub fn problem(kind: TitleKind, title: &str) -> Option<String> {
    let title = title.trim();
    let (what, name) = match kind {
        TitleKind::Unit if title.is_empty() => return Some("A unit needs a title of a couple of words.".to_owned()),
        TitleKind::Unit => ("A unit title is", title),
        TitleKind::Module => ("A module name is", split_number(title).1),
    };
    if cites_sections(title) {
        return Some(format!(
            "“{title}” cites textbook sections: leave them out of titles (sourceRefs cite the sources)."
        ));
    }
    let n = words(name);
    (n > MAX_WORDS).then(|| {
        let after = if kind == TitleKind::Module { " after its number" } else { "" };
        format!("{what} at most {MAX_WORDS} words{after}; “{title}” has {n}. Say it in a couple of words.")
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn words_are_what_spaces_and_slashes_separate() {
        assert_eq!(words("The chain rule"), 3);
        assert_eq!(words("Increasing/decreasing"), 2);
        assert_eq!(words("Increasing / decreasing"), 2);
        assert_eq!(words("Limits & continuity"), 2, "a lone symbol is not a word");
        assert_eq!(words("Limits — and more"), 3);
        assert_eq!(words("u-Substitution"), 1);
        assert_eq!(words("std::vector from scratch"), 3);
        assert_eq!(words("Tries (prefix trees)"), 3);
        assert_eq!(words("  "), 0);
    }

    #[test]
    fn a_module_number_is_split_off() {
        assert_eq!(split_number("3. Derivatives"), ("3.", "Derivatives"));
        assert_eq!(split_number("12) Series"), ("12)", "Series"));
        assert_eq!(split_number("2.4 Limits"), ("2.4", "Limits"));
        assert_eq!(split_number("Derivatives"), ("", "Derivatives"));
        assert_eq!(split_number("3D geometry"), ("", "3D geometry"), "a word starting with a digit is no number");
        assert_eq!(split_number("4."), ("", "4."), "nothing after it: no name to keep");
    }

    #[test]
    fn section_references_are_found() {
        assert!(cites_sections("3. Derivatives (§2.7–3.6)"));
        assert!(cites_sections("Applications §4.1"));
        assert!(cites_sections("Limits (2.2–2.6)"));
        assert!(cites_sections("Vectors (Ch. 12)"));
        assert!(cites_sections("Series (chapter 11)"));
        assert!(cites_sections("Integrals (pp. 300-340)"));
        assert!(cites_sections("Integrals (sections 5.2, 5.3)"));
        assert!(!cites_sections("Tries (prefix trees)"));
        assert!(!cites_sections("Rule of 0/3/5"));
        assert!(!cites_sections("3. Derivatives"));
        assert!(!cites_sections("Dynamic programming (1-D)"));
    }

    #[test]
    fn units_are_at_most_four_words_and_cite_no_sections() {
        assert_eq!(problem(TitleKind::Unit, "The chain rule"), None);
        assert_eq!(problem(TitleKind::Unit, "Increasing/decreasing and concavity"), None, "3 + 1 = 4 words");
        let long = problem(TitleKind::Unit, "Critical numbers and absolute extrema").expect("5 words");
        assert!(long.contains("at most 4 words") && long.contains("has 5"), "{long}");
        assert!(problem(TitleKind::Unit, "Computing limits: graphs, algebra, one-sided limits").is_some());
        let cited = problem(TitleKind::Unit, "Chain rule (§3.4)").expect("cites a section");
        assert!(cited.contains("section"), "{cited}");
        assert!(problem(TitleKind::Unit, " ").is_some(), "a title needs words");
    }

    #[test]
    fn a_module_number_does_not_count() {
        assert_eq!(problem(TitleKind::Module, "3. Derivatives"), None);
        assert_eq!(problem(TitleKind::Module, "4. Applications of derivatives"), None, "3 words after the number");
        assert_eq!(problem(TitleKind::Module, "Algorithms: trees, graphs & DP"), None, "& is no word: 4");
        let long = problem(TitleKind::Module, "OS: Processes, Threads & Concurrency today").expect("5 words");
        assert!(long.contains("has 5"), "{long}");
        let cited = problem(TitleKind::Module, "3. Derivatives (§2.7–3.6)").expect("cites sections");
        assert!(cited.contains("section"), "{cited}");
        assert_eq!(problem(TitleKind::Module, ""), None, "units may have no module");
    }
}
