/**
 * The left edge over a full-screen dock, where the sidebar waits: a faint accent strip shows it is there at any
 * distance (`EDGE_BASE`), and from `EDGE_REACH` px away it brightens and swells smoothly as the pointer comes closer,
 * full at the edge, where the sidebar slides out.
 */

/** How far from the edge (px) the strip starts to react. */
export const EDGE_REACH = 240;
/** The strip's strength with the pointer far away: faint, never gone. */
export const EDGE_BASE = 0.2;

/**
 * The edge's strength, `EDGE_BASE` to 1, for a pointer `x` px from the left edge: the baseline at `EDGE_REACH` and
 * beyond (or with no pointer), rising on a smoothstep to 1 at the edge, so it eases in and out with no jumps.
 */
export function edgeGlow(x: number): number {
	if (Number.isNaN(x)) return EDGE_BASE;
	const t = 1 - Math.min(1, Math.max(0, x / EDGE_REACH));
	return EDGE_BASE + (1 - EDGE_BASE) * t * t * (3 - 2 * t);
}
