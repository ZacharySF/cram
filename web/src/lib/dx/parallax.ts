/**
 * The parallax background's motion (Parallax.svelte), kept pure so it can be tested. A layer's `depth` (0–1) is how
 * near it is: 1 moves the full `max` CSS px, 0 stays put. Offsets come back with `+ 0` so a still layer is never -0.
 */

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Where the pointer at (`x`, `y`) in a `width` × `height` window puts a layer: nothing with the pointer in the
 * middle, `max · depth` away from the pointer at an edge, held there past it.
 */
export function parallaxOffset(x: number, y: number, width: number, height: number, depth: number, max: number): { dx: number; dy: number } {
	if (width <= 0 || height <= 0) return { dx: 0, dy: 0 };
	const nx = clamp((x - width / 2) / (width / 2), -1, 1);
	const ny = clamp((y - height / 2) / (height / 2), -1, 1);
	return { dx: -nx * max * depth + 0, dy: -ny * max * depth + 0 };
}

/**
 * How far scrolling lifts a layer: nothing at the top, `max · depth` at the bottom of a `range` px scroll (its
 * scrollHeight less its clientHeight). Bounded, so a long page never carries a layer off its edge.
 */
export function scrollOffset(top: number, range: number, depth: number, max: number): number {
	if (range <= 0) return 0;
	return -clamp(top / range, 0, 1) * max * depth + 0;
}

/** One frame of easing: `rate` of the way from `from` to `to`, landing on `to` once within a twentieth of a px. */
export function approach(from: number, to: number, rate: number): number {
	const gap = to - from;
	return Math.abs(gap) < 0.05 ? to : from + gap * rate;
}
