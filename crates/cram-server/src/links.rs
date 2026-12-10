//! Web links as course sources (docs/sharing.md "Links"). One check for every link, wherever it comes from: added on
//! the Sources page, by an agent's `add_link`, in a quick cram, or inside an imported course. Agents open links with
//! `read`, so a link must be a public web page: never a file on this computer, this computer itself, or a private
//! network it can reach (the router, a Tailscale peer, a dev server).

use std::net::{Ipv4Addr, Ipv6Addr};

use contract::{Source, SourceKind};
use url::{Host, Url};

/// Longest address kept.
pub const MAX_CHARS: usize = 2048;

const NOT_AN_ADDRESS: &str = "That isn't a web address. Paste a link that starts with https://.";
const NOT_PUBLIC: &str =
    "That link points at this computer or a private network. Only public web pages and videos can be sources.";

/// Names that never reach a public site: this computer, the local network, a tailnet.
const LOCAL_NAMES: [&str; 9] =
    ["localhost", "local", "localdomain", "internal", "intranet", "lan", "home", "home.arpa", "ts.net"];

fn private_v4(ip: Ipv4Addr) -> bool {
    let [a, b, c, _] = ip.octets();
    ip.is_private()
        || ip.is_loopback()
        || ip.is_link_local()
        || ip.is_unspecified()
        || ip.is_broadcast()
        || ip.is_documentation()
        || ip.is_multicast()
        || a == 0
        // shared address space (carrier NAT, Tailscale)
        || (a == 100 && (64..128).contains(&b))
        // IETF protocol assignments, benchmarking, reserved
        || (a == 192 && b == 0 && c == 0)
        || (a == 198 && (18..20).contains(&b))
        || a >= 240
}

fn private_v6(ip: Ipv6Addr) -> bool {
    if let Some(v4) = ip.to_ipv4_mapped() {
        return private_v4(v4);
    }
    let first = ip.segments()[0];
    ip.is_loopback()
        || ip.is_unspecified()
        || ip.is_multicast()
        // unique local fc00::/7, link-local fe80::/10, documentation 2001:db8::/32
        || (first & 0xfe00) == 0xfc00
        || (first & 0xffc0) == 0xfe80
        || (first == 0x2001 && ip.segments()[1] == 0x0db8)
        // IPv4-compatible ::/96
        || ip.segments()[..6].iter().all(|s| *s == 0)
}

/// A public `http(s)` address, normalised, or the sentence saying why not.
pub fn check(raw: &str) -> Result<Url, &'static str> {
    let text = raw.trim();
    if text.is_empty() || text.chars().any(char::is_whitespace) {
        return Err(NOT_AN_ADDRESS);
    }
    if text.chars().count() > MAX_CHARS {
        return Err("That link is too long (over 2,048 characters).");
    }
    let url = Url::parse(text).map_err(|_| NOT_AN_ADDRESS)?;
    if url.scheme() != "http" && url.scheme() != "https" {
        return Err("Only web links (http or https) can be sources.");
    }
    if !url.username().is_empty() || url.password().is_some() {
        return Err("A link with a user name or password in it can't be a source.");
    }
    match url.host() {
        None => return Err(NOT_AN_ADDRESS),
        Some(Host::Ipv4(ip)) if private_v4(ip) => return Err(NOT_PUBLIC),
        Some(Host::Ipv6(ip)) if private_v6(ip) => return Err(NOT_PUBLIC),
        Some(Host::Domain(name)) => {
            let name = name.trim_end_matches('.').to_ascii_lowercase();
            let local = LOCAL_NAMES.iter().any(|l| name == *l || name.ends_with(&format!(".{l}")));
            // One label ("router", "nas") is a name on the local network, never a public site.
            if local || !name.contains('.') {
                return Err(NOT_PUBLIC);
            }
        }
        Some(_) => {}
    }
    Ok(url)
}

/// "youtube.com" for `https://www.youtube.com/watch?v=…`.
pub fn host(url: &Url) -> String {
    let h = url.host_str().unwrap_or_default();
    h.strip_prefix("www.").unwrap_or(h).to_owned()
}

/// Files always; links only once allowed and still a public web address (rows from before this check included).
pub fn agents_may_open(s: &Source) -> bool {
    s.kind != SourceKind::Link || (s.accepted && check(&s.path).is_ok())
}

#[cfg(test)]
mod tests;
