import { env } from 'cloudflare:test';
import { exports } from 'cloudflare:workers';
import { strToU8, zipSync } from 'fflate';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const ORIGIN = 'https://cram.test';
const RETURN = 'http://127.0.0.1:4100/api/auth/callback';
const GOOGLE_TOKEN = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO = 'https://openidconnect.googleapis.com/v1/userinfo';

// Addresses apart from api.test.ts so the shared write limiter never couples the files.
let nextIp = 1;
const freshIp = () => `198.51.${Math.floor(nextIp / 250)}.${(nextIp++ % 250) + 1}`;

type Call = (path: string, init?: RequestInit) => Promise<Response>;

function client(token?: string): Call {
	const ip = freshIp();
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
const tokenRequests: URLSearchParams[] = [];
let nextGoogle = 1;

beforeEach(() => {
	const real = globalThis.fetch;
	vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
		const request = new Request(input, init);
		if (request.url === GOOGLE_TOKEN) {
			const form = new URLSearchParams(await request.text());
			tokenRequests.push(form);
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

async function start(call: Call, state = 'local-state-123'): Promise<string> {
	const res = await call(`/v1/auth/google/start?return=${encodeURIComponent(RETURN)}&state=${state}`);
	expect(res.status).toBe(302);
	const to = new URL(res.headers.get('Location')!);
	return to.searchParams.get('state')!;
}

/** Google sends the browser back to the worker's callback; the worker forwards it to the local server. */
async function callback(call: Call, googleState: string, user: GoogleUser): Promise<URL> {
	const code = `g${nextGoogle++}`;
	googleCodes.set(code, user);
	const res = await call(`/v1/auth/google/callback?code=${code}&state=${encodeURIComponent(googleState)}&scope=openid`);
	expect(res.status).toBe(302);
	return new URL(res.headers.get('Location')!);
}

type Me = { id: string; name: string; email: string; picture: string; school: string; major: string; friends: number };
type Session = { token: string; user: Me; call: Call };

async function signIn(user: GoogleUser = googleUser('Zachary Stubbs')): Promise<Session> {
	const call = client();
	const back = await callback(call, await start(call), user);
	const res = await call('/v1/auth/exchange', send({ code: back.searchParams.get('code') }));
	expect(res.status).toBe(200);
	const { token, user: me } = await res.json<{ token: string; user: Me }>();
	return { token, user: me, call: client(token) };
}

// --- Shares, for listings and the inbox. ---

function bundle(title = 'Calc III', subject = 'MATH 251', modules = ['Vectors', 'Partial derivatives', 'Multiple integrals'], probes = false) {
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
		includes: { quizzes: true, sources: false, chats: false, examDate: false, ...(probes ? { probes: true } : {}) },
		modules,
	};
	return zipSync({ 'manifest.json': strToU8(JSON.stringify(manifest)), 'course.json': strToU8('{}') });
}

async function publish(...args: Parameters<typeof bundle>): Promise<{ id: string; editToken: string }> {
	const res = await client()('/v1/shares', { method: 'POST', body: bundle(...args) });
	expect(res.status).toBe(201);
	return res.json();
}

type ProfileCourse = {
	shareId: string;
	code: string;
	title: string;
	units: number;
	visibility: string;
	updatedAt: number;
	similarTo?: string | null;
	overlap?: number | null;
};

async function list(
	s: Session,
	course: { code: string; title: string; units?: number; visibility: string; modules?: string[] },
): Promise<ProfileCourse> {
	const share = await publish(course.title, course.code, course.modules);
	const res = await s.call(`/v1/me/courses/${share.id}`, {
		...send({ code: course.code, title: course.title, units: course.units ?? 10, visibility: course.visibility }, 'PUT'),
		headers: { 'X-Share-Token': share.editToken },
	});
	expect(res.status).toBe(200);
	return res.json();
}

type Person = { id: string; name: string; picture: string; school: string };
type Friends = { friends: Person[]; incoming: { id: string; person: Person; at: number }[]; outgoing: { id: string; person: Person; at: number }[] };

const friends = async (s: Session) => (await s.call('/v1/friends')).json<Friends>();

async function befriend(a: Session, b: Session): Promise<void> {
	expect((await a.call('/v1/friends/requests', send({ email: b.user.email }))).status).toBe(200);
	const req = (await friends(b)).incoming.find((r) => r.person.id === a.user.id)!;
	expect((await b.call(`/v1/friends/requests/${req.id}/accept`, { method: 'POST' })).status).toBe(200);
}

async function allObjects(prefix: string): Promise<string> {
	const listed = await env.SHARES.list({ prefix });
	const bodies = await Promise.all(listed.objects.map(async (o) => `${o.key}\n${await (await env.SHARES.get(o.key))!.text()}`));
	return bodies.join('\n');
}

describe('Google sign-in', () => {
	it('start sends the browser to Google with the worker callback, scopes and its own state', async () => {
		const call = client();
		const res = await call(`/v1/auth/google/start?return=${encodeURIComponent(RETURN)}&state=abc12345`);
		expect(res.status).toBe(302);
		const to = new URL(res.headers.get('Location')!);
		expect(`${to.origin}${to.pathname}`).toBe('https://accounts.google.com/o/oauth2/v2/auth');
		expect(to.searchParams.get('client_id')).toBe('test-client-id');
		expect(to.searchParams.get('redirect_uri')).toBe(`${ORIGIN}/v1/auth/google/callback`);
		expect(to.searchParams.get('response_type')).toBe('code');
		expect(to.searchParams.get('scope')).toBe('openid email profile');
		const state = to.searchParams.get('state')!;
		expect(state).toMatch(/^[A-Za-z0-9_-]{43}$/);
		expect(state).not.toBe('abc12345');
	});

	it('start only returns to the local cram on loopback', async () => {
		const call = client();
		for (const bad of [
			'https://evil.example/api/auth/callback',
			'http://127.0.0.1.evil.example:4100/api/auth/callback',
			'http://evil.example@127.0.0.1:4100/api/auth/callback',
			'http://192.168.1.2:4100/api/auth/callback',
			'http://127.0.0.1:4100/other',
			'javascript:alert(1)',
			'',
		]) {
			const res = await call(`/v1/auth/google/start?return=${encodeURIComponent(bad)}&state=abc12345`);
			expect(res.status, bad).toBe(400);
		}
		expect((await call(`/v1/auth/google/start?return=${encodeURIComponent('http://localhost:5173/api/auth/callback')}&state=abc12345`)).status).toBe(302);
		expect((await call(`/v1/auth/google/start?return=${encodeURIComponent(RETURN)}`)).status).toBe(400);
		expect((await call(`/v1/auth/google/start?return=${encodeURIComponent(RETURN)}&state=${'x'.repeat(300)}`)).status).toBe(400);
	});

	it('callback exchanges the Google code and returns a one-time code with the local state', async () => {
		const call = client();
		const user = googleUser('Priya Raman');
		const back = await callback(call, await start(call, 'mine-42abc'), user);
		expect(`${back.origin}${back.pathname}`).toBe(RETURN);
		expect(back.searchParams.get('state')).toBe('mine-42abc');
		const code = back.searchParams.get('code')!;
		expect(code).toMatch(/^[A-Za-z0-9_-]{43}$/);

		const sent = tokenRequests.at(-1)!;
		expect(sent.get('grant_type')).toBe('authorization_code');
		expect(sent.get('client_id')).toBe('test-client-id');
		expect(sent.get('client_secret')).toBe('test-client-secret');
		expect(sent.get('redirect_uri')).toBe(`${ORIGIN}/v1/auth/google/callback`);

		const res = await call('/v1/auth/exchange', send({ code }));
		expect(res.status).toBe(200);
		const { token, user: me } = await res.json<{ token: string; user: Me }>();
		expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
		expect(me).toEqual({ id: me.id, name: 'Priya Raman', email: user.email, picture: user.picture, school: '', major: '', friends: 0 });
		expect(me.id).toMatch(/^[0-9a-hjkmnp-tv-z]{10}$/);

		const again = await call('/v1/auth/exchange', send({ code }));
		expect(again.status).toBe(400);

		const mine = await client(token)('/v1/me');
		expect(mine.status).toBe(200);
		expect(await mine.json()).toEqual(me);

		const stored = await allObjects('accounts/');
		expect(stored).not.toContain(token);
		expect(stored).not.toContain(code);
	});

	it('a Google state works once', async () => {
		const call = client();
		const state = await start(call);
		await callback(call, state, googleUser('Ana Torres'));
		googleCodes.set('again', googleUser('Ana Torres'));
		expect((await call(`/v1/auth/google/callback?code=again&state=${state}`)).status).toBe(400);
		expect((await call('/v1/auth/google/callback?code=again&state=made-up')).status).toBe(400);
	});

	it('cancelling at Google goes back to the local cram with the error', async () => {
		const call = client();
		const res = await call(`/v1/auth/google/callback?error=access_denied&state=${await start(call, 'keep-this-1')}`);
		expect(res.status).toBe(302);
		const back = new URL(res.headers.get('Location')!);
		expect(`${back.origin}${back.pathname}`).toBe(RETURN);
		expect(back.searchParams.get('error')).toBe('access_denied');
		expect(back.searchParams.get('state')).toBe('keep-this-1');
		expect(back.searchParams.has('code')).toBe(false);
	});

	it('refuses Google accounts without a verified email', async () => {
		const call = client();
		const back = await callback(call, await start(call), googleUser('No Email', { email_verified: false }));
		expect(back.searchParams.get('error')).toBe('unverified_email');
		expect(back.searchParams.has('code')).toBe(false);
	});

	it('one-time codes expire after 60 seconds', async () => {
		const call = client();
		const back = await callback(call, await start(call), googleUser('Late Larry'));
		const code = back.searchParams.get('code')!;
		for (const o of (await env.SHARES.list({ prefix: 'accounts/codes/' })).objects) {
			const doc = await (await env.SHARES.get(o.key))!.json<{ expiresAt: number }>();
			await env.SHARES.put(o.key, JSON.stringify({ ...doc, expiresAt: Date.now() - 1 }));
		}
		const res = await call('/v1/auth/exchange', send({ code }));
		expect(res.status).toBe(400);
		expect((await res.json<{ message: string }>()).message).toMatch(/expired/i);
	});

	it('the same Google account is the same person; email and photo follow Google', async () => {
		const user = googleUser('Marcus Lee');
		const first = await signIn(user);
		await first.call('/v1/me', send({ name: 'Marcus L.' }, 'PATCH'));
		const second = await signIn({ ...user, email: 'marcus.new@tamu.edu', picture: 'https://lh3.googleusercontent.com/a/new', name: 'Marcus Lee' });
		expect(second.user.id).toBe(first.user.id);
		expect(second.user).toMatchObject({ name: 'Marcus L.', email: 'marcus.new@tamu.edu', picture: 'https://lh3.googleusercontent.com/a/new' });

		const other = await signIn();
		expect((await other.call('/v1/friends/requests', send({ email: user.email }))).status).toBe(404);
		expect((await other.call('/v1/friends/requests', send({ email: 'Marcus.New@TAMU.edu' }))).status).toBe(200);
	});

	it('sign-out revokes the session', async () => {
		const s = await signIn();
		expect((await s.call('/v1/auth/signout', { method: 'POST' })).status).toBe(204);
		expect((await s.call('/v1/me')).status).toBe(401);
	});

	it('needs a session', async () => {
		const call = client();
		expect((await call('/v1/me')).status).toBe(401);
		expect((await client('not-a-token')('/v1/me')).status).toBe(401);
		expect((await call('/v1/friends')).status).toBe(401);
		expect((await call('/v1/auth/exchange', send({}))).status).toBe(400);
	});
});

describe('me', () => {
	it('edits name, school and major', async () => {
		const s = await signIn();
		const res = await s.call('/v1/me', send({ name: '  Zach Stubbs ', school: 'Texas A&M Galveston', major: 'Ocean Engineering' }, 'PATCH'));
		expect(res.status).toBe(200);
		expect(await res.json()).toMatchObject({ name: 'Zach Stubbs', school: 'Texas A&M Galveston', major: 'Ocean Engineering' });
		expect(await (await s.call('/v1/me')).json()).toMatchObject({ name: 'Zach Stubbs', school: 'Texas A&M Galveston' });

		expect((await s.call('/v1/me', send({ name: '   ' }, 'PATCH'))).status).toBe(400);
		expect((await s.call('/v1/me', send({ school: 7 }, 'PATCH'))).status).toBe(400);
		expect((await s.call('/v1/me', send({ major: 'x'.repeat(200) }, 'PATCH'))).status).toBe(400);
		expect((await s.call('/v1/me', { method: 'PATCH', body: '{nope' })).status).toBe(400);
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
		const bad = await s.call(`/v1/me/courses/${share.id}`, {
			method: 'PUT',
			body: JSON.stringify({ code: 'MATH 251', title: 'Calc III', units: 12, visibility: 'everyone' }),
			headers: { 'X-Share-Token': share.editToken },
		});
		expect(bad.status).toBe(400);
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
		const shown = async (viewer: Session) => {
			const res = await viewer.call(`/v1/users/${owner.user.id}`);
			expect(res.status).toBe(200);
			return res.json<{ courses: ProfileCourse[]; isFriend: boolean; isMe: boolean; friends: number; email?: string }>();
		};

		const asStranger = await shown(stranger);
		expect(asStranger.courses.map((c) => c.shareId)).toEqual([pub.shareId]);
		expect(asStranger).toMatchObject({ isFriend: false, isMe: false, friends: 1 });
		expect(asStranger).not.toHaveProperty('email');

		const asFriend = await shown(friend);
		expect(asFriend.courses.map((c) => c.shareId).sort()).toEqual([pub.shareId, fr.shareId].sort());
		expect(asFriend.isFriend).toBe(true);

		const asSelf = await shown(owner);
		expect(asSelf.courses.map((c) => c.shareId).sort()).toEqual([pub.shareId, fr.shareId, priv.shareId].sort());
		expect(asSelf).toMatchObject({ isMe: true, isFriend: false });

		expect(await (await stranger.call(`/v1/users/${owner.user.id}`)).json()).toMatchObject({ name: 'Marcus Lee', picture: owner.user.picture });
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

		const res = await me.call(`/v1/users/${marcus.user.id}`);
		const { courses } = await res.json<{ courses: ProfileCourse[] }>();
		expect(courses.map((c) => c.shareId)).toEqual([circuits.shareId, calc.shareId, writing.shareId]);
		expect(courses[0]).toMatchObject({ similarTo: 'ECEN 214', overlap: 1 });
		expect(courses[1]).toMatchObject({ similarTo: 'MATH 251', overlap: 0.75 });
		expect(courses[2].similarTo ?? null).toBeNull();

		const own = await (await me.call(`/v1/users/${me.user.id}`)).json<{ courses: ProfileCourse[] }>();
		expect(own.courses.every((c) => (c.similarTo ?? null) === null)).toBe(true);
	});

	it('unlisting and deleting the share both take a course off the profile', async () => {
		const s = await signIn();
		const viewer = await signIn();
		const a = await list(s, { code: 'MATH 251', title: 'Calc III', visibility: 'public' });
		const share = await publish();
		await s.call(`/v1/me/courses/${share.id}`, {
			...send({ code: 'PHYS 208', title: 'E&M', units: 12, visibility: 'public' }, 'PUT'),
			headers: { 'X-Share-Token': share.editToken },
		});
		const ids = async () => (await (await viewer.call(`/v1/users/${s.user.id}`)).json<{ courses: ProfileCourse[] }>()).courses.map((c) => c.shareId);
		expect((await ids()).sort()).toEqual([a.shareId, share.id].sort());

		expect((await s.call(`/v1/me/courses/${a.shareId}`, { method: 'DELETE' })).status).toBe(204);
		expect(await ids()).toEqual([share.id]);

		const del = await client()(`/v1/shares/${share.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${share.editToken}` } });
		expect(del.status).toBe(204);
		expect(await ids()).toEqual([]);
	});

	it('a share is listed on one profile: whoever holds the token last', async () => {
		const first = await signIn();
		const second = await signIn();
		const share = await publish();
		const claim = (s: Session) =>
			s.call(`/v1/me/courses/${share.id}`, {
				...send({ code: 'MATH 251', title: 'Calc III', units: 12, visibility: 'public' }, 'PUT'),
				headers: { 'X-Share-Token': share.editToken },
			});
		expect((await claim(first)).status).toBe(200);
		expect((await claim(second)).status).toBe(200);
		const courses = async (s: Session) => (await (await s.call(`/v1/users/${s.user.id}`)).json<{ courses: ProfileCourse[] }>()).courses;
		expect(await courses(first)).toEqual([]);
		expect((await courses(second)).map((c) => c.shareId)).toEqual([share.id]);
	});
});

describe('friends', () => {
	it('request by email, accept, then remove', async () => {
		const zach = await signIn(googleUser('Zachary Stubbs'));
		const priya = await signIn(googleUser('Priya Raman'));
		await priya.call('/v1/me', send({ school: 'Texas A&M' }, 'PATCH'));

		const asked = await zach.call('/v1/friends/requests', send({ email: `  ${priya.user.email.toUpperCase()} ` }));
		expect(asked.status).toBe(200);
		const after = await asked.json<Friends>();
		expect(after.outgoing).toHaveLength(1);
		expect(after.outgoing[0].person).toEqual({ id: priya.user.id, name: 'Priya Raman', picture: priya.user.picture, school: 'Texas A&M' });
		expect(typeof after.outgoing[0].at).toBe('number');

		const theirs = await friends(priya);
		expect(theirs.incoming.map((r) => r.person.id)).toEqual([zach.user.id]);
		expect(theirs.incoming[0].id).toBe(after.outgoing[0].id);

		const again = await zach.call('/v1/friends/requests', send({ email: priya.user.email }));
		expect((await again.json<Friends>()).outgoing).toHaveLength(1);

		expect((await priya.call('/v1/friends/requests/0000000000/accept', { method: 'POST' })).status).toBe(404);
		const accepted = await priya.call(`/v1/friends/requests/${theirs.incoming[0].id}/accept`, { method: 'POST' });
		expect(accepted.status).toBe(200);
		expect(await accepted.json()).toEqual({ friends: [expect.objectContaining({ id: zach.user.id })], incoming: [], outgoing: [] });
		expect(await friends(zach)).toEqual({ friends: [expect.objectContaining({ id: priya.user.id, school: 'Texas A&M' })], incoming: [], outgoing: [] });
		expect((await (await zach.call('/v1/me')).json<Me>()).friends).toBe(1);

		const dup = await zach.call('/v1/friends/requests', send({ email: priya.user.email }));
		expect(dup.status).toBe(409);

		const removed = await zach.call(`/v1/friends/${priya.user.id}`, { method: 'DELETE' });
		expect(removed.status).toBe(200);
		expect((await removed.json<Friends>()).friends).toEqual([]);
		expect((await friends(priya)).friends).toEqual([]);
	});

	it('decline drops the request on both sides; it also cancels your own', async () => {
		const a = await signIn();
		const b = await signIn();
		const c = await signIn();
		await a.call('/v1/friends/requests', send({ email: b.user.email }));
		const req = (await friends(b)).incoming[0];
		const declined = await b.call(`/v1/friends/requests/${req.id}/decline`, { method: 'POST' });
		expect(declined.status).toBe(200);
		expect((await declined.json<Friends>()).incoming).toEqual([]);
		expect((await friends(a)).outgoing).toEqual([]);

		await a.call('/v1/friends/requests', send({ email: c.user.email }));
		const mine = (await friends(a)).outgoing[0];
		expect((await a.call(`/v1/friends/requests/${mine.id}/decline`, { method: 'POST' })).status).toBe(200);
		expect((await friends(c)).incoming).toEqual([]);
	});

	it('asking someone who already asked you makes you friends', async () => {
		const a = await signIn();
		const b = await signIn();
		await a.call('/v1/friends/requests', send({ email: b.user.email }));
		const res = await b.call('/v1/friends/requests', send({ email: a.user.email }));
		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({ friends: [expect.objectContaining({ id: a.user.id })], incoming: [], outgoing: [] });
		expect((await friends(a)).friends.map((p) => p.id)).toEqual([b.user.id]);
	});

	it('explains unknown and own emails', async () => {
		const s = await signIn();
		const unknown = await s.call('/v1/friends/requests', send({ email: 'nobody@nowhere.example' }));
		expect(unknown.status).toBe(404);
		expect((await unknown.json<{ message: string }>()).message).toBe('No one with that email uses CRAM yet');
		expect((await s.call('/v1/friends/requests', send({ email: s.user.email }))).status).toBe(400);
		expect((await s.call('/v1/friends/requests', send({ email: 42 }))).status).toBe(400);
	});
});

describe('inbox', () => {
	type Sent = { id: string; from: Person; shareId: string; code: string; title: string; note: string; at: number; prebaked: boolean };

	it('friends send each other courses', async () => {
		const priya = await signIn(googleUser('Priya Raman'));
		const zach = await signIn(googleUser('Zachary Stubbs'));
		const stranger = await signIn();
		await befriend(priya, zach);
		const listed = await list(priya, { code: 'ECEN 214', title: 'Electrical Circuit Theory', visibility: 'friends' });
		const unlisted = await publish('Statics', 'OCEN 205', [], true);

		const res = await priya.call('/v1/inbox', send({ to: zach.user.id, shareId: listed.shareId, note: 'Good luck on the final!' }));
		expect(res.status).toBe(201);
		const { id } = await res.json<{ id: string }>();
		expect((await priya.call('/v1/inbox', send({ to: zach.user.id, shareId: unlisted.id, note: '' }))).status).toBe(201);

		expect((await stranger.call('/v1/inbox', send({ to: zach.user.id, shareId: listed.shareId, note: 'hi' }))).status).toBe(403);
		expect((await priya.call('/v1/inbox', send({ to: zach.user.id, shareId: '0000000000', note: '' }))).status).toBe(404);
		expect((await priya.call('/v1/inbox', send({ to: zach.user.id, shareId: listed.shareId, note: 'x'.repeat(1001) }))).status).toBe(400);

		const inbox = await (await zach.call('/v1/inbox')).json<Sent[]>();
		expect(inbox).toHaveLength(2);
		expect(inbox[0]).toMatchObject({ shareId: unlisted.id, code: 'OCEN 205', title: 'Statics', prebaked: true });
		expect(inbox[1]).toEqual({
			id,
			from: { id: priya.user.id, name: 'Priya Raman', picture: priya.user.picture, school: '' },
			shareId: listed.shareId,
			code: 'ECEN 214',
			title: 'Electrical Circuit Theory',
			note: 'Good luck on the final!',
			at: expect.any(Number),
			prebaked: false,
		});
		expect(await (await priya.call('/v1/inbox')).json()).toEqual([]);

		expect((await zach.call(`/v1/inbox/${id}`, { method: 'DELETE' })).status).toBe(204);
		expect((await (await zach.call('/v1/inbox')).json<Sent[]>()).map((s) => s.shareId)).toEqual([unlisted.id]);

		await client()(`/v1/shares/${unlisted.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${unlisted.editToken}` } });
		expect(await (await zach.call('/v1/inbox')).json()).toEqual([]);
	});
});

describe('write limit', () => {
	it('account writes share the 20/minute limit', async () => {
		const s = await signIn();
		const statuses: number[] = [];
		for (let i = 0; i < 21; i++) statuses.push((await s.call('/v1/me', send({ major: `M${i}` }, 'PATCH'))).status);
		expect(statuses.every((x) => x === 200 || x === 429)).toBe(true);
		expect(statuses.at(-1)).toBe(429);
		expect(statuses.indexOf(429)).toBeGreaterThan(15);
		expect((await s.call('/v1/me')).status).toBe(200);
	});
});
