// Profile photos: PNG, JPEG or WebP, recognised by their bytes, and stored without metadata. A phone photo can carry
// where and when it was taken (EXIF GPS), the camera and editing history (XMP), comments and thumbnails; none of that
// belongs on a profile. Only what draws the picture is kept. The same rules run in the local CRAM
// (crates/cram-server/src/photo.rs) before a photo is kept there.

import { HttpError } from './http';

export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
export type PhotoType = 'image/png' | 'image/jpeg' | 'image/webp';

const notAPhoto = () => new HttpError(400, 'That file isn\'t a PNG, JPEG or WebP picture. Choose a photo in one of those formats.');

const be32 = (b: Uint8Array, at: number) => ((b[at] << 24) | (b[at + 1] << 16) | (b[at + 2] << 8) | b[at + 3]) >>> 0;
const le32 = (b: Uint8Array, at: number) => (b[at] | (b[at + 1] << 8) | (b[at + 2] << 16) | (b[at + 3] << 24)) >>> 0;
const ascii = (b: Uint8Array, at: number, n: number) => String.fromCharCode(...b.subarray(at, at + n));

function concat(parts: Uint8Array[]): Uint8Array {
	const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
	let at = 0;
	for (const p of parts) {
		out.set(p, at);
		at += p.length;
	}
	return out;
}

/** What kind of picture `b` is, by its first bytes, whatever the upload claims. */
export function photoType(b: Uint8Array): PhotoType | null {
	if (b.length >= 8 && b[0] === 0x89 && ascii(b, 1, 3) === 'PNG' && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return 'image/png';
	if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
	if (b.length >= 12 && ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') return 'image/webp';
	return null;
}

/** PNG chunks that draw the picture (colour, transparency, animation); text, EXIF, times and the rest go. */
const PNG_KEEP: Record<string, true> = {
	IHDR: true, PLTE: true, IDAT: true, IEND: true, tRNS: true, gAMA: true, cHRM: true,
	sRGB: true, iCCP: true, sBIT: true, bKGD: true, acTL: true, fcTL: true, fdAT: true,
};

function stripPng(b: Uint8Array): Uint8Array {
	const parts = [b.subarray(0, 8)];
	let at = 8;
	let ended = false;
	while (at < b.length && !ended) {
		if (at + 12 > b.length) throw notAPhoto();
		const len = be32(b, at);
		const type = ascii(b, at + 4, 4);
		const end = at + 12 + len;
		if (end > b.length) throw notAPhoto();
		if (PNG_KEEP[type]) parts.push(b.subarray(at, end));
		ended = type === 'IEND';
		at = end;
	}
	if (!ended) throw notAPhoto();
	return concat(parts);
}

/** APP0 only as JFIF, APP14 only as Adobe (colour transform); every other APPn (EXIF, XMP, ICC, IPTC) and comments go. */
function keepJpegSegment(marker: number, data: Uint8Array): boolean {
	if (marker === 0xe0) return ascii(data, 0, 5) === 'JFIF\0';
	if (marker === 0xee) return ascii(data, 0, 5) === 'Adobe';
	return !(marker >= 0xe1 && marker <= 0xef) && marker !== 0xfe;
}

function stripJpeg(b: Uint8Array): Uint8Array {
	const parts = [b.subarray(0, 2)];
	let at = 2;
	for (;;) {
		if (at + 2 > b.length || b[at] !== 0xff) throw notAPhoto();
		while (b[at + 1] === 0xff) at++;
		const marker = b[at + 1];
		if (marker === 0xd9) throw notAPhoto();
		if ((marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
			parts.push(b.subarray(at, at + 2));
			at += 2;
			continue;
		}
		if (at + 4 > b.length) throw notAPhoto();
		const len = (b[at + 2] << 8) | b[at + 3];
		const end = at + 2 + len;
		if (len < 2 || end > b.length) throw notAPhoto();
		if (marker === 0xda) {
			// The scans run to the end of the image; nothing after its last end marker is kept.
			let last = -1;
			for (let i = b.length - 2; i >= end; i--) {
				if (b[i] === 0xff && b[i + 1] === 0xd9) {
					last = i;
					break;
				}
			}
			if (last < 0) throw notAPhoto();
			parts.push(b.subarray(at, last + 2));
			return concat(parts);
		}
		if (keepJpegSegment(marker, b.subarray(at + 4, end))) parts.push(b.subarray(at, end));
		at = end;
	}
}

function stripWebp(b: Uint8Array): Uint8Array {
	const size = le32(b, 4);
	if (size + 8 > b.length || size < 4) throw notAPhoto();
	const kept: Uint8Array[] = [];
	let at = 12;
	while (at < size + 8) {
		if (at + 8 > b.length) throw notAPhoto();
		const fourcc = ascii(b, at, 4);
		const len = le32(b, at + 4);
		const end = at + 8 + len + (len & 1);
		if (at + 8 + len > b.length) throw notAPhoto();
		if (fourcc !== 'EXIF' && fourcc !== 'XMP ') {
			const chunk = b.slice(at, Math.min(end, b.length));
			// VP8X flags: no EXIF (0x08) or XMP (0x04) any more.
			if (fourcc === 'VP8X' && len >= 1) chunk[8] &= ~0x0c;
			kept.push(chunk);
		}
		at = end;
	}
	const body = concat(kept);
	const head = new Uint8Array(12);
	head.set(b.subarray(0, 4));
	new DataView(head.buffer).setUint32(4, body.length + 4, true);
	head.set(b.subarray(8, 12), 8);
	return concat([head, body]);
}

/** The picture without its metadata, and its type; anything that doesn't parse as a picture is refused. */
export function stripPhoto(bytes: Uint8Array): { bytes: Uint8Array; type: PhotoType } {
	const type = photoType(bytes);
	if (!type) throw notAPhoto();
	const clean = type === 'image/png' ? stripPng(bytes) : type === 'image/jpeg' ? stripJpeg(bytes) : stripWebp(bytes);
	return { bytes: clean, type };
}
