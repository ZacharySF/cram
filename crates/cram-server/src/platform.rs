//! What differs between Linux and Windows when CRAM touches the rest of the computer: finding and starting other
//! programs, opening a page in the browser, naming files, and removing a folder an agent is still leaving.

use std::ffi::OsStr;
use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};

use tokio::process::{Child, Command};

/// How long [`remove_dir`] waits for a program to leave the folder; omp exits soon after its stdin closes.
const LEAVING: Duration = Duration::from_secs(10);

/// The first of `names` in the folders of `path` (a `PATH` value) that can be run.
pub fn find_program(path: &OsStr, names: &[&str]) -> Option<PathBuf> {
    std::env::split_paths(path).flat_map(|dir| names.iter().map(move |n| dir.join(n))).find_map(runnable)
}

#[cfg(unix)]
fn runnable(program: PathBuf) -> Option<PathBuf> {
    use std::os::unix::fs::PermissionsExt;
    std::fs::metadata(&program).is_ok_and(|m| m.is_file() && m.permissions().mode() & 0o111 != 0).then_some(program)
}

/// Windows tells programs by their ending: `omp` is `omp.exe`, or the `omp.cmd` npm installs.
#[cfg(windows)]
fn runnable(program: PathBuf) -> Option<PathBuf> {
    ["exe", "cmd", "bat"].iter().map(|ending| program.with_added_extension(ending)).find(|p| p.is_file())
}

/// `program` as a child process.
#[cfg(not(windows))]
pub fn command(program: &Path) -> Command {
    Command::new(program)
}

/// `program` as a child process without a console window: the desktop app has no console to share, so each program
/// would flash up its own.
#[cfg(windows)]
pub fn command(program: &Path) -> Command {
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    let mut command = Command::new(program);
    command.creation_flags(CREATE_NO_WINDOW);
    command
}

/// Runs `program args` in a new terminal window. The window closes when it is done, and stays to be read when it
/// failed. `args` are CRAM's own words: they go to `cmd` as they are.
#[cfg(windows)]
pub fn window(title: &str, program: &Path, args: &str) -> std::io::Result<Child> {
    let dir = program.parent().filter(|d| !d.as_os_str().is_empty()).unwrap_or(Path::new("."));
    let name = program.file_name().unwrap_or(program.as_os_str()).to_string_lossy();
    let start = format!("/c start \"{title}\" /wait /D \"{}\" cmd /c \"{name} {args} || pause\"", dir.display());
    command(Path::new("cmd.exe")).raw_arg(start).spawn()
}

/// Ends `child` at once.
#[cfg(not(windows))]
pub async fn kill(child: &mut Child) {
    let _ = child.start_kill();
}

/// Ends `child` and what it started at once: npm's `omp.cmd` and bun's `omp.exe` only launch the real omp, which would
/// go on thinking without them.
#[cfg(windows)]
pub async fn kill(child: &mut Child) {
    use std::process::Stdio;
    if let Some(pid) = child.id() {
        let mut taskkill = command(Path::new("taskkill.exe"));
        taskkill.args(["/T", "/F", "/PID", &pid.to_string()]).stdout(Stdio::null()).stderr(Stdio::null());
        let _ = taskkill.status().await;
    }
    let _ = child.start_kill();
}

/// Opens a web page in the browser (or a `mailto:` link in the mail app).
pub fn open_url(url: &str) {
    #[cfg(windows)]
    let (opener, args) = ("rundll32.exe", ["url.dll,FileProtocolHandler", url]);
    #[cfg(not(windows))]
    let (opener, args) = ("xdg-open", [url]);
    if let Err(e) = std::process::Command::new(opener).args(args).spawn() {
        tracing::warn!("{opener}: {e}");
    }
}

/// `name` (one path component) as a file name this computer can keep.
pub fn file_name(name: String) -> String {
    if cfg!(windows) { windows_file_name(&name) } else { name }
}

/// Windows refuses some characters, a dot or space at the end, and the names of its devices (`aux.pdf` too).
fn windows_file_name(name: &str) -> String {
    let refused = |c: char| c.is_control() || r#"<>:"/\|?*"#.contains(c);
    let name: String = name.chars().map(|c| if refused(c) { '_' } else { c }).collect();
    let name = name.trim_end_matches(['.', ' ']);
    let stem = name.split('.').next().unwrap_or_default().trim_end().to_ascii_uppercase();
    let device = matches!(stem.as_str(), "CON" | "PRN" | "AUX" | "NUL")
        || stem.strip_prefix("COM").or(stem.strip_prefix("LPT")).is_some_and(|n| matches!(n.as_bytes(), [b'1'..=b'9']));
    if device || name.is_empty() { format!("_{name}") } else { name.to_owned() }
}

/// Removes a folder and what is in it; one that isn't there is fine. Windows keeps a folder while a program runs in
/// it, so an agent just told to stop gets a few seconds to leave.
pub async fn remove_dir(dir: &Path) {
    let started = Instant::now();
    while let Err(e) = tokio::fs::remove_dir_all(dir).await {
        if e.kind() == std::io::ErrorKind::NotFound {
            return;
        }
        if !cfg!(windows) || started.elapsed() > LEAVING {
            tracing::warn!("removing {}: {e}", dir.display());
            return;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
}

#[cfg(test)]
pub(crate) mod tests {
    use super::*;
    use crate::app::new_id;

    /// A stand-in program for tests: the shell script `body`, saved as `dir/name` and ready to start. Windows can't
    /// start a script by its `#!` line, so there it gets a `.cmd` beside it that hands it to `sh` (Git for Windows).
    pub(crate) fn stand_in(dir: &Path, name: &str, body: &str) -> PathBuf {
        let file = dir.join(name);
        std::fs::write(&file, body).expect("script");
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            std::fs::set_permissions(&file, std::fs::Permissions::from_mode(0o755)).expect("chmod");
            file
        }
        #[cfg(windows)]
        {
            let start = file.with_added_extension("cmd");
            let posix = file.display().to_string().replace('\\', "/");
            std::fs::write(&start, format!("@sh \"{posix}\" %*\r\n")).expect("cmd");
            start
        }
    }

    fn scratch(tag: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("cram-platform-{tag}-{}", new_id()));
        std::fs::create_dir_all(&dir).expect("scratch dir");
        dir
    }

    #[test]
    fn a_program_is_found_by_its_plain_name_and_only_when_it_can_run() {
        let (empty, dir) = (scratch("empty"), scratch("find"));
        let path = std::env::join_paths([&empty, &dir]).expect("a PATH");
        // a file of that name that isn't a program: no exec bit, or no .exe/.cmd
        std::fs::write(dir.join("omp"), "notes").expect("file");
        assert_eq!(find_program(&path, &["omp"]), None);

        let cmd = stand_in(&dir, "omp", "#!/bin/sh\n");
        assert_eq!(find_program(&path, &["omp"]), Some(cmd));
        assert_eq!(find_program(&path, &["whisper-cli", "omp"]), find_program(&path, &["omp"]), "any of the names");
        assert_eq!(find_program(&path, &["whisper-cli"]), None);

        if cfg!(windows) {
            std::fs::write(dir.join("omp.exe"), "").expect("exe");
            assert_eq!(find_program(&path, &["omp"]), Some(dir.join("omp.exe")), "the program itself before its shim");
        }
        for d in [empty, dir] {
            std::fs::remove_dir_all(d).ok();
        }
    }

    #[test]
    fn windows_file_names_lose_only_what_windows_refuses() {
        for same in ["Stewart §2.3.pdf", "notes (2).txt", "console.md", "aux notes.pdf", "COM10.txt", ".cram"] {
            assert_eq!(windows_file_name(same), same);
        }
        for (name, want) in [
            // a colon would put the bytes in a hidden stream of a file called “Lecture 3”
            ("Lecture 3: Vectors.pdf", "Lecture 3_ Vectors.pdf"),
            ("what is a <limit>?.txt", "what is a _limit__.txt"),
            (r#"a/b\c|d*e"f"#, "a_b_c_d_e_f"),
            ("chapter 1. ", "chapter 1"),
            // devices, whatever the ending
            ("aux.pdf", "_aux.pdf"),
            ("NUL", "_NUL"),
            ("com1.tar.gz", "_com1.tar.gz"),
            ("Lpt9 .txt", "_Lpt9 .txt"),
            ("...", "_"),
        ] {
            assert_eq!(windows_file_name(name), want, "{name}");
        }
    }

    #[tokio::test]
    async fn a_folder_a_program_is_still_leaving_is_removed() {
        let (dir, bin) = (scratch("leaving"), scratch("leaving-bin"));
        std::fs::write(dir.join("notes.txt"), "private").expect("file");
        let busy = stand_in(&bin, "busy", "#!/bin/sh\nsleep 1\n");
        let mut busy = command(&busy).current_dir(&dir).spawn().expect("busy");
        remove_dir(&dir).await;
        assert!(!dir.exists(), "gone with everything in it");
        busy.wait().await.expect("it left");
        remove_dir(&dir).await;
        std::fs::remove_dir_all(bin).ok();
    }
}
