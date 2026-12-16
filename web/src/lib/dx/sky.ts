/**
 * The night sky behind every page (Sky.svelte), kept pure so it can be tested: where its stars fall, how bright they
 * are and what they're tinted, and the two faint glows (the main colour from the top left, the chat colour from the
 * bottom right). Positions are CSS px from the window's top left.
 *
 * Everything is drawn in the app's dither: the glows are sparse dots wherever their strength beats `dust`, and so are
 * the bright stars' halos; the stars themselves are single square points.
 *
 * Stars are placed per `SKY_CELL`-px cell, each cell from its own seeded random stream: none to three stars at random
 * spots, so the sky is irregular rather than a lattice, the same every time, and a resize only adds or drops whole
 * cells at the edges (a star never jumps).
 */

/** A star: centre (`x`, `y`) in CSS px, brightness `a` (0–1), `tint` 0 ink, 1 the main colour, 2 the
 * chat colour, and `halo` the radius of its soft glow (0 for none; only the few bright ones have one). */
export type Star = { x: number; y: number; a: number; tint: 0 | 1 | 2; halo: number };

/** CSS px per placement cell. */
export const SKY_CELL = 80;

/** The sky everyone sees unless a caller picks another. */
export const SKY_SEED = 0x5eed;

/**
 * The grid the sky is painted on for a canvas of `W` × `H` device pixels at screen scale `ratio`: each dot is `k`
 * whole device pixels square (the scale rounded, at least 1) and the grid is `w` × `h` dots, just covering the canvas.
 * Stretching one-CSS-pixel dots by a fractional scale would mix 1- and 2-pixel dots into stripes and blotches.
 */
export function dotGrid(W: number, H: number, ratio: number): { k: number; w: number; h: number } {
	const k = Math.max(1, Math.round(ratio));
	return { k, w: Math.ceil(W / k), h: Math.ceil(H / k) };
}

/** The chance a cell holds 0, 1, 2 or 3 stars (about one star per cell: ~160 per megapixel). */
const COUNTS = [0.35, 0.35, 0.2, 0.1];
/** The share of stars that are bright and haloed. */
const BRIGHT = 0.025;

/** A small fast PRNG (mulberry32): a stream of floats in [0, 1) from a 32-bit seed. */
function rng(seed: number): () => number {
	let s = seed >>> 0;
	return () => {
		s = (s + 0x6d2b79f5) >>> 0;
		let t = s;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** One seed per cell, so every cell's stars are its own. */
function cellSeed(seed: number, i: number, j: number): number {
	let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b);
	h = Math.imul(h ^ (i + 0x632be5ab), 0xc2b2ae35);
	h = Math.imul(h ^ (j + 0x27d4eb2f), 0x165667b1);
	return (h ^ (h >>> 16)) >>> 0;
}

/** Every star in a `width` × `height` window. */
export function stars(width: number, height: number, seed = SKY_SEED): Star[] {
	const out: Star[] = [];
	for (let j = 0; j * SKY_CELL < height; j++)
		for (let i = 0; i * SKY_CELL < width; i++) {
			const next = rng(cellSeed(seed, i, j));
			let roll = next();
			let n = 0;
			while (n < COUNTS.length - 1 && roll >= COUNTS[n]) roll -= COUNTS[n++];
			for (let k = 0; k < n; k++) {
				const x = (i + next()) * SKY_CELL;
				const y = (j + next()) * SKY_CELL;
				const m = next();
				const u = next();
				const t = next();
				const tint = t < 0.72 ? 0 : t < 0.92 ? 1 : 2;
				// drawn from the stream whether or not the star is kept, so a cell's stars never depend on the window
				if (x >= width || y >= height) continue;
				if (m >= 1 - BRIGHT) out.push({ x, y, a: 0.75 + 0.25 * u, tint, halo: 4 + 4 * u });
				else out.push({ x, y, a: 0.22 + 0.6 * u ** 2.2, tint, halo: 0 });
			}
		}
	return out;
}

/**
 * The glows' dither threshold at a CSS pixel, 0 ≤ t < 1: hashed per pixel (white noise), so the sparse dust a faint
 * glow dithers into never repeats as a tile the way an 8×8 Bayer or 64×64 blue-noise matrix does at low densities.
 */
export function dust(x: number, y: number, seed = SKY_SEED): number {
	return cellSeed(seed ^ 0x2545f491, x, y) / 4294967296;
}

/** Each glow's centre as a share of the window and its spread as a share of the window's longer side. */
const GLOWS = [
	{ u: 0, v: -0.05, s: 0.28 },
	{ u: 1, v: 1.05, s: 0.24 }
] as const;

/**
 * The glows along each axis: glow `g` at (x, y) is `x[g][x] · y[g][y]` (a round Gaussian splits into a row and a
 * column), so painting a window costs one multiply per pixel.
 */
export function glowAxes(width: number, height: number): { x: Float32Array[]; y: Float32Array[] } {
	const side = Math.max(width, height);
	const axis = (n: number, c: number, s: number) => Float32Array.from({ length: n }, (_, p) => Math.exp(-((p + 0.5 - c) ** 2) / (2 * s * s)));
	return {
		x: GLOWS.map((g) => axis(width, g.u * width, g.s * side)),
		y: GLOWS.map((g) => axis(height, g.v * height, g.s * side))
	};
}

/** How strongly each glow (main colour, chat colour) shows at (`x`, `y`), 0–1. */
export function glowAt(x: number, y: number, width: number, height: number): [number, number] {
	const side = Math.max(width, height);
	const at = (g: (typeof GLOWS)[number]) => Math.exp(-((x - g.u * width) ** 2 + (y - g.v * height) ** 2) / (2 * (g.s * side) ** 2));
	return [at(GLOWS[0]), at(GLOWS[1])];
}
