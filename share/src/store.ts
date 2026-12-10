// R2 layout: `shares/<id>/meta.json` and `shares/<id>/<revision>.cram`; the last 5 revisions are kept.

import type { Exam, Manifest } from './bundle';
import { HttpError } from './http';

export const KEPT_REVISIONS = 5;

export interface LiveMeta {
	revision: number;
	/** Epoch ms of the latest revision. */
	updatedAt: number;
	tokenHash: string;
	manifest: Manifest;
	/** Size of the latest revision's bundle. */
	bytes: number;
	/** Borrowed from course.json for the share page; not part of the API. */
	exam: Exam | null;
	/** The latest revision holds ready-made placement probes, as this service read the archive (absent: no). */
	probes?: boolean;
}

/** What's left after DELETE: enough to say "removed" (410) instead of "never existed" (404). */
export interface RemovedMeta {
	removedAt: number;
	tokenHash: string;
}

export type Meta = LiveMeta | RemovedMeta;

export const isRemoved = (m: Meta): m is RemovedMeta => 'removedAt' in m;

const prefix = (id: string) => `shares/${id}/`;
const metaKey = (id: string) => `${prefix(id)}meta.json`;
export const bundleKey = (id: string, revision: number) => `${prefix(id)}${revision}.cram`;

export interface Stored {
	meta: Meta;
	etag: string;
}

export async function getMeta(bucket: R2Bucket, id: string): Promise<Stored | null> {
	const obj = await bucket.get(metaKey(id));
	if (!obj) return null;
	return { meta: await obj.json<Meta>(), etag: obj.etag };
}

export async function shareExists(bucket: R2Bucket, id: string): Promise<boolean> {
	return (await bucket.head(metaKey(id))) !== null;
}

const CONFLICT = 'Someone published this share at the same moment. Try again.';
const ABSENT = () => new Headers({ 'If-None-Match': '*' });

/**
 * Writes `meta.json` only if it still has `etag` (or doesn't exist yet when `etag` is null), so two publishers can't
 * both claim the same revision.
 */
export async function putMeta(bucket: R2Bucket, id: string, meta: Meta, etag: string | null): Promise<void> {
	const written = await bucket.put(metaKey(id), JSON.stringify(meta), {
		onlyIf: etag === null ? ABSENT() : { etagMatches: etag },
		httpMetadata: { contentType: 'application/json' },
	});
	if (written === null) throw new HttpError(409, CONFLICT);
}

/** Stores a revision's bundle, refusing to overwrite one a concurrent publisher already wrote. */
export async function putBundle(bucket: R2Bucket, id: string, revision: number, body: Uint8Array): Promise<void> {
	const written = await bucket.put(bundleKey(id, revision), body, {
		onlyIf: ABSENT(),
		httpMetadata: { contentType: 'application/zip' },
	});
	if (written === null) throw new HttpError(409, CONFLICT);
}

/** Every `<revision>.cram` stored for a share, newest first. */
async function listRevisions(bucket: R2Bucket, id: string): Promise<number[]> {
	const revisions: number[] = [];
	let cursor: string | undefined;
	do {
		const page = await bucket.list({ prefix: prefix(id), cursor });
		for (const obj of page.objects) {
			const m = /\/(\d+)\.cram$/.exec(obj.key);
			if (m) revisions.push(Number(m[1]));
		}
		cursor = page.truncated ? page.cursor : undefined;
	} while (cursor);
	return revisions.sort((a, b) => b - a);
}

/** Deletes revisions older than the last `KEPT_REVISIONS` before `latest` (inclusive). */
export async function pruneRevisions(bucket: R2Bucket, id: string, latest: number): Promise<void> {
	const old = (await listRevisions(bucket, id)).filter((r) => r <= latest - KEPT_REVISIONS);
	if (old.length) await bucket.delete(old.map((r) => bundleKey(id, r)));
}

export async function deleteRevisions(bucket: R2Bucket, id: string): Promise<void> {
	const all = await listRevisions(bucket, id);
	if (all.length) await bucket.delete(all.map((r) => bundleKey(id, r)));
}
