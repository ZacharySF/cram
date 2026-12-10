// Signing in, on any device: the local CRAM asks for a sign-in (`POST /v1/auth/device`) with the SHA-256 of a secret
// verifier it keeps, and shows the short code it gets back with this site's /link page. The learner opens /link on
// any device (the laptop, or their phone while CRAM runs on the laptop), types the code and signs in with Google
// there. The local CRAM keeps asking (`POST /v1/auth/device/token`) with its verifier; once Google said yes it gets a
// session token, and only the holder of that verifier can: a code seen over a shoulder or a link sent by someone else
// signs no one in anywhere but the CRAM that asked.
//
// Stored, keyed by the SHA-256 of their secrets (never the secrets): sign-ins waiting (`accounts/devices/`), their
// codes (`accounts/devicecodes/`), Google round trips (`accounts/logins/`), sessions (`accounts/sessions/`), and each
// person's session list (`accounts/usersessions/<userId>.json`). Waiting sign-ins expire after 10 minutes; R2
// lifecycle rules sweep what is left after a day (share/DEPLOY.md).

import { getDoc, putDoc, updateDoc } from './docs';
import { bearerToken, HttpError, json, limitPolls, limitSignIns, noContent, readJson, redirect } from './http';
import { challengeOf, hashToken, newCode, newToken, normalizeCode, sameText } from './ids';
import { linkPage, signedInPage, signInFailedPage } from './pages';
import { getUser, toMe, upsertGoogleUser, type GoogleProfile, type User } from './users';
import { friendCount } from './friends';

/** How long a sign-in may wait for the learner and Google. */
export const DEVICE_TTL = 10 * 60_000;
/** Seconds between the local CRAM's questions. */
const POLL_INTERVAL = 3;
/** A session ends after 30 days without use, and 180 days after sign-in whatever happens. */
export const SESSION_IDLE = 30 * 24 * 3600_000;
export const SESSION_MAX = 180 * 24 * 3600_000;
/** A session's last use is written at most once a day. */
const SESSION_TOUCH = 24 * 3600_000;
/** Sessions kept per person; signing in on an eleventh computer ends the oldest. */
const MAX_SESSIONS = 10;
const CHALLENGE_RE = /^[A-Za-z0-9_-]{43}$/;

const deviceKey = (hash: string) => `accounts/devices/${hash}.json`;
const deviceCodeKey = (hash: string) => `accounts/devicecodes/${hash}.json`;
const loginKey = (hash: string) => `accounts/logins/${hash}.json`;
const sessionKey = (hash: string) => `accounts/sessions/${hash}.json`;
const userSessionsKey = (userId: string) => `accounts/usersessions/${userId}.json`;

interface Device {
	/** base64url SHA-256 of the local CRAM's verifier. */
	challenge: string;
	/** SHA-256 of the code shown with it. */
	codeHash: string;
	expiresAt: number;
	status: 'waiting' | 'approved' | 'denied';
	userId?: string;
	/** Why Google didn't sign them in. */
	reason?: string;
}

interface Login {
	/** SHA-256 of the device token this Google round trip signs in. */
	device: string;
	expiresAt: number;
}

interface Session {
	userId: string;
	createdAt: number;
	/** When it was last used (written at most daily). */
	seenAt: number;
}

interface UserSessions {
	/** Session hash → created at. */
	sessions: Record<string, number>;
}

/**
 * Google's endpoints. `GOOGLE_OAUTH_BASE` (`.dev.vars` only) points them at a stand-in for local end-to-end runs; it is
 * honoured only when this service itself runs on localhost, never on the real domain.
 */
function google(env: Env, origin: string): { auth: string; token: string; userinfo: string } {
	const base = env.GOOGLE_OAUTH_BASE;
	const host = new URL(origin).hostname;
	if (base && (host === '127.0.0.1' || host === 'localhost')) {
		return { auth: `${base}/auth`, token: `${base}/token`, userinfo: `${base}/userinfo` };
	}
	return {
		auth: 'https://accounts.google.com/o/oauth2/v2/auth',
		token: 'https://oauth2.googleapis.com/token',
		userinfo: 'https://openidconnect.googleapis.com/v1/userinfo',
	};
}

const callbackUri = (origin: string) => `${origin}/v1/auth/google/callback`;

function clientId(env: Env): string {
	if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) throw new HttpError(503, 'Google sign-in isn\'t set up on this share service yet.');
	return env.GOOGLE_CLIENT_ID;
}

/**
 * Takes a stored one-time document: marks it used with a conditional write (so two racing requests can't both get
 * it), then deletes it. Null when it doesn't exist or was already taken.
 */
async function takeOnce<T extends object>(bucket: R2Bucket, key: string): Promise<T | null> {
	const doc = await getDoc<T & { used?: true }>(bucket, key);
	if (!doc || doc.value.used) return null;
	if (!(await putDoc(bucket, key, { ...doc.value, used: true }, doc.etag))) return null;
	await bucket.delete(key);
	return doc.value;
}

/** `POST /v1/auth/device { challenge }` → `{ device, code, verifyUrl, expiresAt, interval }`. */
export async function startDevice(request: Request, env: Env, origin: string): Promise<Response> {
	clientId(env);
	await limitSignIns(request, env, 'Too many sign-ins from this address. Wait a minute and try again.');
	const { challenge } = await readJson(request);
	if (typeof challenge !== 'string' || !CHALLENGE_RE.test(challenge)) {
		throw new HttpError(400, 'Start sign-in with { challenge }: the base64url SHA-256 of a secret verifier.');
	}
	const device = newToken();
	const deviceHash = await hashToken(device);
	const expiresAt = Date.now() + DEVICE_TTL;
	let code = newCode();
	// A code is one sign-in's at a time; a clash (rare) draws again.
	while (!(await putDoc(env.SHARES, deviceCodeKey(await hashToken(code)), { device: deviceHash, expiresAt }, null))) code = newCode();
	const stored: Device = { challenge, codeHash: await hashToken(code), expiresAt, status: 'waiting' };
	await putDoc(env.SHARES, deviceKey(deviceHash), stored, null);
	return json({ device, code, verifyUrl: `${origin}/link`, expiresAt, interval: POLL_INTERVAL }, 201);
}

/** `GET /link`: where the learner types the code CRAM shows. */
export function linkForm(origin: string): Response {
	return linkPage(origin);
}

/** A waiting sign-in behind a typed code, or null. */
async function waitingDevice(bucket: R2Bucket, code: string): Promise<{ hash: string; device: Device } | null> {
	const link = await getDoc<{ device: string; expiresAt: number }>(bucket, deviceCodeKey(await hashToken(code)));
	if (!link || link.value.expiresAt < Date.now()) return null;
	const device = await getDoc<Device>(bucket, deviceKey(link.value.device));
	if (!device || device.value.status !== 'waiting' || device.value.expiresAt < Date.now()) return null;
	return { hash: link.value.device, device: device.value };
}

/** `POST /link` (form: `code`): on to Google for that sign-in. */
export async function linkSubmit(request: Request, env: Env, url: URL): Promise<Response> {
	try {
		await limitSignIns(request, env, 'Too many tries from this address. Wait a minute, then type the code again.');
	} catch (e) {
		if (e instanceof HttpError) return linkPage(url.origin, e.message, 429);
		throw e;
	}
	const form = await request.formData().catch(() => null);
	const typed = form?.get('code');
	const code = typeof typed === 'string' ? normalizeCode(typed) : null;
	const found = code ? await waitingDevice(env.SHARES, code) : null;
	if (!found) {
		return linkPage(url.origin, 'That code isn\'t waiting for a sign-in. Check it matches the one CRAM shows; codes last 10 minutes.', 400);
	}
	const client = clientId(env);
	const nonce = newToken();
	const login: Login = { device: found.hash, expiresAt: found.device.expiresAt };
	await putDoc(env.SHARES, loginKey(await hashToken(nonce)), login, null);
	const to = new URL(google(env, url.origin).auth);
	to.search = new URLSearchParams({
		client_id: client,
		redirect_uri: callbackUri(url.origin),
		response_type: 'code',
		scope: 'openid email profile',
		state: nonce,
		prompt: 'select_account',
	}).toString();
	return redirect(to.href);
}

async function googleProfile(env: Env, code: string, origin: string): Promise<GoogleProfile> {
	const endpoints = google(env, origin);
	const token = await fetch(endpoints.token, {
		method: 'POST',
		headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
		body: new URLSearchParams({
			code,
			client_id: env.GOOGLE_CLIENT_ID,
			client_secret: env.GOOGLE_CLIENT_SECRET,
			redirect_uri: callbackUri(origin),
			grant_type: 'authorization_code',
		}),
	});
	if (!token.ok) throw new Error(`Google token exchange answered ${token.status}: ${await token.text()}`);
	const { access_token } = await token.json<{ access_token?: string }>();
	if (!access_token) throw new Error('Google token exchange returned no access token.');
	const info = await fetch(endpoints.userinfo, { headers: { Authorization: `Bearer ${access_token}`, Accept: 'application/json' } });
	if (!info.ok) throw new Error(`Google userinfo answered ${info.status}: ${await info.text()}`);
	const u = await info.json<Record<string, unknown>>();
	if (typeof u.sub !== 'string' || !/^[A-Za-z0-9_-]{1,255}$/.test(u.sub) || typeof u.email !== 'string') throw new Error('Google userinfo has no sub or email.');
	return {
		sub: u.sub,
		email: u.email,
		emailVerified: u.email_verified === true || u.email_verified === 'true',
		name: typeof u.name === 'string' ? u.name.trim().slice(0, 80) : '',
		picture: typeof u.picture === 'string' && u.picture.startsWith('https://') ? u.picture : '',
	};
}

/** Settles a waiting sign-in once (approved for `userId`, or denied); false when it was no longer waiting. */
async function settle(bucket: R2Bucket, deviceHash: string, outcome: Pick<Device, 'status' | 'userId' | 'reason'>): Promise<boolean> {
	let settled = false;
	try {
		await updateDoc<Device | null>(bucket, deviceKey(deviceHash), () => null, (d) => {
			if (!d || d.status !== 'waiting' || d.expiresAt < Date.now()) return undefined;
			settled = true;
			return { ...d, ...outcome };
		});
	} catch {
		return false;
	}
	return settled;
}

/** `GET /v1/auth/google/callback?code&state` from Google: settles the sign-in the code on /link named. */
export async function callback(env: Env, url: URL): Promise<Response> {
	const nonce = url.searchParams.get('state');
	const login = nonce ? await takeOnce<Login>(env.SHARES, loginKey(await hashToken(nonce))) : null;
	if (!login || login.expiresAt < Date.now()) {
		return signInFailedPage(url.origin, 'This sign-in expired or was already used. In CRAM, choose Sign in again for a new code.');
	}
	const device = await getDoc<Device>(env.SHARES, deviceKey(login.device));
	if (device) await env.SHARES.delete(deviceCodeKey(device.value.codeHash));
	const deny = async (reason: string, text: string) => {
		await settle(env.SHARES, login.device, { status: 'denied', reason });
		return signInFailedPage(url.origin, text);
	};
	if (url.searchParams.get('error')) return deny('Sign-in was cancelled.', 'Sign-in was cancelled. CRAM stops waiting; choose Sign in there to try again.');
	const code = url.searchParams.get('code');
	if (!code) return deny('Google didn\'t sign you in.', 'Google didn\'t sign you in. In CRAM, choose Sign in to try again.');
	let profile: GoogleProfile;
	try {
		profile = await googleProfile(env, code, url.origin);
	} catch (e) {
		console.error(e);
		return deny('Google didn\'t sign you in.', 'Google didn\'t sign you in. In CRAM, choose Sign in to try again.');
	}
	if (!profile.emailVerified) {
		return deny('Your Google email isn\'t verified yet.', 'Your Google email isn\'t verified yet. Verify it with Google, then sign in again from CRAM.');
	}
	const user = await upsertGoogleUser(env.SHARES, profile);
	if (!(await settle(env.SHARES, login.device, { status: 'approved', userId: user.id }))) {
		return signInFailedPage(url.origin, 'This sign-in expired before Google answered. In CRAM, choose Sign in again for a new code.');
	}
	return signedInPage(url.origin, user.email);
}

async function addSession(bucket: R2Bucket, userId: string): Promise<string> {
	const token = newToken();
	const hash = await hashToken(token);
	const now = Date.now();
	const session: Session = { userId, createdAt: now, seenAt: now };
	await putDoc(bucket, sessionKey(hash), session, null);
	let dropped: string[] = [];
	await updateDoc<UserSessions>(bucket, userSessionsKey(userId), () => ({ sessions: {} }), (list) => {
		const sessions = { ...list.sessions, [hash]: now };
		const newest = Object.entries(sessions).sort((a, b) => b[1] - a[1]);
		dropped = newest.slice(MAX_SESSIONS).map(([h]) => h);
		return { sessions: Object.fromEntries(newest.slice(0, MAX_SESSIONS)) };
	});
	if (dropped.length) await bucket.delete(dropped.map(sessionKey));
	return token;
}

async function forgetSession(bucket: R2Bucket, hash: string, userId: string | null): Promise<void> {
	await bucket.delete(sessionKey(hash));
	if (!userId) return;
	await updateDoc<UserSessions>(bucket, userSessionsKey(userId), () => ({ sessions: {} }), (list) => {
		if (!(hash in list.sessions)) return undefined;
		const { [hash]: _, ...sessions } = list.sessions;
		return { sessions };
	});
}

/** Every session of `userId` ends (deleting the account). */
export async function endAllSessions(bucket: R2Bucket, userId: string): Promise<void> {
	const list = await getDoc<UserSessions>(bucket, userSessionsKey(userId));
	const hashes = Object.keys(list?.value.sessions ?? {});
	if (hashes.length) await bucket.delete(hashes.map(sessionKey));
	await bucket.delete(userSessionsKey(userId));
}

/**
 * `POST /v1/auth/device/token { device, verifier }`: `{ status: 'waiting' }` until the learner signed in, then once
 * `{ status: 'done', token, user }`. A wrong verifier ends that sign-in for good.
 */
export async function deviceToken(request: Request, env: Env): Promise<Response> {
	await limitPolls(request, env, 'CRAM asked too often. It waits a minute, then asks again.');
	const { device, verifier } = await readJson(request);
	if (typeof device !== 'string' || typeof verifier !== 'string' || !device || verifier.length < 43 || verifier.length > 128) {
		throw new HttpError(400, 'Ask with { device, verifier }.');
	}
	const hash = await hashToken(device);
	const stored = await getDoc<Device>(env.SHARES, deviceKey(hash));
	const gone = new HttpError(410, 'This sign-in expired. Choose Sign in again for a new code.');
	if (!stored) throw gone;
	const d = stored.value;
	if (!sameText(await challengeOf(verifier), d.challenge)) {
		await env.SHARES.delete([deviceKey(hash), deviceCodeKey(d.codeHash)]);
		throw new HttpError(403, 'This sign-in can\'t be finished from here. Choose Sign in again.');
	}
	if (d.expiresAt < Date.now()) {
		await env.SHARES.delete([deviceKey(hash), deviceCodeKey(d.codeHash)]);
		throw gone;
	}
	if (d.status === 'waiting') return json({ status: 'waiting' });
	const taken = await takeOnce<Device>(env.SHARES, deviceKey(hash));
	if (!taken) throw gone;
	if (taken.status === 'denied' || !taken.userId) throw new HttpError(403, taken.reason || 'Google didn\'t sign you in.');
	const user = await getUser(env.SHARES, taken.userId);
	if (!user) throw gone;
	const token = await addSession(env.SHARES, user.id);
	return json({ status: 'done', token, user: toMe(user, await friendCount(env.SHARES, user.id)) });
}

/** `POST /v1/auth/signout`: the session token stops working. */
export async function signout(request: Request, env: Env): Promise<Response> {
	const token = bearerToken(request);
	if (token) {
		const hash = await hashToken(token);
		const session = await getDoc<Session>(env.SHARES, sessionKey(hash));
		await forgetSession(env.SHARES, hash, session?.value.userId ?? null);
	}
	return noContent();
}

/**
 * The signed-in person behind `Authorization: Bearer <session token>`. A session unused for 30 days, or 180 days
 * old, ends here.
 */
export async function sessionUser(request: Request, env: Env): Promise<User> {
	const token = bearerToken(request);
	if (!token) throw new HttpError(401, 'Sign in to CRAM first (Authorization: Bearer <session token>).');
	const hash = await hashToken(token);
	const ended = new HttpError(401, 'This session ended. Sign in again.');
	const stored = await getDoc<Session>(env.SHARES, sessionKey(hash));
	if (!stored) throw ended;
	const s = stored.value;
	const now = Date.now();
	const seenAt = s.seenAt ?? s.createdAt;
	if (now - seenAt > SESSION_IDLE || now - s.createdAt > SESSION_MAX) {
		await forgetSession(env.SHARES, hash, s.userId);
		throw ended;
	}
	const user = await getUser(env.SHARES, s.userId);
	if (!user) throw ended;
	// Sliding: a day's use moves the 30 days along (one write a day at most; losing a race is fine).
	if (now - seenAt > SESSION_TOUCH) await putDoc(env.SHARES, sessionKey(hash), { ...s, seenAt: now }, stored.etag);
	return user;
}
