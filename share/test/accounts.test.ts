import { env } from 'cloudflare:test';
import { exports } from 'cloudflare:workers';
import { strToU8, zipSync } from 'fflate';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clientKey } from '../src/http';
import { stripPhoto } from '../src/photo';

const ORIGIN = 'https://cram.test';
const GOOGLE_TOKEN = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO = 'https://openidconnect.googleapis.com/v1/userinfo';
const DAY = 24 * 3600_000;

// Addresses apart from api.test.ts so the shared limiters never couple the files.
let nextIp = 1;
const freshIp = () => `198.51.${Math.floor(nextIp / 250)}.${(nextIp++ % 250) + 1}`;

type Call = (path: string, init?: RequestInit) => Promise<Response>;

function client(token?: string, ip = freshIp()): Call {
	return (path: string, init: RequestInit = {}) => {
		const headers = new Headers(init.headers);
		headers.set('CF-Connecting-IP', ip);
		if (token && !headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`);
		if (typeof init.body === 'string' && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
		return exports.default.fetch(new Request(`${ORIGIN}${path}`, { ...init, headers, redirect: 'manual' }));
	};
}

const send = (body: unknown, method = 'POST'): RequestInit => ({ method, body: JSON.stringify(body) });

// --- Google, stubbed: the worker's fetches to Google's token and userinfo endpoints land here. ---

type GoogleUser = { sub: string; email: string; name: string; picture: string; email_verified?: boolean };
const googleCodes = new Map<string, GoogleUser>();
let nextGoogle = 1;

beforeEach(() => {
	const real = globalThis.fetch;
	vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
		const request = new Request(input, init);
		if (request.url === GOOGLE_TOKEN) {
			const form = new URLSearchParams(await request.text());
			const code = form.get('code') ?? '';
			if (!googleCodes.has(code)) return Response.json({ error: 'invalid_grant' }, { status: 400 });
			return Response.json({ access_token: `access-${code}`, token_type: 'Bearer', expires_in: 3599, scope: 'openid email profile' });
		}
		if (request.url === GOOGLE_USERINFO) {
			const m = /^Bearer access-(.+)$/.exec(request.headers.get('Authorization') ?? '');
			const user = m ? googleCodes.get(m[1]) : undefined;
			if (!user) return Response.json({ error: 'invalid_token' }, { status: 401 });
			return Response.json({ email_verified: true, ...user });
		}
		return real(input, init);
	});
});

afterEach(() => {
	vi.restoreAllMocks();
});

function googleUser(name: string, overrides: Partial<GoogleUser> = {}): GoogleUser {
	const n = nextGoogle++;
	return {
		sub: `10${n}000${n}`,
		email: `${name.toLowerCase().replace(/\W+/g, '.')}.${n}@tamu.edu`,
		name,
		picture: `https://lh3.googleusercontent.com/a/${n}`,
		...overrides,
	};
}

const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const sha256 = async (text: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
const hex = (bytes: Uint8Array) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');

/** What the local CRAM does to start: a secret verifier, and its challenge sent to the service. */
async function startDevice(call: Call) {
	const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
	const res = await call('/v1/auth/device', send({ challenge: b64url(await sha256(verifier)) }));
	expect(res.status).toBe(201);
	const started = await res.json<{ device: string; code: string; verifyUrl: string; expiresAt: number; interval: number }>();
	return { ...started, verifier };
}

/** What the learner does on /link (any device): types the code; the service sends them to Google. */
async function typeCode(call: Call, code: string): Promise<Response> {
	return call('/link', { method: 'POST', body: new URLSearchParams({ code }), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
}

/** Google sends the browser back with a code for `user` (or the error given). */
async function googleSaysYes(call: Call, linkAnswer: Response, user: GoogleUser, error?: string): Promise<Response> {
	expect(linkAnswer.status).toBe(302);
	const state = new URL(linkAnswer.headers.get('Location')!).searchParams.get('state')!;
	if (error) return call(`/v1/auth/google/callback?error=${error}&state=${encodeURIComponent(state)}`);
	const code = `g${nextGoogle++}`;
	googleCodes.set(code, user);
	return call(`/v1/auth/google/callback?code=${code}&state=${encodeURIComponent(state)}&scope=openid`);
}

const poll = (call: Call, device: string, verifier: string) => call('/v1/auth/device/token', send({ device, verifier }));

type Me = { id: string; name: string; email: string; picture: string; school: string; major: string; friends: number; findable: boolean };
type Session = { token: string; user: Me; call: Call };

async function signIn(user: GoogleUser = googleUser('Zachary Stubbs'), ip = freshIp()): Promise<Session> {
	const cram = client(undefined, ip);
	const phone = client();
	const d = await startDevice(cram);
	expect((await googleSaysYes(phone, await typeCode(phone, d.code), user)).status).toBe(200);
	const res = await poll(cram, d.device, d.verifier);
	expect(res.status).toBe(200);
	const body = await res.json<{ status: string; token: string; user: Me }>();
	expect(body.status).toBe('done');
	return { token: body.token, user: body.user, call: client(body.token, ip) };
}

// --- Shares, for listings and the inbox. ---

function bundle(title = 'Calc III', subject = 'MATH 251', modules = ['Vectors', 'Partial derivatives', 'Multiple integrals'], probes = false, claimsProbes = false) {
	const manifest = {
		format: 'cram-course',
		version: 1,
		revision: 1,
		title,
		subject,
		author: 'Someone',
		note: '',
		createdAt: 1765000000000,
		counts: { units: 12, cards: 240, quizzes: 3, sources: 0, chats: 0 },
		includes: { quizzes: true, sources: false, chats: false, examDate: false, ...(claimsProbes ? { probes: true } : {}) },
		modules,
	};
	return zipSync({
		'manifest.json': strToU8(JSON.stringify(manifest)),
		'course.json': strToU8('{}'),
		...(probes ? { 'probes.json': strToU8(JSON.stringify([{ prompt: 'What is a vector?' }])) } : {}),
	});
}

async function publish(...args: Parameters<typeof bundle>): Promise<{ id: string; editToken: string }> {
	const res = await client()('/v1/shares', { method: 'POST', body: bundle(...args) });
	expect(res.status).toBe(201);
	return res.json();
}

type ProfileCourse = { shareId: string; code: string; title: string; units: number; visibility: string; updatedAt: number; similarTo?: string | null; overlap?: number | null };

async function list(s: Session, course: { code: string; title: string; units?: number; visibility: string; modules?: string[] }): Promise<ProfileCourse> {
	const share = await publish(course.title, course.code, course.modules);
	const res = await s.call(`/v1/me/courses/${share.id}`, {
		...send({ code: course.code, title: course.title, units: course.units ?? 10, visibility: course.visibility }, 'PUT'),
		headers: { 'X-Share-Token': share.editToken },
	});
	expect(res.status).toBe(200);
	return res.json();
}

type Person = { id: string; name: string; picture: string; school: string };
type Friends = {
	friends: Person[];
	incoming: { id: string; person: Person; at: number }[];
	outgoing: { id: string; label: string; at: number }[];
	blocked: Person[];
	invites: { id: string; at: number; expiresAt: number }[];
};

const friends = async (s: Session) => (await s.call('/v1/friends')).json<Friends>();
const findable = async (s: Session) => expect((await s.call('/v1/me', send({ findable: true }, 'PATCH'))).status).toBe(200);

async function befriend(a: Session, b: Session): Promise<void> {
	const res = await b.call('/v1/friends/invites', { method: 'POST' });
	expect(res.status).toBe(201);
	const { code } = await res.json<{ code: string }>();
	expect((await a.call('/v1/friends/invites/redeem', send({ code }))).status).toBe(200);
}

async function keys(prefix: string): Promise<string[]> {
	return (await env.SHARES.list({ prefix })).objects.map((o) => o.key);
}

async function allObjects(prefix: string): Promise<string> {
	const bodies = await Promise.all((await keys(prefix)).map(async (k) => `${k}\n${await (await env.SHARES.get(k))!.text()}`));
	return bodies.join('\n');
}

/** Rewrites a stored JSON document (to move a session or sign-in back in time). */
async function edit<T>(key: string, change: (v: T) => T): Promise<void> {
	const obj = await env.SHARES.get(key);
	await env.SHARES.put(key, JSON.stringify(change(await obj!.json<T>())));
}

const sessionKey = async (token: string) => `accounts/sessions/${hex(await sha256(token))}.json`;

describe('device sign-in', () => {
	it('a code typed on another device signs in only the CRAM holding the verifier', async () => {
		const cram = client();
		const phone = client();
		const d = await startDevice(cram);
		expect(d.code).toMatch(/^[B-DF-HJ-NP-TV-XZ]{4}-[B-DF-HJ-NP-TV-XZ]{4}$/);
		expect(d.verifyUrl).toBe(`${ORIGIN}/link`);
		expect(d.interval).toBe(3);
		expect(d.expiresAt - Date.now()).toBeGreaterThan(9 * 60_000);

		expect(await (await poll(cram, d.device, d.verifier)).json()).toEqual({ status: 'waiting' });

		// typed with spaces and in lower case on the phone
		const typed = await typeCode(phone, ` ${d.code.toLowerCase().replace('-', ' ')} `);
		const google = new URL(typed.headers.get('Location')!);
		expect(google.origin + google.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
		expect(google.searchParams.get('redirect_uri')).toBe(`${ORIGIN}/v1/auth/google/callback`);
		expect(google.searchParams.get('client_id')).toBe('test-client-id');
		expect(google.searchParams.get('scope')).toBe('openid email profile');

		const user = googleUser('Priya Raman');
		const page = await googleSaysYes(phone, typed, user);
		expect(page.status).toBe(200);
		expect(await page.text()).toContain('You&#39;re signed in');

		// a verifier that isn't the one behind the challenge gets nothing, and ends that sign-in
		const other = await startDevice(cram);
		await googleSaysYes(phone, await typeCode(phone, other.code), googleUser('Mallory'));
		expect((await poll(cram, other.device, b64url(crypto.getRandomValues(new Uint8Array(32))))).status).toBe(403);
		expect((await poll(cram, other.device, other.verifier)).status).toBe(410);

		const done = await poll(cram, d.device, d.verifier);
		expect(done.status).toBe(200);
		const body = await done.json<{ status: string; token: string; user: Me }>();
		expect(body).toMatchObject({ status: 'done', user: { name: 'Priya Raman', email: user.email, friends: 0, findable: false } });
		expect((await client(body.token)('/v1/me')).status).toBe(200);

		// once only: the sign-in and its code are used up
		expect((await poll(cram, d.device, d.verifier)).status).toBe(410);
		expect((await typeCode(phone, d.code)).status).toBe(400);
		// nothing but hashes is stored
		const stored = await allObjects('accounts/');
		expect(stored).not.toContain(body.token);
		expect(stored).not.toContain(d.verifier);
		expect(stored).not.toContain(d.device);
	});

	it('the code is never read from the link, and unknown codes are turned down on the page', async () => {
		const d = await startDevice(client());
		const page = await client()(`/link?code=${d.code}`);
		expect(page.status).toBe(200);
		const html = await page.text();
		expect(html).not.toContain(d.code);
		expect(page.headers.get('Content-Security-Policy')).toContain("form-action 'self'");
		const wrong = await typeCode(client(), 'BBBB-BBBB');
		expect(wrong.status).toBe(400);
		expect(await wrong.text()).toContain('isn&#39;t waiting for a sign-in');
		expect((await typeCode(client(), 'not a code')).status).toBe(400);
	});

	it('a Google round trip works once', async () => {
		const phone = client();
		const d = await startDevice(client());
		const typed = await typeCode(phone, d.code);
		expect((await googleSaysYes(phone, typed, googleUser('A'))).status).toBe(200);
		const state = new URL(typed.headers.get('Location')!).searchParams.get('state')!;
		const again = await phone(`/v1/auth/google/callback?code=x&state=${encodeURIComponent(state)}`);
		expect(again.status).toBe(400);
		expect(await again.text()).toContain('expired or was already used');
	});

	it('cancelling at Google, or an unverified email, ends the wait with a reason', async () => {
		const cram = client();
		const phone = client();
		const d = await startDevice(cram);
		expect((await googleSaysYes(phone, await typeCode(phone, d.code), googleUser('A'), 'access_denied')).status).toBe(400);
		const cancelled = await poll(cram, d.device, d.verifier);
		expect(cancelled.status).toBe(403);
		expect((await cancelled.json<{ message: string }>()).message).toBe('Sign-in was cancelled.');

		const e = await startDevice(cram);
		await googleSaysYes(phone, await typeCode(phone, e.code), googleUser('B', { email_verified: false }));
		const unverified = await poll(cram, e.device, e.verifier);
		expect(unverified.status).toBe(403);
		expect((await unverified.json<{ message: string }>()).message).toMatch(/isn't verified/);
	});

	it('a sign-in nobody finished expires after 10 minutes', async () => {
		const cram = client();
		const d = await startDevice(cram);
		for (const key of await keys('accounts/devices/')) await edit<{ expiresAt: number }>(key, (v) => ({ ...v, expiresAt: Date.now() - 1 }));
		expect((await poll(cram, d.device, d.verifier)).status).toBe(410);
		expect((await typeCode(client(), d.code)).status).toBe(400);
	});

	it('refuses a missing or malformed challenge', async () => {
		const cram = client();
		expect((await cram('/v1/auth/device', send({}))).status).toBe(400);
		expect((await cram('/v1/auth/device', send({ challenge: 'short' }))).status).toBe(400);
		expect((await poll(cram, 'x', 'y')).status).toBe(400);
	});

	it('the same Google account is the same person; email and photo follow Google', async () => {
		const g = googleUser('Zachary Stubbs');
		const first = await signIn(g);
		const second = await signIn({ ...g, email: 'zstubbs@gmail.com', picture: 'https://lh3.googleusercontent.com/a/new' });
		expect(second.user.id).toBe(first.user.id);
		expect(second.user).toMatchObject({ email: 'zstubbs@gmail.com', picture: 'https://lh3.googleusercontent.com/a/new' });
	});
});

describe('sessions', () => {
	it('sign-out revokes the session', async () => {
		const s = await signIn();
		expect((await s.call('/v1/auth/signout', { method: 'POST' })).status).toBe(204);
		expect((await s.call('/v1/me')).status).toBe(401);
	});

	it('end after 30 days unused, and after 180 days whatever happens', async () => {
		const idle = await signIn();
		await edit<{ seenAt: number }>(await sessionKey(idle.token), (v) => ({ ...v, seenAt: Date.now() - 31 * DAY }));
		expect((await idle.call('/v1/me')).status).toBe(401);
		expect(await env.SHARES.head(await sessionKey(idle.token))).toBeNull();

		const old = await signIn();
		await edit<{ createdAt: number; seenAt: number }>(await sessionKey(old.token), (v) => ({ ...v, createdAt: Date.now() - 181 * DAY, seenAt: Date.now() }));
		expect((await old.call('/v1/me')).status).toBe(401);
	});

	it('slide: a day\'s use moves the 30 days along', async () => {
		const s = await signIn();
		const key = await sessionKey(s.token);
		await edit<{ seenAt: number }>(key, (v) => ({ ...v, seenAt: Date.now() - 29 * DAY }));
		expect((await s.call('/v1/me')).status).toBe(200);
		const after = await (await env.SHARES.get(key))!.json<{ seenAt: number }>();
		expect(Date.now() - after.seenAt).toBeLessThan(60_000);
	});

	it('an eleventh computer ends the oldest session', async () => {
		const g = googleUser('Many Laptops');
		const sessions: Session[] = [];
		for (let i = 0; i < 11; i++) sessions.push(await signIn(g));
		expect((await sessions[0].call('/v1/me')).status).toBe(401);
		expect((await sessions[10].call('/v1/me')).status).toBe(200);
		expect((await sessions[1].call('/v1/me')).status).toBe(200);
	});

	it('needs a session', async () => {
		const call = client();
		expect((await call('/v1/me')).status).toBe(401);
		expect((await client('nope')('/v1/me')).status).toBe(401);
		expect((await call('/v1/friends')).status).toBe(401);
	});
});

describe('me', () => {
	it('edits name, school and major; findable by email is off until turned on', async () => {
		const s = await signIn();
		expect(s.user.findable).toBe(false);
		const res = await s.call('/v1/me', send({ name: '  Zach Stubbs ', school: 'Texas A&M Galveston', major: 'Ocean Engineering' }, 'PATCH'));
		expect(res.status).toBe(200);
		expect(await res.json()).toMatchObject({ name: 'Zach Stubbs', school: 'Texas A&M Galveston', major: 'Ocean Engineering' });
		expect(await (await s.call('/v1/me', send({ findable: true }, 'PATCH'))).json()).toMatchObject({ findable: true });

		expect((await s.call('/v1/me', send({ name: '   ' }, 'PATCH'))).status).toBe(400);
		expect((await s.call('/v1/me', send({ school: 7 }, 'PATCH'))).status).toBe(400);
		expect((await s.call('/v1/me', send({ findable: 'yes' }, 'PATCH'))).status).toBe(400);
		expect((await s.call('/v1/me', send({ major: 'x'.repeat(200) }, 'PATCH'))).status).toBe(400);
		expect((await s.call('/v1/me', { method: 'PATCH', body: '{nope' })).status).toBe(400);
	});
});

/** A tiny JPEG with EXIF (GPS), XMP and a comment around its image data. */
function jpegWithMetadata(): Uint8Array {
	const seg = (marker: number, text: string) => {
		const data = strToU8(text);
		return [0xff, marker, (data.length + 2) >> 8, (data.length + 2) & 0xff, ...data];
	};
	return new Uint8Array([
		0xff, 0xd8,
		...seg(0xe0, 'JFIF\0\x01\x01\0\0\x01\0\x01\0\0'),
		...seg(0xe1, 'Exif\0\0GPS 30.6187N 96.3365W'),
		...seg(0xe1, 'http://ns.adobe.com/xap/1.0/\0<x:xmpmeta>camera</x:xmpmeta>'),
		...seg(0xfe, 'taken at home'),
		...seg(0xdb, '\0quant'),
		...seg(0xda, '\0scan'),
		0x12, 0x34, 0x56,
		0xff, 0xd9,
		...strToU8('trailing secrets'),
	]);
}

describe('profile photo', () => {
	it('is stored without metadata, shown to anyone, and removable back to Google\'s', async () => {
		const g = googleUser('Photo Person');
		const s = await signIn(g);
		const put = await s.call('/v1/me/photo', { method: 'PUT', body: jpegWithMetadata(), headers: { 'Content-Type': 'image/jpeg' } });
		expect(put.status).toBe(200);
		const me = await put.json<Me>();
		expect(me.picture).toMatch(new RegExp(`^${ORIGIN}/v1/users/${s.user.id}/photo\\?v=\\d+$`));

		const got = await client()(new URL(me.picture).pathname + new URL(me.picture).search);
		expect(got.status).toBe(200);
		expect(got.headers.get('Content-Type')).toBe('image/jpeg');
		const text = new TextDecoder('latin1').decode(new Uint8Array(await got.arrayBuffer()));
		for (const secret of ['GPS', 'xmpmeta', 'taken at home', 'trailing secrets']) expect(text).not.toContain(secret);
		expect(text).toContain('JFIF');
		expect(text).toContain('quant');

		// signing in again keeps the uploaded photo
		expect((await signIn(g)).user.picture).toBe(me.picture);

		expect((await s.call('/v1/me/photo', { method: 'PUT', body: strToU8('not a picture') })).status).toBe(400);
		const removed = await s.call('/v1/me/photo', { method: 'DELETE' });
		expect((await removed.json<Me>()).picture).toBe(g.picture);
		expect((await client()(`/v1/users/${s.user.id}/photo`)).status).toBe(404);
	});

	it('strips PNG text and WebP EXIF/XMP too', () => {
		const chunk = (type: string, data: string) => {
			const d = strToU8(data);
			return [0, 0, d.length >> 8, d.length & 0xff, ...strToU8(type), ...d, 0, 0, 0, 0];
		};
		const png = new Uint8Array([0x89, ...strToU8('PNG\r\n\x1a\n'), ...chunk('IHDR', 'header'), ...chunk('tEXt', 'GPS here'), ...chunk('eXIf', 'exif'), ...chunk('IDAT', 'pixels'), ...chunk('IEND', '')]);
		const cleanPng = new TextDecoder('latin1').decode(stripPhoto(png).bytes);
		expect(cleanPng).toContain('pixels');
		expect(cleanPng).not.toContain('GPS here');
		expect(cleanPng).not.toContain('eXIf');

		const riff = (fourcc: string, data: number[]) => [...strToU8(fourcc), data.length, 0, 0, 0, ...data, ...(data.length & 1 ? [0] : [])];
		const body = [...strToU8('WEBP'), ...riff('VP8X', [0x0c, 0, 0, 0, 0, 0, 0, 0, 0, 0]), ...riff('VP8L', [1, 2, 3]), ...riff('EXIF', [...strToU8('GPS')]), ...riff('XMP ', [...strToU8('xmp!')])];
		const webp = new Uint8Array([...strToU8('RIFF'), body.length & 0xff, body.length >> 8, 0, 0, ...body]);
		const clean = stripPhoto(webp).bytes;
		const cleanText = new TextDecoder('latin1').decode(clean);
		expect(cleanText).not.toContain('GPS');
		expect(cleanText).not.toContain('xmp!');
		expect(clean[20] & 0x0c).toBe(0);
		expect(new DataView(clean.buffer).getUint32(4, true)).toBe(clean.length - 8);
	});
});

describe('profiles and course listings', () => {
	it('a listing needs the share and its edit token', async () => {
		const s = await signIn();
		const share = await publish();
		const body = JSON.stringify({ code: 'MATH 251', title: 'Calc III', units: 12, visibility: 'public' });
		const putWith = (headers: Record<string, string>, id = share.id) => s.call(`/v1/me/courses/${id}`, { method: 'PUT', body, headers });
		expect((await putWith({})).status).toBe(401);
		expect((await putWith({ 'X-Share-Token': 'wrong' })).status).toBe(401);
		expect((await putWith({ 'X-Share-Token': share.editToken }, '0000000000')).status).toBe(404);
		const ok = await putWith({ 'X-Share-Token': share.editToken });
		expect(ok.status).toBe(200);
		expect(await ok.json()).toMatchObject({ shareId: share.id, code: 'MATH 251', title: 'Calc III', units: 12, visibility: 'public' });
	});

	it('shows each viewer only what the visibility allows', async () => {
		const owner = await signIn(googleUser('Marcus Lee'));
		const friend = await signIn(googleUser('Priya Raman'));
		const stranger = await signIn(googleUser('Ana Torres'));
		await befriend(owner, friend);
		const pub = await list(owner, { code: 'ENGL 210', title: 'Technical Writing', visibility: 'public' });
		const fr = await list(owner, { code: 'OCEN 205', title: 'Ocean Engineering Statics', visibility: 'friends' });
		const priv = await list(owner, { code: 'CHEM 107', title: 'General Chemistry', visibility: 'private' });
		const shown = async (viewer: Session) => (await viewer.call(`/v1/users/${owner.user.id}`)).json<{ courses: ProfileCourse[]; isFriend: boolean; isMe: boolean; email?: string }>();

		const asStranger = await shown(stranger);
		expect(asStranger.courses.map((c) => c.shareId)).toEqual([pub.shareId]);
		expect(asStranger).not.toHaveProperty('email');
		expect((await shown(friend)).courses.map((c) => c.shareId).sort()).toEqual([pub.shareId, fr.shareId].sort());
		expect((await shown(owner)).courses.map((c) => c.shareId).sort()).toEqual([pub.shareId, fr.shareId, priv.shareId].sort());
		expect((await stranger.call('/v1/users/0000000000')).status).toBe(404);
	});

	it('puts courses similar to the viewer\'s first, with how much is the same', async () => {
		const marcus = await signIn(googleUser('Marcus Lee'));
		const me = await signIn(googleUser('Zachary Stubbs'));
		await list(me, { code: 'MATH 251', title: 'Engineering Mathematics III', visibility: 'private', modules: ['Vectors', 'Partial derivatives', 'Multiple integrals', 'Vector calculus'] });
		await list(me, { code: 'ECEN 214', title: 'Electrical Circuit Theory', visibility: 'public', modules: [] });
		const writing = await list(marcus, { code: 'ENGL 210', title: 'Technical Writing', visibility: 'public' });
		const calc = await list(marcus, { code: 'math251', title: 'Calc III with Dr. Ruiz', visibility: 'public', modules: ['vectors', 'Partial Derivatives', 'Multiple integrals', 'Line integrals'] });
		const circuits = await list(marcus, { code: 'ECEN 215', title: 'Circuit Theory, Electrical', visibility: 'public', modules: [] });
		const { courses } = await (await me.call(`/v1/users/${marcus.user.id}`)).json<{ courses: ProfileCourse[] }>();
		expect(courses.map((c) => c.shareId)).toEqual([circuits.shareId, calc.shareId, writing.shareId]);
		expect(courses[1]).toMatchObject({ similarTo: 'MATH 251', overlap: 0.75 });
	});

	it('unlisting and deleting the share both take a course off the profile', async () => {
		const s = await signIn();
		const viewer = await signIn();
		const a = await list(s, { code: 'MATH 251', title: 'Calc III', visibility: 'public' });
		const share = await publish();
		await s.call(`/v1/me/courses/${share.id}`, { ...send({ code: 'PHYS 208', title: 'E&M', units: 12, visibility: 'public' }, 'PUT'), headers: { 'X-Share-Token': share.editToken } });
		const ids = async () => (await (await viewer.call(`/v1/users/${s.user.id}`)).json<{ courses: ProfileCourse[] }>()).courses.map((c) => c.shareId);
		expect((await ids()).sort()).toEqual([a.shareId, share.id].sort());
		expect((await s.call(`/v1/me/courses/${a.shareId}`, { method: 'DELETE' })).status).toBe(204);
		expect(await ids()).toEqual([share.id]);
		await client()(`/v1/shares/${share.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${share.editToken}` } });
		expect(await ids()).toEqual([]);
	});
});

describe('friend requests by email', () => {
	/** Everything about an answer except the request's own id and time. */
	const shape = async (res: Response) => {
		const body = await res.json<Friends>();
		return { status: res.status, ...body, outgoing: body.outgoing.map((r) => ({ label: r.label })) };
	};

	it('answer the same whether the email is unknown, unfindable, blocked or findable', async () => {
		const findableOne = await signIn(googleUser('Findable One'));
		await findable(findableOne);
		const hidden = await signIn(googleUser('Hidden One'));
		const blocker = await signIn(googleUser('Blocker'));
		await findable(blocker);

		const answers = [];
		for (const email of ['nobody@nowhere.example', hidden.user.email, blocker.user.email, findableOne.user.email]) {
			const asker = await signIn(googleUser('Asker'));
			if (email === blocker.user.email) await blocker.call('/v1/friends/blocks', send({ userId: asker.user.id }));
			const res = await asker.call('/v1/friends/requests', send({ email: email.toUpperCase() }));
			answers.push(await shape(res));
		}
		const expected = (email: string) => ({ status: 200, friends: [], incoming: [], outgoing: [{ label: email.toLowerCase() }], blocked: [], invites: [] });
		expect(answers).toEqual([
			expected('nobody@nowhere.example'),
			expected(hidden.user.email),
			expected(blocker.user.email),
			expected(findableOne.user.email),
		]);
		// only the findable one hears about it, and sees who asked
		expect((await friends(findableOne)).incoming).toHaveLength(1);
		expect((await friends(findableOne)).incoming[0].person.name).toBe('Asker');
		expect((await friends(hidden)).incoming).toEqual([]);
		expect((await friends(blocker)).incoming).toEqual([]);
	});

	it('nothing about the person shows until they accept; a decline looks like silence and holds them off', async () => {
		const a = await signIn(googleUser('Asker'));
		const b = await signIn(googleUser('Bea'));
		await findable(b);
		const asked = await (await a.call('/v1/friends/requests', send({ email: b.user.email }))).json<Friends>();
		expect(JSON.stringify(asked)).not.toContain(b.user.id);
		expect(JSON.stringify(asked)).not.toContain('Bea');

		const req = (await friends(b)).incoming[0];
		expect((await b.call(`/v1/friends/requests/${req.id}/decline`, { method: 'POST' })).status).toBe(200);
		// to the asker it still waits, as it would for an unknown address
		expect((await friends(a)).outgoing.map((r) => r.label)).toEqual([b.user.email]);
		// cancelling and asking again reaches no one for 30 days
		await a.call(`/v1/friends/requests/${asked.outgoing[0].id}/decline`, { method: 'POST' });
		expect((await a.call('/v1/friends/requests', send({ email: b.user.email }))).status).toBe(200);
		expect((await friends(b)).incoming).toEqual([]);
	});

	it('accept makes friends on both sides; remove undoes it', async () => {
		const a = await signIn(googleUser('Zachary Stubbs'));
		const b = await signIn(googleUser('Priya Raman'));
		await findable(b);
		await a.call('/v1/friends/requests', send({ email: b.user.email }));
		const req = (await friends(b)).incoming[0];
		expect((await b.call('/v1/friends/requests/0000000000/accept', { method: 'POST' })).status).toBe(404);
		const accepted = await (await b.call(`/v1/friends/requests/${req.id}/accept`, { method: 'POST' })).json<Friends>();
		expect(accepted.friends.map((p) => p.id)).toEqual([a.user.id]);
		const mine = await friends(a);
		expect(mine.friends.map((p) => p.id)).toEqual([b.user.id]);
		expect(mine.outgoing).toEqual([]);
		expect((await (await a.call('/v1/me')).json<Me>()).friends).toBe(1);
		expect((await (await a.call(`/v1/friends/${b.user.id}`, { method: 'DELETE' })).json<Friends>()).friends).toEqual([]);
		expect((await friends(b)).friends).toEqual([]);
	});

	it('caps requests at 20 a day per person', async () => {
		const s = await signIn();
		const statuses: number[] = [];
		for (let i = 0; i < 21; i++) statuses.push((await s.call('/v1/friends/requests', send({ email: `someone${i}@example.com` }))).status);
		expect(statuses.slice(0, 20).every((x) => x === 200)).toBe(true);
		expect(statuses[20]).toBe(429);
	});

	it('turns down what isn\'t an email', async () => {
		const s = await signIn();
		expect((await s.call('/v1/friends/requests', send({ email: 42 }))).status).toBe(400);
		expect((await s.call('/v1/friends/requests', send({ email: 'not-an-email' }))).status).toBe(400);
	});
});

describe('invites', () => {
	it('a code makes friends once; own, cancelled and expired codes don\'t work', async () => {
		const a = await signIn(googleUser('Inviter'));
		const b = await signIn(googleUser('Friend'));
		const c = await signIn(googleUser('Latecomer'));
		const made = await (await a.call('/v1/friends/invites', { method: 'POST' })).json<{ id: string; code: string; url: string; expiresAt: number }>();
		expect(made.url).toBe(`${ORIGIN}/f/${made.code}`);
		expect(made.expiresAt - Date.now()).toBeGreaterThan(6 * DAY);
		expect((await friends(a)).invites.map((i) => i.id)).toEqual([made.id]);

		const page = await client()(`/f/${made.code}`);
		expect(page.status).toBe(200);
		expect(await page.text()).not.toContain('Inviter');

		expect((await a.call('/v1/friends/invites/redeem', send({ code: made.code }))).status).toBe(400);
		const redeemed = await (await b.call('/v1/friends/invites/redeem', send({ code: made.code.toLowerCase() }))).json<Friends>();
		expect(redeemed.friends.map((p) => p.name)).toEqual(['Inviter']);
		expect((await friends(a)).friends.map((p) => p.name)).toEqual(['Friend']);
		expect((await friends(a)).invites).toEqual([]);
		expect((await c.call('/v1/friends/invites/redeem', send({ code: made.code }))).status).toBe(404);

		const cancelled = await (await a.call('/v1/friends/invites', { method: 'POST' })).json<{ id: string; code: string }>();
		await a.call(`/v1/friends/invites/${cancelled.id}`, { method: 'DELETE' });
		expect((await c.call('/v1/friends/invites/redeem', send({ code: cancelled.code }))).status).toBe(404);

		const old = await (await a.call('/v1/friends/invites', { method: 'POST' })).json<{ code: string }>();
		for (const key of await keys('accounts/invites/')) await edit<{ expiresAt: number }>(key, (v) => ({ ...v, expiresAt: Date.now() - 1 }));
		expect((await c.call('/v1/friends/invites/redeem', send({ code: old.code }))).status).toBe(404);
	});

	it('at most 5 open at once', async () => {
		const a = await signIn();
		const statuses: number[] = [];
		for (let i = 0; i < 6; i++) statuses.push((await a.call('/v1/friends/invites', { method: 'POST' })).status);
		expect(statuses).toEqual([201, 201, 201, 201, 201, 429]);
	});
});

describe('blocks', () => {
	it('end the friendship and hide profiles and courses both ways', async () => {
		const a = await signIn(googleUser('Amy'));
		const b = await signIn(googleUser('Ben'));
		await befriend(a, b);
		const share = await publish();
		const blocked = await (await a.call('/v1/friends/blocks', send({ userId: b.user.id }))).json<Friends>();
		expect(blocked.friends).toEqual([]);
		expect(blocked.blocked.map((p) => p.name)).toEqual(['Ben']);
		expect((await friends(b)).friends).toEqual([]);
		expect((await friends(b)).blocked).toEqual([]);
		expect((await b.call(`/v1/users/${a.user.id}`)).status).toBe(404);
		expect((await a.call(`/v1/users/${b.user.id}`)).status).toBe(404);
		expect((await b.call('/v1/inbox', send({ to: a.user.id, shareId: share.id }))).status).toBe(403);
		const invite = await (await a.call('/v1/friends/invites', { method: 'POST' })).json<{ code: string }>();
		expect((await b.call('/v1/friends/invites/redeem', send({ code: invite.code }))).status).toBe(404);

		expect((await (await a.call(`/v1/friends/blocks/${b.user.id}`, { method: 'DELETE' })).json<Friends>()).blocked).toEqual([]);
		expect((await b.call(`/v1/users/${a.user.id}`)).status).toBe(200);
	});
});

describe('inbox', () => {
	type Sent = { id: string; from: Person; shareId: string; code: string; title: string; note: string; at: number; prebaked: boolean };

	it('friends send each other courses; prebaked is what the archive holds, not what the sender claims', async () => {
		const priya = await signIn(googleUser('Priya Raman'));
		const zach = await signIn(googleUser('Zachary Stubbs'));
		const stranger = await signIn();
		await befriend(priya, zach);
		const listed = await list(priya, { code: 'ECEN 214', title: 'Electrical Circuit Theory', visibility: 'friends' });
		const withProbes = await publish('Statics', 'OCEN 205', [], true);
		const claims = await publish('Dynamics', 'OCEN 206', [], false, true);

		const res = await priya.call('/v1/inbox', send({ to: zach.user.id, shareId: listed.shareId, note: 'Good luck on the final!' }));
		expect(res.status).toBe(201);
		const { id } = await res.json<{ id: string }>();
		expect((await priya.call('/v1/inbox', send({ to: zach.user.id, shareId: withProbes.id }))).status).toBe(201);
		expect((await priya.call('/v1/inbox', send({ to: zach.user.id, shareId: claims.id }))).status).toBe(201);
		expect((await stranger.call('/v1/inbox', send({ to: zach.user.id, shareId: listed.shareId }))).status).toBe(403);
		expect((await priya.call('/v1/inbox', send({ to: zach.user.id, shareId: '0000000000' }))).status).toBe(404);
		expect((await priya.call('/v1/inbox', send({ to: zach.user.id, shareId: listed.shareId, note: 'x'.repeat(1001) }))).status).toBe(400);

		const inbox = await (await zach.call('/v1/inbox')).json<Sent[]>();
		expect(inbox.map((i) => [i.title, i.prebaked])).toEqual([
			['Dynamics', false],
			['Statics', true],
			['Electrical Circuit Theory', false],
		]);
		expect(inbox[2]).toMatchObject({ id, note: 'Good luck on the final!', code: 'ECEN 214' });
		// the private note never touches the share itself
		expect(await (await client()(`/v1/shares/${listed.shareId}`)).text()).not.toContain('Good luck');
		expect((await zach.call(`/v1/inbox/${id}`, { method: 'DELETE' })).status).toBe(204);
		expect(await (await zach.call('/v1/inbox')).json<Sent[]>()).toHaveLength(2);
	});
});

describe('delete my account', () => {
	it('removes the person, their sessions, listings, friendships, invites, photo and inbox', async () => {
		const g = googleUser('Leaving Person');
		const me = await signIn(g);
		const other = await signIn(googleUser('Staying Friend'));
		await befriend(me, other);
		await findable(me);
		const listed = await list(me, { code: 'MATH 251', title: 'Calc III', visibility: 'public' });
		await me.call('/v1/friends/invites', { method: 'POST' });
		await me.call('/v1/me/photo', { method: 'PUT', body: jpegWithMetadata() });
		await other.call('/v1/inbox', send({ to: me.user.id, shareId: listed.shareId, note: 'for you' }));
		const second = await signIn(g);

		expect((await me.call('/v1/me', { method: 'DELETE' })).status).toBe(204);
		expect((await me.call('/v1/me')).status).toBe(401);
		expect((await second.call('/v1/me')).status).toBe(401);
		expect((await friends(other)).friends).toEqual([]);
		expect((await other.call(`/v1/users/${me.user.id}`)).status).toBe(404);
		expect(await allObjects('accounts/')).not.toContain(me.user.id);
		expect(await allObjects('accounts/')).not.toContain(g.sub);
		expect(await keys(`accounts/photos/${me.user.id}`)).toEqual([]);
		// the share itself stays: it belongs to whoever holds its token
		expect((await client()(`/v1/shares/${listed.shareId}`)).status).toBe(200);

		// signing in again with the same Google account starts fresh
		const back = await signIn(g);
		expect(back.user.id).not.toBe(me.user.id);
		expect(back.user.findable).toBe(false);
	});
});

describe('rate limits', () => {
	it('account writes count per person and per address, apart from uploads', async () => {
		const ip = freshIp();
		const s = await signIn(googleUser('Busy Person'), ip);
		const statuses: number[] = [];
		for (let i = 0; i < 31; i++) statuses.push((await s.call('/v1/me', send({ major: `M${i}` }, 'PATCH'))).status);
		expect(statuses.slice(0, 30).every((x) => x === 200)).toBe(true);
		expect(statuses[30]).toBe(429);
		expect((await s.call('/v1/me')).status).toBe(200);
		// uploads from the same address have their own budget
		const upload = await client(undefined, ip)('/v1/shares', { method: 'POST', body: bundle() });
		expect(upload.status).toBe(201);
		// another person at the same address has their own account budget but shares the address's
		const neighbour = await signIn(googleUser('Neighbour'), ip);
		expect((await neighbour.call('/v1/me', send({ major: 'X' }, 'PATCH'))).status).toBe(429);
	});

	it('an IPv6 /64 is one address', () => {
		const key = (ip: string) => clientKey(new Request('https://x/', { headers: { 'CF-Connecting-IP': ip } }));
		expect(key('2001:db8:1:2:aaaa::1')).toBe(key('2001:0db8:0001:0002:ffff:ffff:ffff:ffff'));
		expect(key('2001:db8:1:2::1')).toBe('2001:db8:1:2::/64');
		expect(key('2001:db8:1:3::1')).not.toBe(key('2001:db8:1:2::1'));
		expect(key('2001:db8::1')).toBe('2001:db8:0:0::/64');
		expect(key('::ffff:203.0.113.9')).toBe('203.0.113.9');
		expect(key('203.0.113.9')).toBe('203.0.113.9');
	});
});
