/**
 * A review card turning over (FlipCard.svelte): the question on the front, the answer on the back. Revealing turns it
 * over (`turn`), or, with motion reduced, swaps the sides in place (`swap`); it never turns back, the next card just
 * arrives front-up.
 */
export type Face = 'front' | 'back';
export interface Side {
	/** which card this is: another one arrives as it lies, without moving */
	card: string;
	face: Face;
	/** moving to `face` right now */
	turn: 'turn' | 'swap' | null;
}

/** How long turning over takes, in ms; the swap under reduced motion is a short cross-fade. */
export const FLIP_MS = 460;
export const SWAP_MS = 160;

/** The side of `card` that faces up once `revealed` is as given, coming from `prev`. */
export function sideFor(prev: Side | null, card: string, revealed: boolean, still: boolean): Side {
	const face: Face = revealed ? 'back' : 'front';
	if (prev?.card !== card) return { card, face, turn: null };
	if (prev.face === face) return prev;
	if (face === 'front') return { card, face, turn: null };
	return { card, face, turn: still ? 'swap' : 'turn' };
}

/** The turn is over. */
export function settle(side: Side): Side {
	return side.turn ? { ...side, turn: null } : side;
}

/**
 * When the card's height moves from the front's to the back's during a turn: a taller back grows the card in the first
 * half, while the shorter front is still the side in view, and a shorter back shrinks it in the second half, once the
 * back is in view, so the side showing always fits.
 */
export function heightTiming(from: number, to: number, ms = FLIP_MS): { delay: number; duration: number } {
	if (from === to) return { delay: 0, duration: 0 };
	return { delay: to > from ? 0 : ms / 2, duration: ms / 2 };
}
