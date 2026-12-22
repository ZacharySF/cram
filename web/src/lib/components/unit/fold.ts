/** Whether a folded section of the unit page (its goals, its cards) starts open: only if this device kept it open. */
export function foldOpen(stored: string | null): boolean {
	return stored === 'open';
}

// ── the parts of a unit's notes: open unless this device folded them, kept the same way as the goals and the cards ──

/** What reads and keeps a fold: localStorage on the page, a stand-in under test. */
type Keep = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Where this device keeps a part of a unit's notes folded: one key per unit and part (the part's anchor, `notes-2-…`). */
export function partKey(unitId: string, part: string): string {
	return `cram.unit.part.${unitId}.${part}`;
}

/** Whether a part of the notes starts open: unless this device folded it (the goals and the cards start the other way). */
export function partOpen(stored: string | null): boolean {
	return stored !== 'folded';
}

/** Keeps a part's fold on this device: folded is written down; open, the default, leaves no key behind. */
export function keepPart(keep: Keep, key: string, open: boolean): void {
	if (open) keep.removeItem(key);
	else keep.setItem(key, 'folded');
}

/** Of a unit's parts (their anchors), those this device keeps folded. */
export function foldedParts(keep: Pick<Keep, 'getItem'>, unitId: string, parts: readonly string[]): Set<string> {
	return new Set(parts.filter((p) => !partOpen(keep.getItem(partKey(unitId, p)))));
}

/**
 * The folded part a jump opens before it lands: the place it goes to (an id, or the address's hash, `#…` and
 * percent-encoded) when that is one of the `folded` parts; `null` otherwise (an open part, the notes, the cards).
 */
export function jumpOpens(place: string, folded: ReadonlySet<string>): string | null {
	let id = place.startsWith('#') ? place.slice(1) : place;
	try {
		id = decodeURIComponent(id);
	} catch {
		return null;
	}
	return folded.has(id) ? id : null;
}
