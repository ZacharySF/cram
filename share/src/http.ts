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

/** The `CF-Connecting-IP` budget behind `WRITE_LIMIT` (20 / 60 s), shared by shares and accounts. */
export async function limitWrites(request: Request, env: Env, message: string): Promise<void> {
	const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
	const { success } = await env.WRITE_LIMIT.limit({ key: ip });
	if (!success) throw new HttpError(429, message, { 'Retry-After': '60' });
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
