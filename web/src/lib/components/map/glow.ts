/**
 * The map's module glows: a soft cloud behind each module's cards, drawn as the Milky Way behind it is (sky.ts), so it
 * reads as part of the sky and not as a layer laid over it: sparse dust in the module's label colour drawn toward the
 * stars' ink, gathered into the band's slow clumps, a dot wherever the cloud's strength beats a hashed white-noise
 * threshold, so it never bands or tiles. Each module's cards melt into one cloud (their ellipses' union, blurred, then
 * clumped), worked out on a coarse grid in world units and sampled per dot.
 *
 * The dust is baked on a dot grid (`glowGrid`) for one zoom and screen scale, every dot the same whole number of
 * device pixels, and the bake is moved and scaled with the map: panning and zooming never repaint it. It is shown
 * outside the map's scaled world, unscaled and on whole device pixels (`glowPlace`), so no browser resamples its dots
 * while the map moves (smoothed, a dot smears over its neighbours at half strength and the glow fades). Its dots are
 * counted from the world's origin and their thresholds keyed to that count, so a fresh bake at the same zoom (after
 * panning past the bake's margin, or dragging a card) puts the same dots in the same places. glow.worker.ts bakes it
 * off the main thread.
 */
import { clumpAt, dust, mix, type Rgb } from '../../dx/sky.ts';
import { NODE_H, NODE_W, type Band, type Box } from './layout.ts';

/**
 * A bake's dot grid: its top left (`x`, `y`) in world units, `w` × `h` dots, each `dot` world units square, for the map
 * at `zoom`.
 */
export type GlowGrid = { x: number; y: number; w: number; h: number; dot: number; zoom: number };
/** What the worker bakes: the grid, the modules, each module's colour and the stars' ink, as CSS. */
export type GlowJob = { grid: GlowGrid; bands: Band[]; colours: string[]; ink: string };

/** Each card's ellipse in the cloud, in world units. */
const RX = NODE_W * 1.3;
const RY = NODE_H * 2;
/** The cloud's blur (world units) and the coarse grid it is worked out on. */
const SIGMA = 56;
const CELL = 6;
/** How far a glow reaches past its card's centre. */
const REACH_X = RX + 3 * SIGMA;
const REACH_Y = RY + 3 * SIGMA;
/**
 * How much of the view a bake adds on each side, so a short pan needs no new one. The next is asked for once a pan
 * has used half of it, so it is ready (a bake takes tens of ms) before the screen reaches this one's edge.
 */
const MARGIN = 0.35;
/** The share of dots lit where the cloud is strongest, before its clumps, and how strongly a dot shows. */
const DENSITY = 0.17;
const GLOW_DOT = 0.32;
/** How far the clumps thin the cloud where it thins most, and thicken it where it gathers most. */
const LUMPS = [0.3, 1.7] as const;
/** How far a dot's colour goes from the stars' ink toward its module's colour (the Milky Way's toward the chat colour). */
const TINT = 0.65;
/** The cloud's falloff along a card's ellipse, from its centre (0) to its rim (1). */
const STOPS: readonly [number, number][] = [
	[0, 1],
	[0.45, 0.8],
	[0.75, 0.35],
	[1, 0]
];

/** Where glows can be on a map whose cards span `bounds`. */
function reach(bounds: Box): Box {
	const x = bounds.x + NODE_W / 2 - REACH_X;
	const y = bounds.y + NODE_H / 2 - REACH_Y;
	return { x, y, w: bounds.w - NODE_W + 2 * REACH_X, h: bounds.h - NODE_H + 2 * REACH_Y };
}

/** `view` with `share` of its width and height added on each side. */
function widen(view: Box, share: number): Box {
	return { x: view.x - view.w * share, y: view.y - view.h * share, w: view.w * (1 + 2 * share), h: view.h * (1 + 2 * share) };
}

/** `a` ∩ `b`, or null when they don't meet. */
function meet(a: Box, b: Box): Box | null {
	const x = Math.max(a.x, b.x);
	const y = Math.max(a.y, b.y);
	const w = Math.min(a.x + a.w, b.x + b.w) - x;
	const h = Math.min(a.y + a.h, b.y + b.h) - y;
	return w > 0 && h > 0 ? { x, y, w, h } : null;
}

/**
 * The grid to bake for a map whose cards span `bounds`, seen at `zoom` on a screen of scale `ratio` with `view` (world
 * units) on screen: dots of `dotGrid`'s whole device pixels, covering the glows on screen and a margin round them for
 * panning, so zoomed into a big map a bake stays under three windows big however large the map is.
 */
export function glowGrid(view: Box, bounds: Box, zoom: number, ratio: number): GlowGrid {
	const dot = dotPx(ratio) / zoom;
	const r = meet(widen(view, MARGIN), reach(bounds)) ?? { x: view.x, y: view.y, w: dot, h: dot };
	const i = Math.floor(r.x / dot);
	const j = Math.floor(r.y / dot);
	return { x: i * dot, y: j * dot, w: Math.max(1, Math.ceil((r.x + r.w) / dot) - i), h: Math.max(1, Math.ceil((r.y + r.h) / dot) - j), dot, zoom };
}

/** A dot's size in CSS px on a screen of scale `ratio`: the scale rounded (at least 1) in whole device pixels. */
function dotPx(ratio: number): number {
	return Math.max(1, Math.round(ratio)) / ratio;
}

/**
 * Where a bake on `grid` is shown on the map's ground (CSS px from its top left) with the world at scale `k` moved
 * (`tx`, `ty`): its top left (`x`, `y`) on the nearest whole device pixel to where the world puts it, `w` × `h` its
 * size at the zoom it was baked for, and `scale` to the zoom now (1 exactly when they are the same, so it is not
 * resampled; otherwise only until the next bake lands).
 */
export function glowPlace(grid: GlowGrid, view: { k: number; tx: number; ty: number }, ratio: number): { x: number; y: number; w: number; h: number; scale: number } {
	const px = dotPx(ratio);
	return {
		x: Math.round((view.tx + view.k * grid.x) * ratio) / ratio,
		y: Math.round((view.ty + view.k * grid.y) * ratio) / ratio,
		w: grid.w * px,
		h: grid.h * px,
		scale: view.k / grid.zoom
	};
}

/**
 * Whether a bake on `grid` still does for `view` on screen: it shows every glow on the screen and half its margin round
 * it. Past that it is time for the next, while this one still covers the screen.
 */
export function glowCovers(grid: GlowGrid, view: Box, bounds: Box): boolean {
	const need = meet(widen(view, MARGIN / 2), reach(bounds));
	if (!need) return true;
	return need.x >= grid.x && need.y >= grid.y && need.x + need.w <= grid.x + grid.w * grid.dot && need.y + need.h <= grid.y + grid.h * grid.dot;
}

function falloff(r: number): number {
	for (let i = 1; i < STOPS.length; i++) {
		const [r1, a1] = STOPS[i];
		if (r <= r1) {
			const [r0, a0] = STOPS[i - 1];
			return a0 + ((a1 - a0) * (r - r0)) / (r1 - r0);
		}
	}
	return 0;
}

/** One box-blur pass of radius `r` along rows or columns of `src` (`w` × `h`), through `tmp`. */
function boxPass(src: Float32Array, tmp: Float32Array, w: number, h: number, r: number, horizontal: boolean) {
	const lines = horizontal ? h : w;
	const len = horizontal ? w : h;
	const step = horizontal ? 1 : w;
	const inv = 1 / (2 * r + 1);
	for (let l = 0; l < lines; l++) {
		const base = horizontal ? l * w : l;
		let acc = 0;
		for (let i = 0; i <= r && i < len; i++) acc += src[base + i * step];
		for (let i = 0; i < len; i++) {
			tmp[base + i * step] = acc * inv;
			if (i - r >= 0) acc -= src[base + (i - r) * step];
			if (i + r + 1 < len) acc += src[base + (i + r + 1) * step];
		}
	}
	src.set(tmp);
}

/**
 * A module's cloud: its strength on the coarse grid, `w` × `h` cells from (`x`, `y`) in world units, from 0 up to
 * `LUMPS[1]` where it is strongest and gathered into a clump.
 */
export type Cloud = { x: number; y: number; w: number; h: number; a: Float32Array };

/**
 * A module's cloud from its own cards only (so a bake anywhere gives it the same cloud): the union of the cards'
 * ellipses, blurred by three box passes each way (about a Gaussian of `SIGMA`), then clumped.
 */
function cloud(band: Band): Cloud {
	const x = Math.floor((Math.min(...band.units.map((u) => u.x)) - REACH_X) / CELL) * CELL;
	const y = Math.floor((Math.min(...band.units.map((u) => u.y)) - REACH_Y) / CELL) * CELL;
	const w = Math.ceil((Math.max(...band.units.map((u) => u.x)) + REACH_X - x) / CELL) + 1;
	const h = Math.ceil((Math.max(...band.units.map((u) => u.y)) + REACH_Y - y) / CELL) + 1;
	const a = new Float32Array(w * h).fill(1);
	for (const u of band.units) {
		const cx = (u.x - x) / CELL;
		const cy = (u.y - y) / CELL;
		const rx = RX / CELL;
		const ry = RY / CELL;
		for (let j = Math.max(0, Math.floor(cy - ry)); j <= Math.min(h - 1, Math.ceil(cy + ry)); j++)
			for (let i = Math.max(0, Math.floor(cx - rx)); i <= Math.min(w - 1, Math.ceil(cx + rx)); i++) {
				const q = ((i - cx) / rx) ** 2 + ((j - cy) / ry) ** 2;
				if (q < 1) a[j * w + i] *= 1 - falloff(Math.sqrt(q));
			}
	}
	for (let p = 0; p < a.length; p++) a[p] = 1 - a[p];
	const box = Math.round((Math.sqrt(4 * (SIGMA / CELL) ** 2 + 1) - 1) / 2);
	const tmp = new Float32Array(a.length);
	for (let n = 0; n < 3; n++) {
		boxPass(a, tmp, w, h, box, true);
		boxPass(a, tmp, w, h, box, false);
	}
	// the clumps at each cell's centre, fixed in the world: a bake anywhere and at any zoom has the same ones
	for (let j = 0; j < h; j++)
		for (let i = 0; i < w; i++) {
			const p = j * w + i;
			if (a[p] > 0) a[p] *= LUMPS[0] + (LUMPS[1] - LUMPS[0]) * clumpAt(x + (i + 0.5) * CELL, y + (j + 0.5) * CELL, 0x6150);
		}
	return { x, y, w, h, a };
}

/**
 * Every module's glow on `grid` as RGBA dots, module `i` in `colours[i]` drawn toward the stars' `ink`; see-through
 * between the dots. `clouds` keeps each module's cloud between bakes, keyed by where its cards are, so dragging a card
 * works out only its module's.
 */
export function paintGlow(grid: GlowGrid, bands: readonly Band[], colours: readonly Rgb[], ink: Rgb, clouds = new Map<string, Cloud>()): Uint8ClampedArray<ArrayBuffer> {
	const { w, h, dot } = grid;
	const d = new Uint8ClampedArray(w * h * 4);
	const i0 = Math.round(grid.x / dot);
	const j0 = Math.round(grid.y / dot);
	const alpha = Math.round(255 * GLOW_DOT);
	const used = new Set<string>();
	bands.forEach((band, m) => {
		if (!band.units.length) return;
		const key = band.units.map((u) => `${u.x},${u.y}`).join(' ');
		used.add(key);
		let c = clouds.get(key);
		if (!c) clouds.set(key, (c = cloud(band)));
		const col = mix(ink, colours[m], TINT);
		// the dots that fall inside the cloud's cells (whose centres sit half a cell in), and where each column samples it
		const ia = Math.max(0, Math.ceil((c.x + CELL / 2) / dot - 0.5) - i0);
		const ib = Math.min(w, Math.floor((c.x + (c.w - 1.5) * CELL) / dot - 0.5) - i0);
		const ja = Math.max(0, Math.ceil((c.y + CELL / 2) / dot - 0.5) - j0);
		const jb = Math.min(h, Math.floor((c.y + (c.h - 1.5) * CELL) / dot - 0.5) - j0);
		if (ia >= ib || ja >= jb) return;
		const cols = new Int32Array(ib - ia);
		const fus = new Float32Array(ib - ia);
		for (let i = ia; i < ib; i++) {
			const u = ((i0 + i + 0.5) * dot - c.x) / CELL - 0.5;
			cols[i - ia] = Math.floor(u);
			fus[i - ia] = u - cols[i - ia];
		}
		for (let j = ja; j < jb; j++) {
			const v = ((j0 + j + 0.5) * dot - c.y) / CELL - 0.5;
			const cj = Math.floor(v);
			const fv = v - cj;
			for (let i = ia; i < ib; i++) {
				// most dots stay dark even where the cloud is thickest: rule them out before sampling it
				const t = dust(i0 + i, j0 + j, 0x6107 + m);
				if (t >= DENSITY * LUMPS[1]) continue;
				const fu = fus[i - ia];
				const p = cj * c.w + cols[i - ia];
				const s = c.a[p] * (1 - fu) * (1 - fv) + c.a[p + 1] * fu * (1 - fv) + c.a[p + c.w] * (1 - fu) * fv + c.a[p + c.w + 1] * fu * fv;
				if (DENSITY * s <= t) continue;
				const q = (j * w + i) * 4;
				d[q] = col[0];
				d[q + 1] = col[1];
				d[q + 2] = col[2];
				d[q + 3] = alpha;
			}
		}
	});
	for (const key of clouds.keys()) if (!used.has(key)) clouds.delete(key);
	return d;
}
