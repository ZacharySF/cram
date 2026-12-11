//! Pictures in chat messages: screenshots, textbook pages, photos of handwritten work, pasted or dropped into a chat
//! and passed to its agent with the message. Each is recognised by its bytes (PNG, JPEG, WebP or GIF, whatever the
//! upload claims), kept without metadata (the profile photo rules, `crate::photo`), and saved in the course's folder
//! as `chat-images/<message id>-<n>.<ext>`. The browser already scales big ones down; the caps here hold whatever
//! arrives.

use std::path::Path;

use axum::http::StatusCode;
use base64::Engine;
use contract::ChatImage;
use serde_json::{Value, json};

use crate::error::{ApiErr, ApiResult};
use crate::photo;

/// Pictures in one message.
pub const MAX_IMAGES: usize = 6;
/// One picture's bytes.
pub const MAX_IMAGE_BYTES: usize = 10 * 1024 * 1024;
/// Every picture in one message together.
pub const MAX_MESSAGE_BYTES: usize = 24 * 1024 * 1024;

/// The kinds kept: file extension and content type.
const KINDS: [(&str, &str); 4] =
    [("png", "image/png"), ("jpg", "image/jpeg"), ("webp", "image/webp"), ("gif", "image/gif")];

/// A checked picture, ready to save.
#[derive(Debug)]
pub struct Picture {
    pub bytes: Vec<u8>,
    pub ext: &'static str,
}

impl Picture {
    pub fn mime(&self) -> &'static str {
        mime_of(self.ext).unwrap_or("application/octet-stream")
    }
}

fn mime_of(ext: &str) -> Option<&'static str> {
    KINDS.iter().find(|(e, _)| *e == ext).map(|(_, m)| *m)
}

pub fn too_big() -> ApiErr {
    ApiErr::new(
        StatusCode::PAYLOAD_TOO_LARGE,
        format!(
            "Those pictures are too big: up to {} MB each and {} MB in one message.",
            MAX_IMAGE_BYTES / (1024 * 1024),
            MAX_MESSAGE_BYTES / (1024 * 1024)
        ),
    )
}

/// One upload as a picture: a PNG, JPEG or WebP that parses (its metadata gone), or a GIF.
fn check(n: usize, bytes: &[u8]) -> ApiResult<Picture> {
    if bytes.len() > MAX_IMAGE_BYTES {
        return Err(too_big());
    }
    if bytes.starts_with(b"GIF87a") || bytes.starts_with(b"GIF89a") {
        return Ok(Picture { bytes: bytes.to_vec(), ext: "gif" });
    }
    photo::strip(bytes)
        .map(|p| Picture { bytes: p.bytes, ext: p.ext })
        .ok_or_else(|| ApiErr::bad(format!("Picture {n} isn't a PNG, JPEG, WebP or GIF CRAM can read.")))
}

/// A message's uploads as pictures, in order: at most [`MAX_IMAGES`], each and all within the byte caps.
pub fn check_all(files: &[Vec<u8>]) -> ApiResult<Vec<Picture>> {
    if files.len() > MAX_IMAGES {
        return Err(ApiErr::bad(format!("Up to {MAX_IMAGES} pictures in one message.")));
    }
    if files.iter().map(Vec::len).sum::<usize>() > MAX_MESSAGE_BYTES {
        return Err(too_big());
    }
    files.iter().enumerate().map(|(i, b)| check(i + 1, b)).collect()
}

/// A stored picture's file name: `<message id>-<n>.<ext>`, nothing that could leave the folder.
pub fn valid_name(name: &str) -> bool {
    let Some((stem, ext)) = name.rsplit_once('.') else { return false };
    let Some((id, n)) = stem.rsplit_once('-') else { return false };
    mime_of(ext).is_some()
        && !id.is_empty()
        && id.bytes().all(|b| b.is_ascii_alphanumeric())
        && !n.is_empty()
        && n.bytes().all(|b| b.is_ascii_digit())
}

/// The content type a stored picture is served with.
pub fn mime_for(name: &str) -> Option<&'static str> {
    if !valid_name(name) {
        return None;
    }
    name.rsplit_once('.').and_then(|(_, ext)| mime_of(ext))
}

/// Saves the message's pictures in `dir`; on a failure none of them stays.
pub async fn save(dir: &Path, message_id: &str, pictures: &[Picture]) -> ApiResult<Vec<ChatImage>> {
    tokio::fs::create_dir_all(dir).await?;
    let mut saved = Vec::with_capacity(pictures.len());
    for (n, p) in pictures.iter().enumerate() {
        let image = ChatImage { name: format!("{message_id}-{}.{}", n + 1, p.ext), mime: p.mime().to_owned() };
        if let Err(e) = tokio::fs::write(dir.join(&image.name), &p.bytes).await {
            remove(dir, &saved).await;
            return Err(e.into());
        }
        saved.push(image);
    }
    Ok(saved)
}

/// Deletes stored pictures (a missing one is fine).
pub async fn remove(dir: &Path, images: &[ChatImage]) {
    for image in images {
        if valid_name(&image.name) {
            let _ = tokio::fs::remove_file(dir.join(&image.name)).await;
        }
    }
}

/// A picture as omp's `ImageContent` (base64 data and its type), for the `images` of a `prompt`.
pub fn for_omp(bytes: &[u8], mime: &str) -> Value {
    json!({ "type": "image", "data": base64::engine::general_purpose::STANDARD.encode(bytes), "mimeType": mime })
}

/// Stored pictures as omp `ImageContent`s, in order; one gone from the folder is left out.
pub async fn load_for_omp(dir: &Path, images: &[ChatImage]) -> Vec<Value> {
    let mut out = Vec::with_capacity(images.len());
    for image in images {
        let Some(mime) = mime_for(&image.name) else { continue };
        match tokio::fs::read(dir.join(&image.name)).await {
            Ok(bytes) => out.push(for_omp(&bytes, mime)),
            Err(e) => tracing::warn!("chat picture {}: {e}", image.name),
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    const PNG: &[u8] = b"\x89PNG\r\n\x1a\n\0\0\0\x06IHDRheader\0\0\0\0\0\0\0\0IEND\0\0\0\0";

    #[test]
    fn pictures_are_known_by_their_bytes() {
        let ok = check_all(&[PNG.to_vec(), b"GIF89a\x01\0\x01\0".to_vec()]).expect("a png and a gif");
        assert_eq!(ok.iter().map(|p| p.ext).collect::<Vec<_>>(), ["png", "gif"]);
        assert_eq!(ok[0].mime(), "image/png");
        // a text file named .png, a broken JPEG, an SVG: refused whatever they claim
        for bad in [&b"hello, I am a png"[..], b"\xff\xd8\xff\xe0\x00", b"<svg xmlns='http://www.w3.org/2000/svg'/>"] {
            let e = check_all(&[PNG.to_vec(), bad.to_vec()]).expect_err("not a picture");
            assert_eq!(e.status, StatusCode::BAD_REQUEST);
            assert!(e.message.starts_with("Picture 2 "), "{}", e.message);
        }
    }

    #[test]
    fn size_and_count_are_capped() {
        let mut big = b"GIF89a".to_vec();
        big.resize(MAX_IMAGE_BYTES + 1, 0);
        assert_eq!(check_all(&[big]).expect_err("too big").status, StatusCode::PAYLOAD_TOO_LARGE);
        let mut most = b"GIF89a".to_vec();
        most.resize(MAX_IMAGE_BYTES, 0);
        assert!(check_all(std::slice::from_ref(&most)).is_ok(), "exactly the cap is fine");
        let three = vec![most; 3];
        assert_eq!(check_all(&three).expect_err("too much at once").status, StatusCode::PAYLOAD_TOO_LARGE);
        let seven = vec![PNG.to_vec(); MAX_IMAGES + 1];
        assert_eq!(check_all(&seven).expect_err("too many").status, StatusCode::BAD_REQUEST);
        assert_eq!(check_all(&seven[..MAX_IMAGES]).expect("six").len(), MAX_IMAGES);
    }

    #[test]
    fn only_stored_names_are_served() {
        assert_eq!(mime_for("01JF3Z8K4V-1.png"), Some("image/png"));
        assert_eq!(mime_for("01JF3Z8K4V-12.jpg"), Some("image/jpeg"));
        for bad in ["../cram.db", "a/b-1.png", "x-1.svg", "x-1", "-1.png", "x-.png", "x-1.png/..", "x y-1.png"] {
            assert_eq!(mime_for(bad), None, "{bad}");
        }
    }

    #[tokio::test]
    async fn saved_pictures_load_for_omp_and_go_with_remove() {
        let dir = std::env::temp_dir().join(format!("cram-chat-images-{}", crate::app::new_id()));
        let pictures = check_all(&[PNG.to_vec(), b"GIF87a".to_vec()]).expect("pictures");
        let saved = save(&dir, "M1", &pictures).await.expect("save");
        assert_eq!(saved.iter().map(|i| i.name.as_str()).collect::<Vec<_>>(), ["M1-1.png", "M1-2.gif"]);
        let sent = load_for_omp(&dir, &saved).await;
        assert_eq!(sent.len(), 2);
        assert_eq!(sent[1], json!({ "type": "image", "data": "R0lGODdh", "mimeType": "image/gif" }));
        remove(&dir, &saved).await;
        assert!(!dir.join("M1-1.png").exists() && !dir.join("M1-2.gif").exists());
        assert!(load_for_omp(&dir, &saved).await.is_empty(), "a missing picture is left out");
        let _ = std::fs::remove_dir_all(dir);
    }
}
