// Google sign-in for the desktop app. The client secret stays here: the local cram sends the browser to `start`,
// Google comes back to `callback`, and the local cram trades the one-time code for a session token at `exchange`.
// Logins in flight (`accounts/logins/`), one-time codes (`accounts/codes/`) and sessions (`accounts/sessions/`) are
// keyed by the SHA-256 of their token; the tokens themselves are never stored.

import { getDoc, putDoc } from './docs';
import { bearerToken, HttpError, json, noContent, readJson, redirect } from './http';
import { hashToken, newToken } from './ids';
import { signInFailedPage } from './pages';
import { getUser, toMe, upsertGoogleUser, type GoogleProfile, type User } from './users';
import { friendCount } from './friends';

const GOOGLE_AUTH = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO = 'https://openidconnect.googleapis.com/v1/userinfo';

/** How long the round trip through Google may take. */
const LOGIN_TTL = 10 * 60_000;
const CODE_TTL = 60_000;
const STATE_RE = /^[A-Za-z0-9._~-]{8,256}$/;

const loginKey = (hash: string) => `accounts/logins/${hash}.json`;
const codeKey = (hash: string) => `accounts/codes/${hash}.json`;
const sessionKey = (hash: string) => `accounts/sessions/${hash}.json`;

interface Login {
	returnTo: string;
	/** The local cram's state, handed back untouched. */
	state: string;
	expiresAt: number;
}

interface OneTimeCode {
	userId: string;
	expiresAt: number;
}

interface Session {
	userId: string;
	createdAt: number;
}

const callbackUri = (origin: string) => `${origin}/v1/auth/google/callback`;

function clientId(env: Env): string {
	if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) throw new HttpError(503, 'Google sign-in isn\'t set up on this share service yet.');
	return env.GOOGLE_CLIENT_ID;
}

/** `http://127.0.0.1:<port>/api/auth/callback` or the same on localhost: the local cram, never anywhere else. */
function localReturn(raw: string | null): URL {
	const refuse = new HttpError(400, 'Sign-in only returns to the CRAM app on this computer (http://127.0.0.1:<port>/api/auth/callback).');
	let url: URL;
	try {
		url = new URL(raw ?? '');
	} catch {
		throw refuse;
	}
	const loopback = url.hostname === '127.0.0.1' || url.hostname === 'localhost';
	if (url.protocol !== 'http:' || !loopback || url.username || url.password || url.pathname !== '/api/auth/callback' || url.search || url.hash) throw refuse;
	return url;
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

/** `GET /v1/auth/google/start?return=<local callback>&state=<local state>` → Google's consent screen. */
export async function start(env: Env, url: URL): Promise<Response> {
	const client = clientId(env);
	const returnTo = localReturn(url.searchParams.get('return'));
	const state = url.searchParams.get('state');
	if (!state || !STATE_RE.test(state)) throw new HttpError(400, 'Start sign-in with a state of 8 to 256 letters, digits, "-" or "_".');
	const nonce = newToken();
	const login: Login = { returnTo: returnTo.href, state, expiresAt: Date.now() + LOGIN_TTL };
	await putDoc(env.SHARES, loginKey(await hashToken(nonce)), login, null);
	const google = new URL(GOOGLE_AUTH);
	google.search = new URLSearchParams({
		client_id: client,
		redirect_uri: callbackUri(url.origin),
		response_type: 'code',
		scope: 'openid email profile',
		state: nonce,
		prompt: 'select_account',
	}).toString();
	return redirect(google.href);
}

async function googleProfile(env: Env, code: string, origin: string): Promise<GoogleProfile> {
	const token = await fetch(GOOGLE_TOKEN, {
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
	const info = await fetch(GOOGLE_USERINFO, { headers: { Authorization: `Bearer ${access_token}`, Accept: 'application/json' } });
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

/**
 * `GET /v1/auth/google/callback?code&state` from Google: signs the person in and sends the browser back to the local
 * cram with a one-time code (or `error`) and its own state.
 */
export async function callback(env: Env, url: URL): Promise<Response> {
	const nonce = url.searchParams.get('state');
	const login = nonce ? await takeOnce<Login>(env.SHARES, loginKey(await hashToken(nonce))) : null;
	if (!login || login.expiresAt < Date.now()) {
		return signInFailedPage(url.origin, 'This sign-in link expired or was already used. Go back to CRAM and choose Continue with Google again.');
	}
	const back = new URL(login.returnTo);
	back.searchParams.set('state', login.state);
	const fail = (error: string) => {
		back.searchParams.set('error', error);
		return redirect(back.href);
	};
	const denied = url.searchParams.get('error');
	if (denied) return fail(/^[a-z_]{1,64}$/.test(denied) ? denied : 'access_denied');
	const code = url.searchParams.get('code');
	if (!code) return fail('missing_code');

	let google: GoogleProfile;
	try {
		google = await googleProfile(env, code, url.origin);
	} catch (e) {
		console.error(e);
		return fail('google_failed');
	}
	if (!google.emailVerified) return fail('unverified_email');
	const user = await upsertGoogleUser(env.SHARES, google);
	const oneTime = newToken();
	const stored: OneTimeCode = { userId: user.id, expiresAt: Date.now() + CODE_TTL };
	await putDoc(env.SHARES, codeKey(await hashToken(oneTime)), stored, null);
	back.searchParams.set('code', oneTime);
	return redirect(back.href);
}

/** `POST /v1/auth/exchange { code }` → `{ token, user }`; a code works once, within 60 seconds. */
export async function exchange(request: Request, env: Env): Promise<Response> {
	const { code } = await readJson(request);
	if (typeof code !== 'string' || !code) throw new HttpError(400, 'Send the sign-in code as { code }.');
	const taken = await takeOnce<OneTimeCode>(env.SHARES, codeKey(await hashToken(code)));
	if (!taken) throw new HttpError(400, 'That sign-in code was already used. Sign in again.');
	if (taken.expiresAt < Date.now()) throw new HttpError(400, 'That sign-in code expired. Sign in again.');
	const user = await getUser(env.SHARES, taken.userId);
	if (!user) throw new HttpError(400, 'That account no longer exists. Sign in again.');
	const token = newToken();
	const session: Session = { userId: user.id, createdAt: Date.now() };
	await putDoc(env.SHARES, sessionKey(await hashToken(token)), session, null);
	return json({ token, user: toMe(user, await friendCount(env.SHARES, user.id)) });
}

/** `POST /v1/auth/signout`: the session token stops working. */
export async function signout(request: Request, env: Env): Promise<Response> {
	const token = bearerToken(request);
	if (token) await env.SHARES.delete(sessionKey(await hashToken(token)));
	return noContent();
}

/** The signed-in person behind `Authorization: Bearer <session token>`. */
export async function sessionUser(request: Request, env: Env): Promise<User> {
	const token = bearerToken(request);
	if (!token) throw new HttpError(401, 'Sign in to CRAM first (Authorization: Bearer <session token>).');
	const session = await getDoc<Session>(env.SHARES, sessionKey(await hashToken(token)));
	const user = session ? await getUser(env.SHARES, session.value.userId) : null;
	if (!user) throw new HttpError(401, 'This session ended. Sign in again.');
	return user;
}
