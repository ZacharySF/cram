// Uploads in parts (docs/sharing.md § Share service): a bundle too big for one request (Cloudflare refuses bodies
// over 100 MB) goes up as an R2 multipart upload through the Worker. Start (counted against the upload limit like a
// create or update, and with the edit token for a new revision), send parts 1…n of exactly `MAX_PART_BYTES` but the
// last, complete; or abort. Parts, completing and aborting need the upload's own token. Upload records live at
// `uploads/<upload>.json` for a day.

import { MAX_BUNDLE_BYTES, MAX_PART_BYTES, readBundle, tooBig } from './bundle';
import { bearerToken, HttpError, json, limitUploads, methodNotAllowed, noContent, readJson } from './http';
import { hashToken, newId, newToken, normalizeId, tokenMatches } from './ids';
import { firstRevision, liveShare, NOT_FOUND, nextRevision, readBody, requireToken, TOO_MANY_UPLOADS } from './shares';
import { objectSource, shareExists, uploadedKey } from './store';

/** Every answer on these routes carries it, so CRAM tells "no such upload" from a service without uploads (404). */
const UPLOADS_HEADER = 'X-Cram-Uploads';
/** An upload not completed within a day is forgotten (r2-lifecycle.json deletes the record). */
export const UPLOAD_TTL_MS = 24 * 60 * 60 * 1000;

interface Upload {
	/** R2's multipart upload id. */
	r2: string;
	/** Where the bundle is put together. */
	key: string;
	/** The share it becomes (a new one), or becomes a revision of. */
	share: string;
	isNew: boolean;
	/** The bundle's size, as declared when starting. */
	bytes: number;
	tokenHash: string;
	createdAt: number;
}

const recordKey = (upload: string) => `uploads/${upload}.json`;
const parts = (bytes: number) => Math.ceil(bytes / MAX_PART_BYTES);
const GONE = 'There is no such upload (it finished, was aborted, or ran out of time). Start again.';

async function start(request: Request, env: Env): Promise<Response> {
	await limitUploads(request, env, TOO_MANY_UPLOADS);
	const body = await readJson(request);
	const bytes = body.bytes;
	if (typeof bytes !== 'number' || !Number.isSafeInteger(bytes) || bytes < 1) throw new HttpError(400, 'Say how big the bundle is: {"bytes": <size>}.');
	if (bytes > MAX_BUNDLE_BYTES) throw tooBig();
	let share: string;
	if (body.share === undefined) {
		share = newId();
		while (await shareExists(env.SHARES, share)) share = newId();
	} else {
		const id = typeof body.share === 'string' ? normalizeId(body.share) : null;
		if (!id) throw new HttpError(404, NOT_FOUND);
		await requireToken(request, (await liveShare(env, id)).meta.tokenHash);
		share = id;
	}
	const upload = newId();
	const key = uploadedKey(share, upload);
	const multipart = await env.SHARES.createMultipartUpload(key, { httpMetadata: { contentType: 'application/zip' } });
	const token = newToken();
	const record: Upload = { r2: multipart.uploadId, key, share, isNew: body.share === undefined, bytes, tokenHash: await hashToken(token), createdAt: Date.now() };
	await env.SHARES.put(recordKey(upload), JSON.stringify(record), { httpMetadata: { contentType: 'application/json' } });
	return json({ upload, token, partBytes: MAX_PART_BYTES, parts: parts(bytes) }, 201);
}

/** The upload, for the holder of its token; one past its time is aborted and forgotten. */
async function claimed(request: Request, env: Env, upload: string): Promise<Upload> {
	const obj = await env.SHARES.get(recordKey(upload));
	if (!obj) throw new HttpError(404, GONE);
	const record = await obj.json<Upload>();
	const token = bearerToken(request);
	if (!token || !(await tokenMatches(token, record.tokenHash))) throw new HttpError(401, 'This needs the upload\'s token (Authorization: Bearer <token>).');
	if (Date.now() - record.createdAt > UPLOAD_TTL_MS) {
		await forget(env, upload, record);
		throw new HttpError(404, GONE);
	}
	return record;
}

async function forget(env: Env, upload: string, record: Upload): Promise<void> {
	try {
		await env.SHARES.resumeMultipartUpload(record.key, record.r2).abort();
	} catch {
		// completed or aborted already
	}
	await env.SHARES.delete(recordKey(upload));
}

async function part(request: Request, env: Env, upload: string, n: number): Promise<Response> {
	const record = await claimed(request, env, upload);
	const count = parts(record.bytes);
	if (n < 1 || n > count) throw new HttpError(400, `This upload has parts 1 to ${count}.`);
	const expected = n < count ? MAX_PART_BYTES : record.bytes - (count - 1) * MAX_PART_BYTES;
	const wrongSize = () => new HttpError(400, `Part ${n} must be ${expected} bytes.`);
	const body = await readBody(request, expected, wrongSize);
	if (body.byteLength !== expected) throw wrongSize();
	const uploaded = await env.SHARES.resumeMultipartUpload(record.key, record.r2).uploadPart(n, body);
	return json({ part: n, etag: uploaded.etag });
}

/** Puts the parts together, checks the result is the bundle announced, and publishes it like a one-request upload. */
async function complete(request: Request, env: Env, upload: string, origin: string): Promise<Response> {
	const record = await claimed(request, env, upload);
	const count = parts(record.bytes);
	const sent = (await readJson(request)).parts;
	const listed =
		Array.isArray(sent) &&
		sent.length === count &&
		sent.every((p, i) => typeof p === 'object' && p !== null && p.part === i + 1 && typeof p.etag === 'string');
	if (!listed) throw new HttpError(400, `List all ${count} parts in order: {"parts": [{"part": 1, "etag": "…"}, …]}.`);
	let size: number;
	try {
		const obj = await env.SHARES.resumeMultipartUpload(record.key, record.r2).complete(
			(sent as { part: number; etag: string }[]).map((p) => ({ partNumber: p.part, etag: p.etag })),
		);
		size = obj.size;
	} catch {
		throw new HttpError(400, 'The parts sent don\'t make up this upload. Send the missing ones, or start again.');
	}
	try {
		if (size !== record.bytes) throw new HttpError(400, `The parts add up to ${size} bytes, not the ${record.bytes} the upload started with.`);
		const info = await readBundle(objectSource(env.SHARES, record.key, size));
		if (record.isNew) return await firstRevision(env, record.share, info, size, record.key, origin);
		return await nextRevision(env, record.share, await liveShare(env, record.share), info, size, record.key, origin);
	} catch (e) {
		await env.SHARES.delete(record.key);
		throw e;
	} finally {
		await env.SHARES.delete(recordKey(upload));
	}
}

async function route(request: Request, env: Env, origin: string, path: string): Promise<Response> {
	const { method } = request;
	if (path === '/v1/uploads') {
		if (method !== 'POST') methodNotAllowed('POST');
		return start(request, env);
	}
	const m = /^\/v1\/uploads\/([0-9a-z]+)(?:\/(\d+|complete))?$/i.exec(path);
	if (!m) throw new HttpError(404, GONE);
	const upload = m[1].toLowerCase();
	if (m[2] === undefined) {
		if (method !== 'DELETE') methodNotAllowed('DELETE');
		await forget(env, upload, await claimed(request, env, upload));
		return noContent();
	}
	if (m[2] === 'complete') {
		if (method !== 'POST') methodNotAllowed('POST');
		return complete(request, env, upload, origin);
	}
	if (method !== 'PUT') methodNotAllowed('PUT');
	return part(request, env, upload, Number(m[2]));
}

export async function uploads(request: Request, env: Env, origin: string, path: string): Promise<Response> {
	try {
		const res = await route(request, env, origin, path);
		res.headers.set(UPLOADS_HEADER, '1');
		return res;
	} catch (e) {
		if (e instanceof HttpError) throw new HttpError(e.status, e.message, { ...e.headers, [UPLOADS_HEADER]: '1' });
		throw e;
	}
}
