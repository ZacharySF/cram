// Small JSON documents in R2 for accounts (`accounts/…`), changed with conditional writes so concurrent edits retry
// instead of overwriting each other.

import { HttpError } from './http';

export interface Doc<T> {
	value: T;
	etag: string;
}

export async function getDoc<T>(bucket: R2Bucket, key: string): Promise<Doc<T> | null> {
	const obj = await bucket.get(key);
	return obj ? { value: await obj.json<T>(), etag: obj.etag } : null;
}

/** Writes `value` only if the document still has `etag` (absent when `etag` is null); false when it moved on. */
export async function putDoc(bucket: R2Bucket, key: string, value: unknown, etag: string | null): Promise<boolean> {
	const written = await bucket.put(key, JSON.stringify(value), {
		onlyIf: etag === null ? new Headers({ 'If-None-Match': '*' }) : { etagMatches: etag },
		httpMetadata: { contentType: 'application/json' },
	});
	return written !== null;
}

const ATTEMPTS = 5;

/**
 * Read-modify-write of one document: `change` gets the current value (or `empty()` when there is none) and returns the
 * new one, or `undefined` to leave it as it is. Retried from a fresh read when someone else wrote in between.
 */
export async function updateDoc<T>(bucket: R2Bucket, key: string, empty: () => T, change: (value: T) => T | undefined): Promise<T> {
	for (let i = 0; i < ATTEMPTS; i++) {
		const doc = await getDoc<T>(bucket, key);
		const next = change(doc ? doc.value : empty());
		if (next === undefined) return doc ? doc.value : empty();
		if (await putDoc(bucket, key, next, doc ? doc.etag : null)) return next;
	}
	throw new HttpError(409, 'Someone changed this at the same moment. Try again.');
}
