// What creating and updating a share have in common, in one request or as an upload in parts (src/uploads.ts).

import type { BundleInfo } from './bundle';
import { bearerToken, HttpError, json } from './http';
import { hashToken, newToken, tokenMatches } from './ids';
import { getMeta, isRemoved, keptKeys, pruneRevisions, putMeta, type LiveMeta, type Stored } from './store';

export const NOT_FOUND = 'There is no share with that id.';
const REMOVED = 'This share was removed by the person who published it.';
export const TOO_MANY_UPLOADS = 'Too many uploads from this address. Wait a minute and try again.';

const shareUrl = (origin: string, id: string) => `${origin}/s/${id}`;

export async function requireToken(request: Request, tokenHash: string): Promise<void> {
	const token = bearerToken(request);
	if (!token) throw new HttpError(401, 'This needs the share\'s edit token (Authorization: Bearer <token>).');
	if (!(await tokenMatches(token, tokenHash))) throw new HttpError(401, 'That edit token doesn\'t match this share.');
}

/** A share that exists and wasn't removed. */
export async function liveShare(env: Env, id: string): Promise<Stored & { meta: LiveMeta }> {
	const stored = await getMeta(env.SHARES, id);
	if (!stored) throw new HttpError(404, NOT_FOUND);
	if (isRemoved(stored.meta)) throw new HttpError(410, REMOVED);
	return stored as Stored & { meta: LiveMeta };
}

/**
 * Reads the request body, at most `limit` bytes (refused before or while it arrives with `tooBig`): a whole bundle
 * up to `MAX_PART_BYTES`, or one part of an upload.
 */
export async function readBody(request: Request, limit: number, tooBig: () => HttpError): Promise<Uint8Array> {
	const declared = Number(request.headers.get('Content-Length') ?? NaN);
	if (declared > limit) throw tooBig();
	if (!request.body) throw new HttpError(400, 'Send the bytes as the request body.');
	const chunks: Uint8Array[] = [];
	let total = 0;
	const reader = request.body.getReader();
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		total += value.byteLength;
		if (total > limit) {
			await reader.cancel();
			throw tooBig();
		}
		chunks.push(value);
	}
	if (total === 0) throw new HttpError(400, 'Send the bytes as the request body.');
	const body = new Uint8Array(total);
	let at = 0;
	for (const c of chunks) {
		body.set(c, at);
		at += c.byteLength;
	}
	return body;
}

/** A new share whose revision 1 is already stored: at `<id>/1.cram`, or at `key` when it was uploaded in parts. */
export async function firstRevision(env: Env, id: string, info: BundleInfo, bytes: number, key: string | null, origin: string): Promise<Response> {
	const editToken = newToken();
	const { manifest, exam, probes } = info;
	const meta: LiveMeta = { revision: 1, updatedAt: Date.now(), tokenHash: await hashToken(editToken), manifest, bytes, exam, probes, keys: keptKeys(undefined, 1, key) };
	await putMeta(env.SHARES, id, meta, null);
	return json({ id, revision: 1, editToken, url: shareUrl(origin, id) }, 201);
}

/**
 * Makes the revision after `live` the latest: its bundle is already stored at `<id>/<revision>.cram`, or at `key`
 * when it was uploaded in parts. The caller deletes that bundle when this throws.
 */
export async function nextRevision(env: Env, id: string, live: Stored & { meta: LiveMeta }, info: BundleInfo, bytes: number, key: string | null, origin: string): Promise<Response> {
	const { meta, etag } = live;
	const { manifest, exam, probes } = info;
	const revision = meta.revision + 1;
	// Conditional: of two publishers racing for the same revision, the second gets a 409.
	await putMeta(env.SHARES, id, { ...meta, revision, updatedAt: Date.now(), manifest, bytes, exam, probes, keys: keptKeys(meta.keys, revision, key) }, etag);
	await pruneRevisions(env.SHARES, id, revision, meta.keys);
	return json({ id, revision, url: shareUrl(origin, id) });
}
