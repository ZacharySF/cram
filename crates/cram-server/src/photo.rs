//! Profile photos: PNG, JPEG or WebP, recognised by their bytes, and kept without metadata. A phone photo can carry
//! where and when it was taken (EXIF GPS), the camera and editing history (XMP), comments and thumbnails; none of that
//! belongs on a profile, here or online. Only what draws the picture is kept. The share service runs the same rules
//! (share/src/photo.ts) on what it is sent.

/// A clean picture: its bytes and file extension (one of [`KINDS`]).
pub struct Photo {
    pub bytes: Vec<u8>,
    pub ext: &'static str,
}

/// The photo kinds kept: file extension and content type.
pub const KINDS: [(&str, &str); 3] = [("png", "image/png"), ("jpg", "image/jpeg"), ("webp", "image/webp")];

/// PNG chunks that draw the picture (colour, transparency, animation); text, EXIF, times and the rest go.
const PNG_KEEP: [&[u8; 4]; 14] = [
    b"IHDR", b"PLTE", b"IDAT", b"IEND", b"tRNS", b"gAMA", b"cHRM", b"sRGB", b"iCCP", b"sBIT", b"bKGD", b"acTL",
    b"fcTL", b"fdAT",
];

fn be32(b: &[u8], at: usize) -> Option<usize> {
    Some(u32::from_be_bytes(b.get(at..at + 4)?.try_into().ok()?) as usize)
}

fn le32(b: &[u8], at: usize) -> Option<usize> {
    Some(u32::from_le_bytes(b.get(at..at + 4)?.try_into().ok()?) as usize)
}

fn png_chunks(b: &[u8]) -> Option<Vec<u8>> {
    let mut out = b.get(..8)?.to_vec();
    let mut at = 8;
    loop {
        let len = be32(b, at)?;
        let kind = b.get(at + 4..at + 8)?;
        let end = at.checked_add(12)?.checked_add(len)?;
        let chunk = b.get(at..end)?;
        if PNG_KEEP.iter().any(|k| k.as_slice() == kind) {
            out.extend_from_slice(chunk);
        }
        if kind == b"IEND" {
            return Some(out);
        }
        at = end;
    }
}

/// APP0 only as JFIF, APP14 only as Adobe (colour transform); every other APPn (EXIF, XMP, ICC, IPTC) and comments go.
fn keep_jpeg_segment(marker: u8, data: &[u8]) -> bool {
    match marker {
        0xe0 => data.starts_with(b"JFIF\0"),
        0xee => data.starts_with(b"Adobe"),
        0xe1..=0xef | 0xfe => false,
        _ => true,
    }
}

fn jpeg(b: &[u8]) -> Option<Vec<u8>> {
    let mut out = b.get(..2)?.to_vec();
    let mut at = 2;
    loop {
        if *b.get(at)? != 0xff {
            return None;
        }
        while *b.get(at + 1)? == 0xff {
            at += 1;
        }
        let marker = *b.get(at + 1)?;
        match marker {
            0xd9 => return None,
            0xd0..=0xd7 | 0x01 => {
                out.extend_from_slice(&b[at..at + 2]);
                at += 2;
                continue;
            }
            _ => {}
        }
        let len = usize::from(u16::from_be_bytes([*b.get(at + 2)?, *b.get(at + 3)?]));
        let end = at + 2 + len;
        if len < 2 || end > b.len() {
            return None;
        }
        if marker == 0xda {
            // The scans run to the end of the image; nothing after its last end marker is kept.
            let last = (end..b.len().saturating_sub(1)).rev().find(|&i| b[i] == 0xff && b[i + 1] == 0xd9)?;
            out.extend_from_slice(&b[at..last + 2]);
            return Some(out);
        }
        if keep_jpeg_segment(marker, &b[at + 4..end]) {
            out.extend_from_slice(&b[at..end]);
        }
        at = end;
    }
}

fn webp(b: &[u8]) -> Option<Vec<u8>> {
    let size = le32(b, 4)?;
    let riff_end = size.checked_add(8)?;
    if size < 4 || riff_end > b.len() {
        return None;
    }
    let mut body = Vec::with_capacity(size);
    let mut at = 12;
    while at < riff_end {
        let fourcc = b.get(at..at + 4)?;
        let len = le32(b, at + 4)?;
        let data_end = at.checked_add(8)?.checked_add(len)?;
        if data_end > b.len() {
            return None;
        }
        let end = (data_end + (len & 1)).min(b.len());
        if fourcc != b"EXIF" && fourcc != b"XMP " {
            let start = body.len();
            body.extend_from_slice(&b[at..end]);
            // VP8X flags: no EXIF (0x08) or XMP (0x04) any more.
            if fourcc == b"VP8X" && len >= 1 {
                body[start + 8] &= !0x0c;
            }
        }
        at = end;
    }
    let mut out = Vec::with_capacity(body.len() + 12);
    out.extend_from_slice(b"RIFF");
    out.extend_from_slice(&u32::try_from(body.len() + 4).ok()?.to_le_bytes());
    out.extend_from_slice(b"WEBP");
    out.extend_from_slice(&body);
    Some(out)
}

/// The picture without its metadata; `None` when it isn't a PNG, JPEG or WebP that parses, whatever it claims.
pub fn strip(b: &[u8]) -> Option<Photo> {
    let [(png, _), (jpg, _), (webp_ext, _)] = KINDS;
    if b.starts_with(b"\x89PNG\r\n\x1a\n") {
        Some(Photo { bytes: png_chunks(b)?, ext: png })
    } else if b.starts_with(b"\xff\xd8\xff") {
        Some(Photo { bytes: jpeg(b)?, ext: jpg })
    } else if b.starts_with(b"RIFF") && b.get(8..12) == Some(b"WEBP") {
        Some(Photo { bytes: webp(b)?, ext: webp_ext })
    } else {
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn has(haystack: &[u8], needle: &[u8]) -> bool {
        haystack.windows(needle.len()).any(|w| w == needle)
    }

    fn segment(marker: u8, data: &[u8]) -> Vec<u8> {
        let len = u16::try_from(data.len() + 2).expect("small");
        [&[0xff, marker][..], &len.to_be_bytes(), data].concat()
    }

    #[test]
    fn jpeg_loses_exif_xmp_comments_and_trailing_bytes() {
        let photo = [
            vec![0xff, 0xd8],
            segment(0xe0, b"JFIF\0\x01\x01\0\0\x01\0\x01\0\0"),
            segment(0xe1, b"Exif\0\0GPS 30.6187N 96.3365W"),
            segment(0xe1, b"http://ns.adobe.com/xap/1.0/\0<x:xmpmeta/>"),
            segment(0xe2, b"ICC_PROFILE\0"),
            segment(0xfe, b"taken at home"),
            segment(0xdb, b"\0quant"),
            segment(0xda, b"\0scan"),
            vec![0x12, 0x34, 0xff, 0x00, 0x56, 0xff, 0xd9],
            b"trailing secrets".to_vec(),
        ]
        .concat();
        let clean = strip(&photo).expect("a jpeg");
        assert_eq!(clean.ext, "jpg");
        for gone in [&b"GPS"[..], b"xmpmeta", b"ICC_PROFILE", b"taken at home", b"trailing secrets"] {
            assert!(!has(&clean.bytes, gone), "{}", String::from_utf8_lossy(gone));
        }
        assert!(has(&clean.bytes, b"JFIF") && has(&clean.bytes, b"quant"));
        assert!(clean.bytes.ends_with(&[0x12, 0x34, 0xff, 0x00, 0x56, 0xff, 0xd9]));
    }

    #[test]
    fn png_keeps_pixels_and_drops_text() {
        let chunk = |kind: &[u8], data: &[u8]| {
            [&u32::try_from(data.len()).expect("small").to_be_bytes()[..], kind, data, &[0, 0, 0, 0]].concat()
        };
        let photo = [
            b"\x89PNG\r\n\x1a\n".to_vec(),
            chunk(b"IHDR", b"header"),
            chunk(b"tEXt", b"Location\0home"),
            chunk(b"eXIf", b"exif"),
            chunk(b"IDAT", b"pixels"),
            chunk(b"IEND", b""),
            b"appended".to_vec(),
        ]
        .concat();
        let clean = strip(&photo).expect("a png");
        assert!(has(&clean.bytes, b"pixels") && has(&clean.bytes, b"IEND"));
        assert!(!has(&clean.bytes, b"home") && !has(&clean.bytes, b"eXIf") && !has(&clean.bytes, b"appended"));
    }

    #[test]
    fn webp_drops_exif_and_xmp_and_clears_their_flags() {
        let chunk = |fourcc: &[u8], data: &[u8]| {
            let pad: &[u8] = if data.len() % 2 == 1 { &[0] } else { &[] };
            [fourcc, &u32::try_from(data.len()).expect("small").to_le_bytes(), data, pad].concat()
        };
        let body = [
            b"WEBP".to_vec(),
            chunk(b"VP8X", &[0x0c, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
            chunk(b"VP8L", &[1, 2, 3]),
            chunk(b"EXIF", b"GPS"),
            chunk(b"XMP ", b"xmp!"),
        ]
        .concat();
        let photo = [b"RIFF".to_vec(), u32::try_from(body.len()).expect("small").to_le_bytes().to_vec(), body].concat();
        let clean = strip(&photo).expect("a webp");
        assert!(!has(&clean.bytes, b"GPS") && !has(&clean.bytes, b"xmp!"));
        assert_eq!(clean.bytes[20] & 0x0c, 0);
        assert_eq!(le32(&clean.bytes, 4), Some(clean.bytes.len() - 8));
    }

    #[test]
    fn other_bytes_and_broken_pictures_are_refused() {
        assert!(strip(b"GIF89a....").is_none());
        assert!(strip(b"\xff\xd8\xff\xe0\x00").is_none());
        assert!(strip(b"\x89PNG\r\n\x1a\n\0\0\0\x05IHDR").is_none());
    }
}
