/**
 * Where two painted frames first differ, as an index into them, or -1 when they are the same; frames of different
 * lengths differ where the shorter one ends. Tests compare frames with this, not assert.deepEqual, which builds a diff
 * of every value when two differ (scripts/check-frame-asserts.mjs).
 */
export function firstDifference(a: ArrayLike<number>, b: ArrayLike<number>): number {
	const n = Math.min(a.length, b.length);
	for (let i = 0; i < n; i++) if (a[i] !== b[i]) return i;
	return a.length === b.length ? -1 : n;
}
