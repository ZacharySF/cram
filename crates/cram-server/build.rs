// The web app is embedded with rust-embed (`api.rs`, `#[folder = "../../web/build"]`). Cargo doesn't know about
// that folder, so after `pnpm build` a build of this crate could keep serving the old pages. Watching the folder makes
// any change to the built web app recompile this crate.
//
// Cargo counts a watched path that doesn't exist as changed on every run, which would rebuild this crate each time
// until the web app is built. So a missing `web/build` is made, empty (gitignored; `pnpm build` fills it, and that
// change is seen); until then `cram` says on every page that the UI isn't built.
fn main() {
    let build = std::path::Path::new("../../web/build");
    if !build.is_dir() {
        println!("cargo:warning=web/build is missing: run `pnpm build` in web/ so cram has a UI to serve.");
        if let Err(e) = std::fs::create_dir_all(build) {
            println!("cargo:warning=couldn't make web/build ({e}); this crate rebuilds on every run until it exists.");
        }
    }
    println!("cargo:rerun-if-changed=../../web/build");
}
