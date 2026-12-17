/**
 * Ticking chats in All chats to delete many at once. The list is a tree in display order (each chat, then its
 * branches under it, one `depth` deeper). Deleting a chat deletes every branch under it, so a branch under a ticked
 * chat shows ticked too (`covered`) and can't be clicked on its own; the picked set only ever holds the chats you
 * ticked that no other ticked chat covers, which are also the ones to delete, one call each.
 */

export type ListRow = { id: string; depth: number };
export type Ticks = { picked: Set<string>; anchor: string | null };

/** The rows under the row at `i` (its branches, and theirs): the ones after it, deeper than it. */
function under(rows: readonly ListRow[], i: number): number {
	let n = 0;
	while (rows[i + n + 1] && rows[i + n + 1].depth > rows[i].depth) n++;
	return n;
}

/** The ids covered by a picked row (rows under it), each once. */
function coveredBy(rows: readonly ListRow[], picked: ReadonlySet<string>): Set<string> {
	const out = new Set<string>();
	for (let i = 0; i < rows.length; i++) {
		if (!picked.has(rows[i].id) || out.has(rows[i].id)) continue;
		const n = under(rows, i);
		for (let k = 1; k <= n; k++) out.add(rows[i + k].id);
	}
	return out;
}

/** The picks worth keeping: on chats still listed, and not covered by another pick (after a delete, after a tick). */
export function kept(rows: readonly ListRow[], picked: ReadonlySet<string>): Set<string> {
	const covered = coveredBy(rows, picked);
	return new Set(rows.filter((r) => picked.has(r.id) && !covered.has(r.id)).map((r) => r.id));
}

/** How a row shows: ticked by you, ticked because a ticked chat above it goes (and locked), or not. */
export function isTicked(rows: readonly ListRow[], picked: ReadonlySet<string>, id: string): 'picked' | 'covered' | 'no' {
	if (coveredBy(rows, picked).has(id)) return 'covered';
	return picked.has(id) ? 'picked' : 'no';
}

/**
 * A click on a row's tick: flips it, and it becomes the anchor. With `range` (shift) every row from the anchor to it
 * takes the clicked row's new state. A covered row doesn't change (the same `Ticks` come back).
 */
export function tick(picked: ReadonlySet<string>, rows: readonly ListRow[], id: string, anchor: string | null, range: boolean): Ticks {
	if (coveredBy(rows, picked).has(id)) return { picked: new Set(picked), anchor };
	const on = !picked.has(id);
	const next = new Set(picked);
	const to = rows.findIndex((r) => r.id === id);
	const from = range && anchor !== null ? rows.findIndex((r) => r.id === anchor) : -1;
	const span = from < 0 ? [rows[to]] : rows.slice(Math.min(from, to), Math.max(from, to) + 1);
	for (const r of span) {
		if (on) next.add(r.id);
		else next.delete(r.id);
	}
	return { picked: kept(rows, next), anchor: id };
}

/** Every chat: the top-level ones, their branches coming along. */
export function selectAll(rows: readonly ListRow[]): Set<string> {
	return kept(rows, new Set(rows.map((r) => r.id)));
}

/** What a delete of the picked chats does: the chats to delete (one call each, list order), how many go in all, and how many of those are branches you didn't tick. */
export function deletion(rows: readonly ListRow[], picked: ReadonlySet<string>): { ids: string[]; chats: number; branches: number } {
	const ids = [...kept(rows, picked)];
	const branches = coveredBy(rows, picked).size;
	return { ids, chats: ids.length + branches, branches };
}
