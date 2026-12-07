// Share ids, edit tokens and their hashes.

/** Crockford base32, lowercase (no i, l, o, u). */
const ALPHABET = '0123456789abcdefghjkmnpqrstvwxyz';
const ID_LEN = 10;
const ID_RE = /^[0-9a-hjkmnp-tv-z]{10}$/;

/** 10 random Crockford base32 characters (50 bits): unguessable enough for unlisted links. */
export function newId(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(ID_LEN));
	let id = '';
	for (const b of bytes) id += ALPHABET[b & 31];
	return id;
}

/** Canonical form of an id typed or pasted by a person (case-insensitive, i/l → 1, o → 0), or null. */
export function normalizeId(raw: string): string | null {
	const id = raw.toLowerCase().replace(/[il]/g, '1').replace(/o/g, '0');
	return ID_RE.test(id) ? id : null;
}

/** 32 random bytes, base64url without padding. */
export function newToken(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(32));
	return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function sha256(text: string): Promise<Uint8Array> {
	return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
}

/** Hex SHA-256 of a token; the only form a token is stored in. */
export async function hashToken(token: string): Promise<string> {
	return [...(await sha256(token))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Whether `token` hashes to `storedHex`, compared in constant time. */
export async function tokenMatches(token: string, storedHex: string): Promise<boolean> {
	if (!/^[0-9a-f]{64}$/.test(storedHex)) return false;
	const stored = new Uint8Array(32);
	for (let i = 0; i < 32; i++) stored[i] = parseInt(storedHex.slice(i * 2, i * 2 + 2), 16);
	return crypto.subtle.timingSafeEqual(await sha256(token), stored);
}
