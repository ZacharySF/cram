// The web app is embedded with rust-embed (`api.rs`, `#[folder = "../../web/build"]`). Cargo doesn't know about
// that folder, so after `pnpm build` a release build could keep serving the old pages. Watching the folder makes
// any change to the built web app recompile this crate.
fn main() {
    println!("cargo:rerun-if-changed=../../web/build");
}
