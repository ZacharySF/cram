// R2 layout: `shares/<id>/meta.json` and `shares/<id>/<revision>.cram`, or `shares/<id>/upload-<upload>.cram` for a
// revision uploaded in parts (R2 can't rename an object); the last 5 revisions are kept.

import type { ByteSource, Exam, Manifest } from './bundle';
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
	/** Revisions uploaded in parts → the key they were put together under (absent: none of the kept ones). */
	keys?: Record<string, string>;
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
/** Where an upload in parts for share `id` is put together. */
export const uploadedKey = (id: string, upload: string) => `${prefix(id)}upload-${upload}.cram`;
/** Where a revision's bundle is. */
export const revisionKey = (meta: LiveMeta, id: string, revision: number) => meta.keys?.[revision] ?? bundleKey(id, revision);

/** `keys` for a meta whose latest revision is `latest` (stored at `key` when uploaded in parts): only kept revisions. */
export function keptKeys(keys: Record<string, string> | undefined, latest: number, key: string | null): Record<string, string> | undefined {
	const kept = Object.entries(keys ?? {}).filter(([r]) => Number(r) > latest - KEPT_REVISIONS);
	if (key) kept.push([String(latest), key]);
	return kept.length ? Object.fromEntries(kept) : undefined;
}

/** An object in the bucket, read a range at a time. */
export function objectSource(bucket: R2Bucket, key: string, size: number): ByteSource {
	return {
		size,
		async read(offset, length) {
			const obj = await bucket.get(key, { range: { offset, length } });
			if (!obj) throw new Error(`${key} vanished while it was being read`);
			return new Uint8Array(await obj.arrayBuffer());
		},
	};
}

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

/**
 * Deletes revisions older than the last `KEPT_REVISIONS` before `latest` (inclusive); `keys` are the revisions
 * uploaded in parts as the meta before `latest` listed them.
 */
export async function pruneRevisions(bucket: R2Bucket, id: string, latest: number, keys: Record<string, string> = {}): Promise<void> {
	const old = (await listRevisions(bucket, id)).filter((r) => r <= latest - KEPT_REVISIONS).map((r) => bundleKey(id, r));
	old.push(...Object.entries(keys).filter(([r]) => Number(r) <= latest - KEPT_REVISIONS).map(([, key]) => key));
	if (old.length) await bucket.delete(old);
}

/** Every bundle stored for a share, whichever way it was uploaded (meta.json stays). */
export async function deleteRevisions(bucket: R2Bucket, id: string): Promise<void> {
	const all: string[] = [];
	let cursor: string | undefined;
	do {
		const page = await bucket.list({ prefix: prefix(id), cursor });
		all.push(...page.objects.map((o) => o.key).filter((k) => k !== metaKey(id)));
		cursor = page.truncated ? page.cursor : undefined;
	} while (cursor);
	if (all.length) await bucket.delete(all);
}
