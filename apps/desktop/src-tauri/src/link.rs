//! `cram://` deep links. Only `cram://import?share=<share>` is understood, and only for shares on the CRAM share
//! service: an `https://cram.songseeker.cc/...` link or a bare share id. Anything else is ignored.

use tauri::Url;

pub const SCHEME: &str = "cram";
const SHARE_HOST: &str = "cram.songseeker.cc";

/// The app page a deep link opens on the server at `base`, or `None` when the link isn't one we accept.
pub fn target(link: &Url, base: &Url) -> Option<Url> {
    if link.scheme() != SCHEME || link.host_str() != Some("import") || !matches!(link.path(), "" | "/") {
        return None;
    }
    let share = link.query_pairs().find(|(k, _)| k == "share").map(|(_, v)| v.trim().to_owned())?;
    if !valid_share(&share) {
        return None;
    }
    let mut page = base.join("import").ok()?;
    page.query_pairs_mut().append_pair("share", &share);
    Some(page)
}

fn valid_share(share: &str) -> bool {
    if !share.contains("://") {
        return (4..=32).contains(&share.len()) && share.bytes().all(|b| b.is_ascii_alphanumeric());
    }
    Url::parse(share).is_ok_and(|u| {
        u.scheme() == "https"
            && u.host_str() == Some(SHARE_HOST)
            && u.port().is_none()
            && u.username().is_empty()
            && u.password().is_none()
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn open(link: &str) -> Option<String> {
        let base = Url::parse("http://127.0.0.1:7357/").expect("base");
        target(&Url::parse(link).expect("link"), &base).map(String::from)
    }

    #[test]
    fn opens_share_pages_and_ids() {
        assert_eq!(
            open("cram://import?share=https%3A%2F%2Fcram.songseeker.cc%2Fs%2Fk3x9abcd12").as_deref(),
            Some("http://127.0.0.1:7357/import?share=https%3A%2F%2Fcram.songseeker.cc%2Fs%2Fk3x9abcd12")
        );
        assert_eq!(
            open("cram://import?share=https://cram.songseeker.cc/s/k3x9abcd12").as_deref(),
            Some("http://127.0.0.1:7357/import?share=https%3A%2F%2Fcram.songseeker.cc%2Fs%2Fk3x9abcd12")
        );
        assert_eq!(
            open("cram://import/?share=k3x9abcd12").as_deref(),
            Some("http://127.0.0.1:7357/import?share=k3x9abcd12")
        );
    }

    #[test]
    fn ignores_everything_else() {
        for link in [
            "cram://import",
            "cram://import?share=",
            "cram://import?share=http%3A%2F%2Fcram.songseeker.cc%2Fs%2Fk3x9abcd12",
            "cram://import?share=https%3A%2F%2Fevil.example%2Fs%2Fk3x9abcd12",
            "cram://import?share=https%3A%2F%2Fcram.songseeker.cc.evil.example%2Fs%2Fk3x9abcd12",
            "cram://import?share=https%3A%2F%2Fme%40cram.songseeker.cc%2Fs%2Fk3x9abcd12",
            "cram://import?share=https%3A%2F%2Fcram.songseeker.cc%3A8443%2Fs%2Fk3x9abcd12",
            "cram://import?share=javascript%3Aalert(1)",
            "cram://import?share=..%2F..%2Fapi",
            "cram://settings?share=k3x9abcd12",
            "cram://import/elsewhere?share=k3x9abcd12",
            "https://import?share=k3x9abcd12",
        ] {
            assert_eq!(open(link), None, "{link}");
        }
    }
}
