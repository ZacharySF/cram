// People: `accounts/users/<id>.json`, found by Google `sub` (`accounts/google/<sub>.json`) and by email
// (`accounts/emails/<sha256 of the lowercased email>.json`).

import { getDoc, putDoc, updateDoc } from './docs';
import { HttpError } from './http';
import { hashToken, newId } from './ids';

export interface User {
	id: string;
	/** Google's stable account id. */
	sub: string;
	name: string;
	email: string;
	picture: string;
	school: string;
	major: string;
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
}

const userKey = (id: string) => `accounts/users/${id}.json`;
const googleKey = (sub: string) => `accounts/google/${sub}.json`;
const emailKey = async (email: string) => `accounts/emails/${await hashToken(email.trim().toLowerCase())}.json`;

export const toPerson = (u: User): Person => ({ id: u.id, name: u.name, picture: u.picture, school: u.school });
export const toMe = (u: User, friends: number): Me => ({
	id: u.id,
	name: u.name,
	email: u.email,
	picture: u.picture,
	school: u.school,
	major: u.major,
	friends,
});

export async function getUser(bucket: R2Bucket, id: string): Promise<User | null> {
	return (await getDoc<User>(bucket, userKey(id)))?.value ?? null;
}

export async function userByEmail(bucket: R2Bucket, email: string): Promise<User | null> {
	const link = await getDoc<{ id: string }>(bucket, await emailKey(email));
	const user = link ? await getUser(bucket, link.value.id) : null;
	// The index can trail an email change by a moment; only the person who has the address now counts.
	return user && user.email.toLowerCase() === email.trim().toLowerCase() ? user : null;
}

/** The account for a Google sign-in: created the first time, then email and photo follow Google (the name is theirs to edit). */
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
		if (!u) return { id, sub: g.sub, name: g.name || g.email.split('@')[0], email: g.email, picture: g.picture, school: '', major: '', createdAt: now, updatedAt: now };
		if (u.email === g.email && u.picture === g.picture) return undefined;
		return { ...u, email: g.email, picture: g.picture, updatedAt: now };
	}))!;
	await bucket.put(await emailKey(user.email), JSON.stringify({ id: user.id }), { httpMetadata: { contentType: 'application/json' } });
	if (before && before.email.toLowerCase() !== user.email.toLowerCase()) {
		const old = await emailKey(before.email);
		if ((await getDoc<{ id: string }>(bucket, old))?.value.id === user.id) await bucket.delete(old);
	}
	return user;
}

const LIMITS = { name: 80, school: 120, major: 120 } as const;

/** `PATCH /v1/me`: name (not empty), school and major, each trimmed. */
export async function editUser(bucket: R2Bucket, id: string, body: Record<string, unknown>): Promise<User> {
	const changes: Partial<Pick<User, keyof typeof LIMITS>> = {};
	for (const field of Object.keys(LIMITS) as (keyof typeof LIMITS)[]) {
		const value = body[field];
		if (value === undefined) continue;
		if (typeof value !== 'string') throw new HttpError(400, `${field} must be text.`);
		const trimmed = value.trim();
		if (trimmed.length > LIMITS[field]) throw new HttpError(400, `Keep ${field} under ${LIMITS[field]} characters.`);
		if (field === 'name' && !trimmed) throw new HttpError(400, 'Your name can\'t be empty.');
		changes[field] = trimmed;
	}
	const user = await updateDoc<User | null>(bucket, userKey(id), () => null, (u) => {
		if (!u) throw new HttpError(401, 'This account no longer exists. Sign in again.');
		return { ...u, ...changes, updatedAt: Date.now() };
	});
	return user!;
}
