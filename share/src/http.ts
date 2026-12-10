// Responses: JSON errors as `{ message }`, open CORS for reads.

export class HttpError extends Error {
	constructor(
		readonly status: number,
		message: string,
		readonly headers: Record<string, string> = {},
	) {
		super(message);
	}
}

/** Reads are open to any origin; writes come server-to-server from the local `cram`. */
export const CORS_READ: Record<string, string> = {
	'Access-Control-Allow-Origin': '*',
	'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
	'Access-Control-Expose-Headers': 'Content-Disposition, X-Cram-Revision',
	'Access-Control-Max-Age': '86400',
};

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...CORS_READ, ...headers },
	});
}

export const noContent = () => new Response(null, { status: 204, headers: CORS_READ });

export function methodNotAllowed(allow: string): never {
	throw new HttpError(405, `This address accepts ${allow}.`, { Allow: allow });
}

/** A redirect for the browser, never cached and without leaking the URL it came from. */
export function redirect(location: string): Response {
	return new Response(null, { status: 302, headers: { Location: location, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
}

/**
 * Who a request counts against: the IPv4 address, or the /64 an IPv6 address is in (one household or phone hands
 * out many addresses from one /64, so per-address limits on IPv6 count for nothing).
 */
export function clientKey(request: Request): string {
	const ip = (request.headers.get('CF-Connecting-IP') ?? '').trim();
	if (!ip.includes(':')) return ip || 'unknown';
	const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
	if (mapped) return mapped[1];
	const [head, tail = ''] = ip.toLowerCase().split('::');
	const left = head ? head.split(':') : [];
	const right = ip.includes('::') && tail ? tail.split(':') : [];
	const groups = ip.includes('::') ? [...left, ...Array<string>(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right] : left;
	return `${groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':')}::/64`;
}

async function limit(binding: RateLimit, key: string, message: string): Promise<void> {
	const { success } = await binding.limit({ key });
	if (!success) throw new HttpError(429, message, { 'Retry-After': '60' });
}

/** `UPLOAD_LIMIT`: creating and updating shares, per address (or IPv6 /64). */
export const limitUploads = (request: Request, env: Env, message: string) => limit(env.UPLOAD_LIMIT, clientKey(request), message);

/** `SIGNIN_LIMIT`: starting a sign-in and typing a code on /link, per address (or IPv6 /64). */
export const limitSignIns = (request: Request, env: Env, message: string) => limit(env.SIGNIN_LIMIT, clientKey(request), message);

/** `POLL_LIMIT`: the local CRAM asking whether a sign-in finished, per address (or IPv6 /64). */
export const limitPolls = (request: Request, env: Env, message: string) => limit(env.POLL_LIMIT, clientKey(request), message);

/** `ACCOUNT_LIMIT`: account writes, counted per account and per address (or IPv6 /64), each its own budget. */
export async function limitAccountWrites(request: Request, env: Env, userId: string, message: string): Promise<void> {
	await limit(env.ACCOUNT_LIMIT, `user:${userId}`, message);
	await limit(env.ACCOUNT_LIMIT, `ip:${clientKey(request)}`, message);
}

export function bearerToken(request: Request): string | null {
	return /^Bearer\s+(\S+)$/i.exec(request.headers.get('Authorization') ?? '')?.[1] ?? null;
}

const MAX_JSON_BYTES = 16 * 1024;

/** A JSON object body (at most 16 KB). */
export async function readJson(request: Request): Promise<Record<string, unknown>> {
	const text = await request.text();
	if (text.length > MAX_JSON_BYTES) throw new HttpError(413, 'That request body is too large.');
	let body: unknown;
	try {
		body = JSON.parse(text);
	} catch {
		throw new HttpError(400, 'Send a JSON object as the request body.');
	}
	if (typeof body !== 'object' || body === null || Array.isArray(body)) throw new HttpError(400, 'Send a JSON object as the request body.');
	return body as Record<string, unknown>;
}
