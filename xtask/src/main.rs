//! `cargo run -p xtask -- bindings`: regenerate the web UI's TypeScript types from `contract`.

fn main() {
    let cmd = std::env::args().nth(1).unwrap_or_default();
    match cmd.as_str() {
        "bindings" => {
            let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("..");
            let out = root.join("web/src/lib/api/bindings.ts");
            std::fs::create_dir_all(out.parent().unwrap()).expect("create bindings dir");
            contract::write_bindings(&out).expect("write bindings");
            println!("wrote {}", out.display());
        }
        _ => {
            eprintln!("usage: cargo run -p xtask -- bindings");
            std::process::exit(2);
        }
    }
}
