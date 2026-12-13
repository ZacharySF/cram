use super::*;

#[test]
fn public_web_addresses_pass_and_come_back_normalised() {
    for (raw, want) in [
        ("https://www.youtube.com/watch?v=abc", "https://www.youtube.com/watch?v=abc"),
        ("  http://Example.COM/Notes  ", "http://example.com/Notes"),
        ("https://tamu.edu", "https://tamu.edu/"),
        ("https://8.8.8.8/x", "https://8.8.8.8/x"),
        ("https://[2606:4700::1111]/", "https://[2606:4700::1111]/"),
        ("https://openstax.org:443/books/calculus", "https://openstax.org/books/calculus"),
    ] {
        assert_eq!(check(raw).map(|u| u.to_string()), Ok(want.to_owned()), "{raw}");
    }
}

#[test]
fn not_web_links_are_refused() {
    for raw in [
        "",
        "   ",
        "youtube.com/watch",
        "/home/dreams/.ssh/id_ed25519",
        "file:///etc/passwd",
        "javascript:alert(1)",
        "data:text/html,hi",
        "ftp://example.com/x",
        "https://exa mple.com",
        "https://user:pass@example.com/",
        "https://user@example.com/",
    ] {
        assert!(check(raw).is_err(), "{raw} passed");
    }
    assert!(check(&format!("https://example.com/{}", "a".repeat(MAX_CHARS))).is_err());
}

#[test]
fn this_computer_and_private_networks_are_refused() {
    for raw in [
        "http://localhost:7357/api/courses",
        "http://LOCALHOST./",
        "http://app.localhost/",
        "http://127.0.0.1/",
        "http://127.1/",
        "http://2130706433/",
        "http://0x7f000001/",
        "http://0.0.0.0:8080/",
        "http://10.0.0.5/",
        "http://172.16.3.4/",
        "http://192.168.1.1/admin",
        "http://169.254.169.254/latest/meta-data/",
        "http://100.101.102.103/",
        "http://[::1]/",
        "http://[::ffff:127.0.0.1]/",
        "http://[fd7a:115c:a1e0::1]/",
        "http://[fe80::1]/",
        "http://printer.local/",
        "http://nas.lan/",
        "http://my-laptop.tail1234.ts.net/",
        "http://router/",
        "http://metadata.google.internal/",
        "http://255.255.255.255/",
    ] {
        assert!(check(raw).is_err(), "{raw} passed");
    }
}

#[test]
fn agents_open_files_and_only_allowed_public_links() {
    let source = |kind, path: &str, accepted| Source {
        id: "s".into(),
        course_id: "c".into(),
        name: "n".into(),
        kind,
        path: path.into(),
        bytes: 0,
        added_at: 0,
        accepted,
        priority: false,
        note: String::new(),
    };
    assert!(agents_may_open(&source(SourceKind::Textbook, "/home/x/book.pdf", true)));
    assert!(agents_may_open(&source(SourceKind::Link, "https://openstax.org/", true)));
    assert!(!agents_may_open(&source(SourceKind::Link, "https://openstax.org/", false)), "not allowed yet");
    assert!(!agents_may_open(&source(SourceKind::Link, "/etc/passwd", true)), "an old row that isn't a web link");
    assert_eq!(host(&check("https://www.youtube.com/watch?v=1").expect("ok")), "youtube.com");
}
