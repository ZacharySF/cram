//! `.cram` files: a deflate zip of the JSON entries in docs/sharing.md plus optional source files. Reading
//! enforces the spec's limits (50 MB file, 200 MB unpacked), rejects unsafe paths and validates every entry.

use std::collections::HashMap;
use std::io::{Cursor, Read, Seek, Write};
use std::path::{Path, PathBuf};

use contract::SourceKind;
use cram_core::share::{
    self, Bundle, MAX_BUNDLE_BYTES, MAX_UNPACKED_BYTES, Manifest, SharedCard, SharedChat, SharedCourse, SharedPrereq,
    SharedQuiz, SharedSource, SharedUnit,
};
use serde::Serialize;
use serde::de::DeserializeOwned;
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipArchive, ZipWriter};

use crate::error::{ApiErr, ApiResult};
use crate::links;

const MB: u64 = 1024 * 1024;
/// More entries than any real course could need (one per chat and source file plus the JSON).
const MAX_ENTRIES: usize = 20_000;

/// A source file to pack as `sources/<key>/<name>`.
#[derive(Debug, Clone)]
pub struct PackFile {
    pub key: String,
    pub name: String,
    pub path: PathBuf,
}

/// A read bundle: its entries, where each included source file sits in the zip (source key → entry name), and how
/// many web links were left out for not being public web addresses.
#[derive(Debug, Clone)]
pub struct Unpacked {
    pub bundle: Bundle,
    pub files: HashMap<String, String>,
    pub links_left_out: u32,
}

fn mb(bytes: u64) -> String {
    format!("{:.1}", bytes as f64 / MB as f64)
}

fn too_big(bytes: u64, with_files: bool) -> ApiErr {
    let advice = if with_files { " Share it without the source files." } else { "" };
    ApiErr::new(
        axum::http::StatusCode::PAYLOAD_TOO_LARGE,
        format!("This course comes to {} MB; a shared course can be at most 50 MB.{advice}", mb(bytes)),
    )
}

/// A file name that stays one path component.
fn entry_file_name(name: &str) -> String {
    let clean: String = name.chars().map(|c| if c == '/' || c == '\\' || c.is_control() { '_' } else { c }).collect();
    let clean = clean.trim().to_owned();
    if clean.is_empty() || clean == "." || clean == ".." { "file".to_owned() } else { clean }
}

/// Packs a bundle. Fails readably when it would exceed 50 MB.
pub fn write(b: &Bundle, files: &[PackFile]) -> ApiResult<Vec<u8>> {
    let raw: u64 = files.iter().map(|f| std::fs::metadata(&f.path).map(|m| m.len()).unwrap_or(0)).sum();
    if raw > MAX_BUNDLE_BYTES {
        return Err(too_big(raw, true));
    }
    let opts = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);
    let mut zip = ZipWriter::new(Cursor::new(Vec::new()));
    put_json(&mut zip, "manifest.json", &b.manifest)?;
    put_json(&mut zip, "course.json", &b.course)?;
    put_json(&mut zip, "units.json", &b.units)?;
    put_json(&mut zip, "prereqs.json", &b.prereqs)?;
    put_json(&mut zip, "cards.json", &b.cards)?;
    if b.manifest.includes.quizzes {
        put_json(&mut zip, "quizzes.json", &b.quizzes)?;
    }
    // Web links go in their own entry (format 2): CRAM from before links ignores it, so instead of failing on a
    // source kind it doesn't know, it reads the manifest's version and says the course is from a newer CRAM.
    let (links, files_only): (Vec<&SharedSource>, Vec<&SharedSource>) =
        b.sources.iter().partition(|s| s.kind == SourceKind::Link);
    put_json(&mut zip, "sources.json", &files_only)?;
    if !links.is_empty() {
        put_json(&mut zip, "links.json", &links)?;
    }
    for c in &b.chats {
        put_json(&mut zip, &format!("chats/{}.json", c.key), c)?;
    }
    for f in files {
        zip.start_file(format!("sources/{}/{}", f.key, entry_file_name(&f.name)), opts).map_err(pack_error)?;
        let mut file = std::fs::File::open(&f.path)?;
        std::io::copy(&mut file, &mut zip)?;
    }
    let out = zip.finish().map_err(pack_error)?.into_inner();
    let len = out.len() as u64;
    if len > MAX_BUNDLE_BYTES {
        return Err(too_big(len, !files.is_empty()));
    }
    Ok(out)
}

fn pack_error(e: zip::result::ZipError) -> ApiErr {
    ApiErr::internal(format!("Couldn't pack the course: {e}"))
}

fn put_json<W: Write + Seek, T: Serialize + ?Sized>(zip: &mut ZipWriter<W>, name: &str, value: &T) -> ApiResult<()> {
    let opts = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);
    zip.start_file(name, opts).map_err(pack_error)?;
    let bytes = serde_json::to_vec(value).map_err(|e| ApiErr::internal(format!("Couldn't write the course: {e}")))?;
    zip.write_all(&bytes)?;
    Ok(())
}

fn not_cram(why: &str) -> ApiErr {
    ApiErr::bad(format!("This file isn't a CRAM course ({why})."))
}

fn damaged(why: impl std::fmt::Display) -> ApiErr {
    ApiErr::bad(format!("This course file is damaged: {why}."))
}

fn bomb() -> ApiErr {
    ApiErr::bad("This file unpacks to more than 200 MB, so CRAM won't open it.")
}

/// Rejects absolute paths, `..` components, backslashes and drive letters.
fn check_path(name: &str) -> ApiResult<()> {
    let drive = name.len() >= 2 && name.as_bytes()[1] == b':' && name.as_bytes()[0].is_ascii_alphabetic();
    let unsafe_path = name.starts_with('/')
        || name.contains('\\')
        || name.contains('\0')
        || drive
        || name.split('/').any(|part| part == "..");
    if unsafe_path {
        return Err(ApiErr::bad(format!("This file has an unsafe path inside (“{name}”), so CRAM won't open it.")));
    }
    Ok(())
}

/// What an entry is, by name.
enum Entry {
    Json(&'static str),
    Chat(String),
    Source(String),
    Other,
}

fn classify(name: &str) -> Entry {
    const JSON: [&str; 8] = [
        "manifest.json",
        "course.json",
        "units.json",
        "prereqs.json",
        "cards.json",
        "quizzes.json",
        "sources.json",
        "links.json",
    ];
    if let Some(known) = JSON.iter().find(|j| **j == name) {
        return Entry::Json(known);
    }
    if let Some(key) = name.strip_prefix("chats/").and_then(|r| r.strip_suffix(".json"))
        && share::valid_key(key)
    {
        return Entry::Chat(key.to_owned());
    }
    if let Some((key, file)) = name.strip_prefix("sources/").and_then(|r| r.split_once('/'))
        && share::valid_key(key)
        && !file.is_empty()
        && !file.contains('/')
    {
        return Entry::Source(key.to_owned());
    }
    Entry::Other
}

/// Reads at most `budget` bytes of an entry; more is the zip-bomb guard tripping.
fn read_capped(r: &mut impl Read, budget: &mut u64, out: &mut impl Write) -> ApiResult<()> {
    let n = std::io::copy(&mut r.take(*budget + 1), out).map_err(damaged)?;
    if n > *budget {
        return Err(bomb());
    }
    *budget -= n;
    Ok(())
}

fn parse<T: DeserializeOwned>(name: &str, bytes: &[u8]) -> ApiResult<T> {
    serde_json::from_slice(bytes).map_err(|e| damaged(format!("{name}: {e}")))
}

fn open<R: Read + Seek>(reader: R) -> ApiResult<ZipArchive<R>> {
    ZipArchive::new(reader).map_err(|_| not_cram("it isn't a zip archive"))
}

/// Reads and validates a `.cram` file.
pub fn read(bytes: &[u8]) -> ApiResult<Unpacked> {
    read_limited(bytes, MAX_UNPACKED_BYTES)
}

fn read_limited(bytes: &[u8], unpacked_limit: u64) -> ApiResult<Unpacked> {
    if bytes.len() as u64 > MAX_BUNDLE_BYTES {
        return Err(ApiErr::new(
            axum::http::StatusCode::PAYLOAD_TOO_LARGE,
            format!("This file is {} MB; CRAM opens shared courses up to 50 MB.", mb(bytes.len() as u64)),
        ));
    }
    let mut zip = open(Cursor::new(bytes))?;
    if zip.len() > MAX_ENTRIES {
        return Err(damaged("it has too many files inside"));
    }
    let mut budget = unpacked_limit;
    let mut json: HashMap<&'static str, Vec<u8>> = HashMap::new();
    let mut chats: Vec<(String, Vec<u8>)> = Vec::new();
    let mut files: HashMap<String, String> = HashMap::new();
    for i in 0..zip.len() {
        let mut entry = zip.by_index(i).map_err(damaged)?;
        let name = entry.name().to_owned();
        check_path(&name)?;
        if entry.enclosed_name().is_none() {
            return Err(ApiErr::bad(format!("This file has an unsafe path inside (“{name}”), so CRAM won't open it.")));
        }
        if entry.is_dir() {
            continue;
        }
        if entry.size() > budget {
            return Err(bomb());
        }
        match classify(&name) {
            Entry::Json(which) => {
                let mut buf = Vec::new();
                read_capped(&mut entry, &mut budget, &mut buf)?;
                json.insert(which, buf);
            }
            Entry::Chat(key) => {
                let mut buf = Vec::new();
                read_capped(&mut entry, &mut budget, &mut buf)?;
                chats.push((key, buf));
            }
            Entry::Source(key) => {
                // Unpacked now only to enforce the size limit; the file is extracted on import.
                read_capped(&mut entry, &mut budget, &mut std::io::sink())?;
                files.entry(key).or_insert(name);
            }
            Entry::Other => {}
        }
    }
    let Some(manifest) = json.get("manifest.json") else { return Err(not_cram("no manifest.json")) };
    let manifest: Manifest = parse("manifest.json", manifest)?;
    // Before anything else: a newer CRAM's course may hold entries this one can't parse.
    if manifest.version > share::VERSION {
        return Err(ApiErr::bad(share::NEWER));
    }
    let required = |name: &'static str| json.get(name).ok_or_else(|| damaged(format!("{name} is missing")));
    let course: SharedCourse = parse("course.json", required("course.json")?)?;
    let units: Vec<SharedUnit> = parse("units.json", required("units.json")?)?;
    let prereqs: Vec<SharedPrereq> = parse("prereqs.json", required("prereqs.json")?)?;
    let cards: Vec<SharedCard> = parse("cards.json", required("cards.json")?)?;
    // Version 1 files from CRAM with links had them in sources.json; version 2 has them in links.json.
    let mut sources: Vec<SharedSource> = parse("sources.json", required("sources.json")?)?;
    if let Some(b) = json.get("links.json") {
        let links: Vec<SharedSource> = parse("links.json", b)?;
        if links.iter().any(|l| l.kind != SourceKind::Link) {
            return Err(damaged("links.json holds something that isn't a link"));
        }
        sources.extend(links);
    }
    let before = sources.len();
    sources.retain_mut(|s| {
        if s.kind != SourceKind::Link {
            return true;
        }
        s.included = false;
        match links::check(&s.url) {
            Ok(url) => {
                s.url = url.to_string();
                true
            }
            Err(_) => false,
        }
    });
    let links_left_out = u32::try_from(before - sources.len()).unwrap_or(u32::MAX);
    let quizzes: Vec<SharedQuiz> = match json.get("quizzes.json") {
        Some(b) => parse("quizzes.json", b)?,
        None => Vec::new(),
    };
    let mut parsed_chats: Vec<SharedChat> = Vec::with_capacity(chats.len());
    for (key, buf) in chats {
        let chat: SharedChat = parse(&format!("chats/{key}.json"), &buf)?;
        if chat.key != key {
            return Err(damaged(format!("chats/{key}.json belongs to another chat")));
        }
        parsed_chats.push(chat);
    }
    parsed_chats.sort_by(|a, b| a.key.cmp(&b.key));
    // A source marked included whose file is missing is shared by name only.
    for s in &mut sources {
        s.included = s.included && files.contains_key(&s.key);
    }
    files.retain(|key, _| sources.iter().any(|s| &s.key == key && s.included));
    let bundle = Bundle { manifest, course, units, prereqs, cards, quizzes, sources, chats: parsed_chats };
    share::validate(&bundle).map_err(ApiErr::bad)?;
    Ok(Unpacked { bundle, files, links_left_out })
}

/// Creates `dir/name`, or `name (2).ext`, … when taken.
fn create_unique(dir: &Path, name: &str) -> std::io::Result<(PathBuf, std::fs::File)> {
    let (stem, ext) = match name.rfind('.') {
        Some(i) if i > 0 => (&name[..i], &name[i..]),
        _ => (name, ""),
    };
    for n in 1..10_000 {
        let candidate = if n == 1 { name.to_owned() } else { format!("{stem} ({n}){ext}") };
        let path = dir.join(&candidate);
        match std::fs::OpenOptions::new().write(true).create_new(true).open(&path) {
            Ok(f) => return Ok((path, f)),
            Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => continue,
            Err(e) => return Err(e),
        }
    }
    Err(std::io::Error::other("no free file name"))
}

/// Extracts source files (source key → zip entry name) from a `.cram` on disk into `dir`, under their file names.
/// Answers source key → (absolute path, bytes). On failure nothing extracted stays behind.
pub fn extract_sources(
    cram: &Path,
    wanted: &HashMap<String, String>,
    dir: &Path,
) -> ApiResult<HashMap<String, (String, u64)>> {
    if wanted.is_empty() {
        return Ok(HashMap::new());
    }
    std::fs::create_dir_all(dir)?;
    let mut zip = open(std::fs::File::open(cram)?)?;
    let mut out: HashMap<String, (String, u64)> = HashMap::new();
    let mut budget = MAX_UNPACKED_BYTES;
    let result: ApiResult<()> = (|| {
        for (key, entry_name) in wanted {
            check_path(entry_name)?;
            let mut entry = zip.by_name(entry_name).map_err(damaged)?;
            let file_name = entry_name.rsplit('/').next().map(entry_file_name).unwrap_or_else(|| "file".to_owned());
            let (path, mut file) = create_unique(dir, &file_name)?;
            let before = budget;
            // Record first so a failure below removes the partial file too.
            let abs = std::fs::canonicalize(&path).unwrap_or(path).display().to_string();
            out.insert(key.clone(), (abs, 0));
            read_capped(&mut entry, &mut budget, &mut file)?;
            file.flush()?;
            if let Some(slot) = out.get_mut(key) {
                slot.1 = before - budget;
            }
        }
        Ok(())
    })();
    if let Err(e) = result {
        for (path, _) in out.values() {
            let _ = std::fs::remove_file(path);
        }
        return Err(e);
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;
    use cram_core::share::{Counts, Includes, SharedSettings};

    fn bundle() -> Bundle {
        Bundle {
            manifest: Manifest {
                format: share::FORMAT.into(),
                version: share::VERSION,
                revision: 1,
                title: "Calc".into(),
                subject: String::new(),
                author: "M".into(),
                note: String::new(),
                created_at: 0,
                counts: Counts { units: 1, sources: 1, ..Counts::default() },
                includes: Includes { sources: true, ..Includes::default() },
                modules: vec![],
            },
            course: SharedCourse {
                title: "Calc".into(),
                subject: String::new(),
                exam_label: "Final exam".into(),
                exam_at: None,
                settings: SharedSettings::from_settings(&crate::ops::default_settings()),
            },
            units: vec![SharedUnit {
                key: "u1".into(),
                title: "Limits".into(),
                summary: String::new(),
                objectives: vec![],
                est_minutes: 30,
                weight: 2,
                module: String::new(),
                source_refs: vec![],
            }],
            prereqs: vec![],
            cards: vec![],
            quizzes: vec![],
            sources: vec![SharedSource {
                key: "s1".into(),
                name: "notes.txt".into(),
                kind: contract::SourceKind::Notes,
                bytes: 5,
                included: true,
                url: String::new(),
            }],
            chats: vec![],
        }
    }

    fn temp_dir(tag: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("cram-bundle-{tag}-{}", crate::app::new_id()));
        std::fs::create_dir_all(&d).expect("temp dir");
        d
    }

    /// A zip with arbitrary entries.
    fn raw_zip(entries: &[(&str, &[u8])]) -> Vec<u8> {
        let mut zip = ZipWriter::new(Cursor::new(Vec::new()));
        let opts = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);
        for (name, data) in entries {
            zip.start_file(*name, opts).expect("entry");
            zip.write_all(data).expect("data");
        }
        zip.finish().expect("zip").into_inner()
    }

    #[test]
    fn round_trip_with_a_source_file() {
        let dir = temp_dir("rt");
        let src = dir.join("notes.txt");
        std::fs::write(&src, b"hello").expect("source");
        let b = bundle();
        let bytes = write(&b, &[PackFile { key: "s1".into(), name: "notes.txt".into(), path: src }]).expect("packed");
        let un = read(&bytes).expect("read back");
        assert_eq!(un.bundle, b);
        assert_eq!(un.files.get("s1").map(String::as_str), Some("sources/s1/notes.txt"));

        let cram = dir.join("x.cram");
        std::fs::write(&cram, &bytes).expect("cram");
        let out = dir.join("out");
        let got = extract_sources(&cram, &un.files, &out).expect("extracted");
        let (path, n) = &got["s1"];
        assert_eq!(*n, 5);
        assert!(Path::new(path).is_absolute());
        assert_eq!(std::fs::read(path).expect("file"), b"hello");
        // A second extraction never overwrites.
        let again = extract_sources(&cram, &un.files, &out).expect("extracted again");
        assert!(again["s1"].0.ends_with("notes (2).txt"));
        std::fs::remove_dir_all(dir).ok();
    }

    #[test]
    fn a_missing_file_means_shared_by_name_only() {
        let b = bundle();
        let bytes = write(&b, &[]).expect("packed");
        let un = read(&bytes).expect("read");
        assert!(!un.bundle.sources[0].included);
        assert!(un.files.is_empty());
    }

    #[test]
    fn rejects_what_is_not_a_course() {
        let e = read(b"not a zip").unwrap_err();
        assert_eq!(e.message, "This file isn't a CRAM course (it isn't a zip archive).");
        let e = read(&raw_zip(&[("units.json", b"[]")])).unwrap_err();
        assert_eq!(e.message, "This file isn't a CRAM course (no manifest.json).");
        // A damaged units.json.
        let manifest = serde_json::to_vec(&bundle().manifest).expect("json");
        let course = serde_json::to_vec(&bundle().course).expect("json");
        let bytes = raw_zip(&[
            ("manifest.json", &manifest),
            ("course.json", &course),
            ("units.json", b"[{\"key\": 3}]"),
            ("prereqs.json", b"[]"),
            ("cards.json", b"[]"),
            ("sources.json", b"[]"),
        ]);
        let e = read(&bytes).unwrap_err();
        assert!(e.message.starts_with("This course file is damaged: units.json:"), "{}", e.message);
    }

    #[test]
    fn rejects_unsafe_paths() {
        let manifest = serde_json::to_vec(&bundle().manifest).expect("json");
        for evil in ["../evil.txt", "sources/s1/../../evil", "/etc/passwd", "C:/x", "a\\b"] {
            let e = read(&raw_zip(&[("manifest.json", &manifest), (evil, b"x")])).unwrap_err();
            assert!(e.message.contains("unsafe path"), "{evil}: {}", e.message);
        }
    }

    #[test]
    fn rejects_zip_bombs() {
        // Highly compressible data past the unpacked limit (2 MB of zeros against a 1 MB limit; the real limit is
        // 200 MB, the same code path).
        let zeros = vec![0u8; 2 * MB as usize];
        let manifest = serde_json::to_vec(&bundle().manifest).expect("json");
        let bytes = raw_zip(&[("manifest.json", &manifest), ("sources/s1/zeros.bin", &zeros)]);
        assert!(bytes.len() < 64 * 1024, "deflated to {} bytes", bytes.len());
        assert_eq!(read_limited(&bytes, MB).unwrap_err().message, bomb().message);
        // Many small entries add up too.
        let half = vec![0u8; (MB / 2 + 1) as usize];
        let bytes = raw_zip(&[("manifest.json", &manifest), ("sources/a/x", &half), ("sources/b/y", &half)]);
        assert_eq!(read_limited(&bytes, MB).unwrap_err().message, bomb().message);
    }

    #[test]
    fn refuses_to_pack_over_50_mb() {
        let dir = temp_dir("big");
        let big = dir.join("big.pdf");
        let f = std::fs::File::create(&big).expect("file");
        f.set_len(51 * MB).expect("sparse");
        let e = write(&bundle(), &[PackFile { key: "s1".into(), name: "big.pdf".into(), path: big }]).unwrap_err();
        assert!(e.message.contains("Share it without the source files."), "{}", e.message);
        std::fs::remove_dir_all(dir).ok();
    }
}
