/**
 * How wide a unit page reads on this device: `wide` fills the room beside the sidebar and the dock (the default),
 * `narrow` keeps it to a centred column of readable line length. Saved with the look; anything else saved reads as wide.
 */
export type PageWidth = 'wide' | 'narrow';

export function pageWidth(saved: unknown): PageWidth {
	return saved === 'narrow' ? 'narrow' : 'wide';
}

/** The narrow column's width, in CSS pixels: a readable line of the notes, the maths and figures included. */
export const NARROW_COLUMN = 740;

/**
 * Where a unit page lists the parts of its notes on this device: `top`, a bar over the notes that stays on top (the
 * default), or `left`, a quiet list down the margin beside them. Saved with the look; anything else saved reads as top.
 */
export type PartsPlace = 'top' | 'left';

export function partsPlace(saved: unknown): PartsPlace {
	return saved === 'left' ? 'left' : 'top';
}

/** The list of parts on the left, in CSS pixels: its width, its gap to the notes, and the least margin outside it. */
export const SIDE_LIST = { width: 176, gap: 40, edge: 28 } as const;

/** The most a unit page pads its right side with (less on a smaller room). */
const PAGE_PAD = 44;

/**
 * Whether a unit page `room` pixels wide has room for its parts on the left; without it they sit on top. Narrow, the
 * list lives in the empty margin and never moves the centred column, so one margin must hold it. Wide, the page gives
 * the list a slim column of its own, as long as the notes still read at least as wide as the narrow column.
 */
export function sideFits(room: number, width: PageWidth): boolean {
	const { width: list, gap, edge } = SIDE_LIST;
	if (width === 'narrow') return (room - NARROW_COLUMN) / 2 >= list + gap + edge;
	return room - (edge + list + gap) - PAGE_PAD >= NARROW_COLUMN;
}
