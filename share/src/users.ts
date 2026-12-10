// People: `accounts/users/<id>.json`, found by Google `sub` (`accounts/google/<sub>.json`) and, only for people who
// turned on "Let people find me by email", by email (`accounts/emails/<sha256 of the lowercased email>.json`).
// An uploaded profile photo is `accounts/photos/<id>`, stored without its metadata (src/photo.ts).

import { getDoc, putDoc, updateDoc } from './docs';
import { HttpError } from './http';
import { hashToken, newId } from './ids';
import { MAX_PHOTO_BYTES, stripPhoto } from './photo';

export interface User {
	id: string;
	/** Google's stable account id. */
	sub: string;
	name: string;
	email: string;
	/** What faces show: the uploaded photo's URL when there is one, else Google's. */
	picture: string;
	/** Google's photo, kept for when an uploaded one is removed. */
	googlePicture?: string;
	/** An uploaded photo (`accounts/photos/<id>`) is the picture. */
	photo?: boolean;
	school: string;
	major: string;
	/** "Let people find me by email": off unless they turn it on. */
	findable?: boolean;
	createdAt: number;
	updatedAt: number;
}

/** What Google's userinfo endpoint says about the person signing in. */
export interface GoogleProfile {
	sub: string;
	email: string;
	emailVerified: boolean;
	name: string;
	picture: string;
}

/** Someone as others see them: no email. */
export interface Person {
	id: string;
	name: string;
	picture: string;
	school: string;
}

export interface Me {
	id: string;
	name: string;
	email: string;
	picture: string;
	school: string;
	major: string;
	friends: number;
	findable: boolean;
}

export const userKey = (id: string) => `accounts/users/${id}.json`;
export const googleKey = (sub: string) => `accounts/google/${sub}.json`;
export const photoKey = (id: string) => `accounts/photos/${id}`;
export const emailKey = async (email: string) => `accounts/emails/${await hashToken(email.trim().toLowerCase())}.json`;

export const toPerson = (u: User): Person => ({ id: u.id, name: u.name, picture: u.picture, school: u.school });
export const toMe = (u: User, friends: number): Me => ({
	id: u.id,
	name: u.name,
	email: u.email,
	picture: u.picture,
	school: u.school,
	major: u.major,
	friends,
	findable: u.findable === true,
});

export async function getUser(bucket: R2Bucket, id: string): Promise<User | null> {
	return (await getDoc<User>(bucket, userKey(id)))?.value ?? null;
}

/** The person with this email, only when they let people find them by it. */
export async function findableByEmail(bucket: R2Bucket, email: string): Promise<User | null> {
	const link = await getDoc<{ id: string }>(bucket, await emailKey(email));
	const user = link ? await getUser(bucket, link.value.id) : null;
	// The index can trail an email change by a moment; only the person who has the address now counts.
	return user && user.findable === true && user.email.toLowerCase() === email.trim().toLowerCase() ? user : null;
}

/** Points the email index at `user` while they are findable, and away from them when not. */
async function indexEmail(bucket: R2Bucket, user: User, before: User | null): Promise<void> {
	const key = await emailKey(user.email);
	if (user.findable) {
		await bucket.put(key, JSON.stringify({ id: user.id }), { httpMetadata: { contentType: 'application/json' } });
	} else if ((await getDoc<{ id: string }>(bucket, key))?.value.id === user.id) {
		await bucket.delete(key);
	}
	if (before && before.email.toLowerCase() !== user.email.toLowerCase()) {
		const old = await emailKey(before.email);
		if ((await getDoc<{ id: string }>(bucket, old))?.value.id === user.id) await bucket.delete(old);
	}
}

/**
 * The account for a Google sign-in: created the first time, then email and Google's photo follow Google (the name is
 * theirs to edit, and an uploaded photo stays the picture).
 */
export async function upsertGoogleUser(bucket: R2Bucket, g: GoogleProfile): Promise<User> {
	let id = (await getDoc<{ id: string }>(bucket, googleKey(g.sub)))?.value.id;
	if (!id) {
		const fresh = newId();
		// Two first sign-ins racing: one link wins, both end up on it.
		id = (await putDoc(bucket, googleKey(g.sub), { id: fresh }, null)) ? fresh : (await getDoc<{ id: string }>(bucket, googleKey(g.sub)))!.value.id;
	}
	const before = await getUser(bucket, id);
	const user = (await updateDoc<User | null>(bucket, userKey(id), () => null, (u) => {
		const now = Date.now();
		if (!u) {
			return {
				id: id!,
				sub: g.sub,
				name: g.name || g.email.split('@')[0],
				email: g.email,
				picture: g.picture,
				googlePicture: g.picture,
				school: '',
				major: '',
				findable: false,
				createdAt: now,
				updatedAt: now,
			};
		}
		if (u.email === g.email && u.googlePicture === g.picture) return undefined;
		return { ...u, email: g.email, googlePicture: g.picture, picture: u.photo ? u.picture : g.picture, updatedAt: now };
	}))!;
	await indexEmail(bucket, user, before);
	return user;
}

const LIMITS = { name: 80, school: 120, major: 120 } as const;

/** `PATCH /v1/me`: name (not empty), school and major, each trimmed, and `findable` (true or false). */
export async function editUser(bucket: R2Bucket, id: string, body: Record<string, unknown>): Promise<User> {
	const changes: Partial<Pick<User, keyof typeof LIMITS>> & { findable?: boolean } = {};
	for (const field of Object.keys(LIMITS) as (keyof typeof LIMITS)[]) {
		const value = body[field];
		if (value === undefined) continue;
		if (typeof value !== 'string') throw new HttpError(400, `${field} must be text.`);
		const trimmed = value.trim();
		if (trimmed.length > LIMITS[field]) throw new HttpError(400, `Keep ${field} under ${LIMITS[field]} characters.`);
		if (field === 'name' && !trimmed) throw new HttpError(400, 'Your name can\'t be empty.');
		changes[field] = trimmed;
	}
	if (body.findable !== undefined) {
		if (typeof body.findable !== 'boolean') throw new HttpError(400, 'findable must be true or false.');
		changes.findable = body.findable;
	}
	const before = await getUser(bucket, id);
	const user = (await updateDoc<User | null>(bucket, userKey(id), () => null, (u) => {
		if (!u) throw new HttpError(401, 'This account no longer exists. Sign in again.');
		return { ...u, ...changes, updatedAt: Date.now() };
	}))!;
	if (changes.findable !== undefined) await indexEmail(bucket, user, before);
	return user;
}

/** `PUT /v1/me/photo`: the picture, stripped of its metadata, becomes the profile's face. */
export async function putPhoto(request: Request, bucket: R2Bucket, me: User, origin: string): Promise<User> {
	const declared = Number(request.headers.get('Content-Length') ?? NaN);
	const tooBig = new HttpError(413, 'That picture is over 2 MB. Choose a smaller one.');
	if (declared > MAX_PHOTO_BYTES) throw tooBig;
	const raw = new Uint8Array(await request.arrayBuffer());
	if (raw.length > MAX_PHOTO_BYTES) throw tooBig;
	const { bytes, type } = stripPhoto(raw);
	await bucket.put(photoKey(me.id), bytes, { httpMetadata: { contentType: type } });
	const picture = `${origin}/v1/users/${me.id}/photo?v=${Date.now()}`;
	return (await updateDoc<User | null>(bucket, userKey(me.id), () => null, (u) => {
		if (!u) throw new HttpError(401, 'This account no longer exists. Sign in again.');
		return { ...u, photo: true, picture, googlePicture: u.googlePicture ?? (u.photo ? '' : u.picture), updatedAt: Date.now() };
	}))!;
}

/** `DELETE /v1/me/photo`: back to Google's photo. */
export async function deletePhoto(bucket: R2Bucket, me: User): Promise<User> {
	await bucket.delete(photoKey(me.id));
	return (await updateDoc<User | null>(bucket, userKey(me.id), () => null, (u) => {
		if (!u) throw new HttpError(401, 'This account no longer exists. Sign in again.');
		if (!u.photo) return undefined;
		return { ...u, photo: false, picture: u.googlePicture ?? '', updatedAt: Date.now() };
	}))!;
}

/** `GET /v1/users/:id/photo`: public, like any profile picture; `?v=` names one upload for good. */
export async function photo(bucket: R2Bucket, id: string, url: URL): Promise<Response> {
	const obj = await bucket.get(photoKey(id));
	if (!obj) throw new HttpError(404, 'There is no photo here.');
	return new Response(obj.body, {
		headers: {
			'Content-Type': obj.httpMetadata?.contentType ?? 'application/octet-stream',
			'Cache-Control': url.searchParams.has('v') ? 'public, max-age=31536000, immutable' : 'no-cache',
			'Content-Security-Policy': "default-src 'none'",
			'X-Content-Type-Options': 'nosniff',
			'Access-Control-Allow-Origin': '*',
		},
	});
}
