/*
 * The backgrounds "Which background?" offers, each painted once into a buffer at one CSS px per dot (Backdrop.svelte
 * scales it up whole), so none costs anything after the first frame. Everything is dots: soft colour comes from
 * dither (Bayer where the pattern should show, blue or white noise where it should melt away), never from a smooth
 * gradient, so it sits in CRAM's look and cannot band. Option A copies the shipped night sky (dx/sky.ts on `backdrop`).
 */
import { grain, threshold } from '#lib/dx/dither.ts';

export type RGB = readonly [number, number, number];
export type Colours = { ground: RGB; ink: RGB; accent: RGB; chat: RGB; a2: RGB; a3: RGB };
export type BackdropKind =
	| 'sky'
	| 'dense'
	| 'milkyway'
	| 'constellations'
	| 'trails'
	| 'planet'
	| 'aurora'
	| 'nebula'
	| 'horizon'
	| 'grain'
	| 'glow'
	| 'grid'
	| 'mesh';

/** A w × h buffer of opaque pixels and the one way to draw into it. */
export class Buf {
	readonly d: Uint8ClampedArray<ArrayBuffer>;
	constructor(
		readonly w: number,
		readonly h: number,
		ground: RGB
	) {
		this.d = new Uint8ClampedArray(w * h * 4);
		for (let p = 0; p < this.d.length; p += 4) {
			this.d[p] = ground[0];
			this.d[p + 1] = ground[1];
			this.d[p + 2] = ground[2];
			this.d[p + 3] = 255;
		}
	}
	/** Lays `c` at strength `a` over the pixel at (x, y). */
	dot(x: number, y: number, c: RGB, a: number) {
		if (x < 0 || y < 0 || x >= this.w || y >= this.h || a <= 0) return;
		const p = (y * this.w + x) * 4;
		const d = this.d;
		d[p] += (c[0] - d[p]) * a;
		d[p + 1] += (c[1] - d[p + 1]) * a;
		d[p + 2] += (c[2] - d[p + 2]) * a;
	}
	/** A `size`-px square cell at (x, y). */
	cell(x: number, y: number, size: number, c: RGB, a: number) {
		for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) this.dot(x + i, y + j, c, a);
	}
}

// ── noise ──

const SEED = 0x5eed;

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

function seedAt(seed: number, i: number, j: number): number {
	let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b);
	h = Math.imul(h ^ (i + 0x632be5ab), 0xc2b2ae35);
	h = Math.imul(h ^ (j + 0x27d4eb2f), 0x165667b1);
	return (h ^ (h >>> 16)) >>> 0;
}

/** White noise at a pixel, 0 ≤ t < 1. */
export const dust = (x: number, y: number, seed = SEED) => seedAt(seed ^ 0x2545f491, x, y) / 4294967296;

function vnoise(x: number, y: number, seed: number) {
	const xi = Math.floor(x);
	const yi = Math.floor(y);
	const u = x - xi;
	const v = y - yi;
	const su = u * u * (3 - 2 * u);
	const sv = v * v * (3 - 2 * v);
	const a = dust(xi, yi, seed);
	const b = dust(xi + 1, yi, seed);
	const c = dust(xi, yi + 1, seed);
	const d = dust(xi + 1, yi + 1, seed);
	return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv;
}

/** Smooth noise around 0.5 (roughly 0.15–0.85), `oct` octaves. */
function fbm(x: number, y: number, seed: number, oct = 4) {
	let s = 0;
	let amp = 0.5;
	let f = 1;
	let n = 0;
	for (let o = 0; o < oct; o++) {
		s += amp * vnoise(x * f, y * f, seed + o * 101);
		n += amp;
		amp *= 0.5;
		f *= 2;
	}
	return s / n;
}

const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a: number, b: number, v: number) => {
	const t = clamp((v - a) / (b - a));
	return t * t * (3 - 2 * t);
};
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/**
 * A dithered colour field in `size`-px cells: `at` gives a cell's density (0–1) and colour, the cell lights at `a`
 * where the density beats the cell's threshold (`bayer` shows the pattern, `blue` hides it).
 */
function field(b: Buf, size: number, a: number, mode: 'bayer' | 'blue', at: (x: number, y: number) => [number, RGB] | null) {
	for (let y = 0, j = 0; y < b.h; y += size, j++)
		for (let x = 0, i = 0; x < b.w; x += size, i++) {
			const r = at(x + size / 2, y + size / 2);
			if (!r) continue;
			const t = mode === 'bayer' ? threshold(i, j) : grain(i, j);
			if (r[0] > t) b.cell(x, y, size, r[1], a);
		}
}

// ── stars (the shipped sky's rules, with knobs) ──

type Star = { x: number; y: number; a: number; tint: 0 | 1 | 2; halo: number };
type StarOpts = { cell?: number; counts?: number[]; bright?: number; seed?: number };

function starList(w: number, h: number, { cell = 80, counts = [0.35, 0.35, 0.2, 0.1], bright = 0.025, seed = SEED }: StarOpts = {}): Star[] {
	const out: Star[] = [];
	for (let j = 0; j * cell < h; j++)
		for (let i = 0; i * cell < w; i++) {
			const next = rng(seedAt(seed, i, j));
			let roll = next();
			let n = 0;
			while (n < counts.length - 1 && roll >= counts[n]) roll -= counts[n++];
			for (let k = 0; k < n; k++) {
				const x = (i + next()) * cell;
				const y = (j + next()) * cell;
				const m = next();
				const u = next();
				const t = next();
				const tint = t < 0.72 ? 0 : t < 0.92 ? 1 : 2;
				if (x >= w || y >= h) continue;
				if (m >= 1 - bright) out.push({ x, y, a: 0.75 + 0.25 * u, tint, halo: 4 + 4 * u });
				else out.push({ x, y, a: 0.22 + 0.6 * u ** 2.2, tint, halo: 0 });
			}
		}
	return out;
}

/** A star: a square point; the bright ones a small cross in a dithered halo. `k` scales its brightness. */
function drawStar(b: Buf, s: Star, col: RGB, k = 1) {
	const x = Math.floor(s.x);
	const y = Math.floor(s.y);
	const a = Math.min(1, s.a * k);
	if (s.halo) {
		const R = Math.ceil(s.halo);
		for (let j = -R; j <= R; j++)
			for (let i = -R; i <= R; i++) {
				const q = (i * i + j * j) / (s.halo * s.halo);
				if (q < 1 && 0.6 * (1 - q) ** 2 > dust(x + i, y + j, 7)) b.dot(x + i, y + j, col, 0.5 * a);
			}
		b.dot(x + 1, y, col, 0.55 * a);
		b.dot(x - 1, y, col, 0.55 * a);
		b.dot(x, y + 1, col, 0.55 * a);
		b.dot(x, y - 1, col, 0.55 * a);
	}
	b.dot(x, y, col, a);
}

/** Every star of a field; `fade` (0–1 at a point) dims or hides them. */
function stars(b: Buf, c: Colours, opts: StarOpts = {}, fade?: (x: number, y: number) => number) {
	const tints = [c.ink, c.accent, c.chat];
	for (const s of starList(b.w, b.h, opts)) {
		const k = fade ? fade(s.x, s.y) : 1;
		if (k > 0.02) drawStar(b, s, tints[s.tint], k);
	}
}

// ── the backgrounds ──

/** A: the shipped sky. Dust glows (main colour top left, chat bottom right) and about one star per 80 px. */
function sky(b: Buf, c: Colours) {
	const { w, h } = b;
	const side = Math.max(w, h);
	const axis = (n: number, ctr: number, s: number) => Float32Array.from({ length: n }, (_, p) => Math.exp(-((p + 0.5 - ctr) ** 2) / (2 * s * s)));
	const x0 = axis(w, 0, 0.28 * side);
	const y0 = axis(h, -0.05 * h, 0.28 * side);
	const x1 = axis(w, w, 0.24 * side);
	const y1 = axis(h, 1.05 * h, 0.24 * side);
	for (let y = 0; y < h; y++) {
		const m = y0[y] * 0.055;
		const k = y1[y] * 0.04;
		for (let x = 0; x < w; x++) {
			const t = dust(x, y);
			if (x0[x] * m > t) b.dot(x, y, c.accent, 0.36);
			else if (x1[x] * k > t) b.dot(x, y, c.chat, 0.36);
		}
	}
	stars(b, c);
}

/** B: three times the stars, more of them bright, no glow to muddy them. */
function dense(b: Buf, c: Colours) {
	stars(b, c, { cell: 38, counts: [0.1, 0.3, 0.35, 0.25], bright: 0.07, seed: 0xb0b }, () => 1.7);
}

/** C: a band of faint dust and tiny stars across the window with a dark rift, over the usual sky. */
function milkyway(b: Buf, c: Colours) {
	const { w, h } = b;
	// the band runs from low left to high right
	const x0 = 0;
	const y0 = h * 0.95;
	const dx = w;
	const dy = -h * 0.9;
	const len = Math.hypot(dx, dy);
	const s = 0.16 * Math.min(w, h) + 0.05 * Math.max(w, h);
	for (let y = 0; y < h; y++)
		for (let x = 0; x < w; x++) {
			const along = ((x - x0) * dx + (y - y0) * dy) / len;
			const d = ((x - x0) * dy - (y - y0) * dx) / len;
			const g = Math.exp(-((d / s) ** 2));
			if (g < 0.02) continue;
			const rift = Math.exp(-(((d + 0.12 * s) / (0.22 * s)) ** 2)) * smooth(0.4, 0.62, fbm(along / 260, d / 90, 21, 3));
			const clump = smooth(0.38, 0.72, fbm(x / 140, y / 140, 22, 4));
			const dens = g * (0.03 + 0.32 * clump) * (1 - 0.9 * rift);
			const t = dust(x, y, 23);
			if (dens > t) b.dot(x, y, d < 0 ? mix(c.ink, c.chat, 0.45) : mix(c.ink, c.accent, 0.35), 0.28);
			else if (t > 1 - (0.004 + 0.014 * clump) * g * (1 - rift)) b.dot(x, y, c.ink, 0.35 + 0.5 * dust(x, y, 24));
		}
	stars(b, c, { cell: 70 });
}

const SHAPES: { pts: number[][]; edges: number[][]; at: [number, number, number] }[] = [
	// the Plough, top left
	{ pts: [[0, 0.1], [0.18, 0.04], [0.33, 0.12], [0.47, 0.22], [0.5, 0.46], [0.78, 0.52], [0.84, 0.27]], edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]], at: [0.04, 0.12, 0.34] },
	// Cassiopeia, top right
	{ pts: [[0, 0.2], [0.22, 0.62], [0.45, 0.36], [0.7, 0.72], [0.95, 0.3]], edges: [[0, 1], [1, 2], [2, 3], [3, 4]], at: [0.78, 0.13, 0.26] },
	// Orion, bottom right
	{ pts: [[0.2, 0], [0.8, 0.08], [0.4, 0.46], [0.5, 0.48], [0.6, 0.5], [0.15, 0.95], [0.85, 0.9], [0.5, 0.18]], edges: [[0, 7], [7, 1], [0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6]], at: [0.84, 0.5, 0.4] },
	// Cygnus, bottom left
	{ pts: [[0.5, 0], [0.5, 0.42], [0.5, 1], [0, 0.32], [1, 0.52]], edges: [[0, 1], [1, 2], [3, 1], [1, 4]], at: [0.03, 0.58, 0.36] },
	// Lyra, low centre
	{ pts: [[0.3, 0], [0.5, 0.3], [0.85, 0.36], [0.72, 0.85], [0.38, 0.78]], edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 1]], at: [0.5, 0.86, 0.14] }
];

/** D: a quieter sky with five constellations joined by dotted lines in the main colour. */
function constellations(b: Buf, c: Colours) {
	const { w, h } = b;
	stars(b, c, { cell: 100 }, () => 0.8);
	const unit = Math.min(w, h);
	for (const s of SHAPES) {
		const size = s.at[2] * unit;
		const ox = s.at[0] * w - (s.at[0] > 0.5 ? size : 0) * (s.at[0] > 0.7 ? 1 : 0.5);
		const oy = s.at[1] * h - (s.at[1] > 0.7 ? size * 0.8 : 0);
		const P = s.pts.map(([u, v]) => [Math.round(ox + u * size), Math.round(oy + v * size * 0.8)]);
		for (const [i, j] of s.edges) {
			const [ax, ay] = P[i];
			const [bx, by] = P[j];
			const L = Math.hypot(bx - ax, by - ay);
			for (let t = 7; t < L - 7; t += 3) b.dot(Math.round(ax + ((bx - ax) * t) / L), Math.round(ay + ((by - ay) * t) / L), c.accent, 0.55);
		}
		P.forEach(([x, y], k) => drawStar(b, { x, y, a: 1, tint: 0, halo: k % 3 === 0 ? 6 : 4 }, c.ink));
	}
}

/** E: a long exposure; every star an arc around the pole, brightening to where it is now. */
function trails(b: Buf, c: Colours) {
	const { w, h } = b;
	const cx = w * 0.78;
	const cy = -h * 0.12;
	const maxR = Math.hypot(Math.max(cx, w - cx), h - cy);
	const next = rng(0x7a11);
	const n = Math.round(900 * ((maxR * maxR) / 2.4e6));
	const tints = [c.ink, c.accent, c.chat];
	const sweep = 0.3;
	for (let k = 0; k < n; k++) {
		const r = Math.sqrt(next()) * maxR;
		const t0 = next() * Math.PI * 2;
		const u = next();
		const tv = next();
		const col = tints[tv < 0.72 ? 0 : tv < 0.9 ? 1 : 2];
		const a = 0.12 + 0.5 * u ** 1.8;
		const steps = Math.ceil(r * sweep * 1.2);
		for (let i = 0; i <= steps; i++) {
			const f = i / steps;
			const th = t0 + sweep * f;
			b.dot(Math.round(cx + r * Math.cos(th)), Math.round(cy + r * Math.sin(th)), col, a * (0.25 + 0.75 * f * f));
		}
	}
}

/** F: a dithered planet rising in the bottom right, lit from the top left, over the sky. */
function planet(b: Buf, c: Colours) {
	const { w, h } = b;
	const r = 0.42 * h;
	const cx = w - 0.16 * h;
	const cy = h + 0.1 * h;
	stars(b, c, {}, (x, y) => (Math.hypot(x - cx, y - cy) < r * 1.08 ? 0 : 1));
	const L = [-0.62, -0.68, 0.4];
	const lit = mix(c.accent, c.a2, 0.35);
	field(b, 2, 0.6, 'bayer', (x, y) => {
		const nx = (x - cx) / r;
		const ny = (y - cy) / r;
		const q = nx * nx + ny * ny;
		if (q >= 1) return null;
		const nz = Math.sqrt(1 - q);
		const lam = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
		const band = 0.86 + 0.14 * Math.sin(ny * 13 + 3 * fbm(nx * 2.5 + 3, ny * 6, 31, 3));
		return [lam ** 1.2 * band * 0.85, mix(c.accent, lit, lam)];
	});
	// the atmosphere: a thin dust rim in the chat colour, brightest on the lit side
	const R = Math.ceil(r * 1.06);
	for (let y = Math.max(0, Math.floor(cy - R)); y < h; y++)
		for (let x = Math.max(0, Math.floor(cx - R)); x < Math.min(w, cx + R); x++) {
			const d = Math.hypot(x - cx, y - cy) / r;
			if (d < 0.99 || d > 1.04) continue;
			const side = clamp(0.5 - (((x - cx) / r) * L[0] + ((y - cy) / r) * L[1]) * -0.8);
			if ((1 - Math.abs(d - 1.0) / 0.04) * 0.5 * side > dust(x, y, 32)) b.dot(x, y, c.chat, 0.6);
		}
}

/** G: an aurora hanging across the top: dithered curtains from the main colour at the hem to the chat colour above. */
function aurora(b: Buf, c: Colours) {
	const { w, h } = b;
	stars(b, c, { cell: 80 });
	field(b, 2, 0.5, 'blue', (x, y) => {
		const hem = h * (0.36 + 0.06 * Math.sin((x / w) * 4.6 + 0.8) + 0.035 * Math.sin((x / w) * 11 + 2) + 0.05 * (fbm(x / 340, 0.5, 41, 3) - 0.5));
		const dy = y - hem;
		const prof = dy > 0 ? Math.exp(-((dy / (0.02 * h)) ** 2)) : Math.exp(-((dy / (0.11 * h)) ** 2));
		if (prof < 0.03) return null;
		const rays = smooth(0.35, 0.75, fbm(x / 24, y / 700, 42, 3));
		const env = smooth(0.25, 0.65, fbm(x / 520, 3.3, 43, 2));
		return [prof * (0.2 + 0.8 * rays) * (0.3 + 0.7 * env) * 0.55, mix(c.accent, c.chat, clamp(-dy / (0.16 * h)))];
	});
}

/** H: drifting clouds in the main and chat colours, dithered in blue noise, stars through the gaps. */
function nebula(b: Buf, c: Colours) {
	stars(b, c, { cell: 80 });
	field(b, 2, 0.4, 'blue', (x, y) => {
		const q = fbm(x / 420, y / 420, 51, 3);
		const f1 = fbm(x / 280 + 2.2 * q, y / 280 + 1.4 * q, 52);
		const f2 = fbm(x / 330 - 1.8 * q + 7, y / 330 + 1.6 * q, 53);
		const d1 = smooth(0.45, 0.9, f1) * 0.3;
		const d2 = smooth(0.47, 0.9, f2) * 0.25;
		if (d1 < 0.01 && d2 < 0.01) return null;
		return d1 >= d2 ? [d1, c.accent] : [d2, c.chat];
	});
}

/** I: dusk over hills: the sky warms to the main colour at the horizon, two dark ridges, stars only high up. */
function horizon(b: Buf, c: Colours) {
	const { w, h } = b;
	const hz = h * 0.8;
	const far = (x: number) => hz - 0.03 * h - 0.1 * h * fbm(x / 260, 1.5, 61, 3);
	const near = (x: number) => hz + 0.05 * h - 0.13 * h * fbm(x / 520, 4.5, 62, 3);
	stars(b, c, {}, (_, y) => (1 - smooth(0, hz, y)) ** 1.4);
	field(b, 2, 0.45, 'blue', (x, y) => {
		if (y > far(x)) return null;
		const t = clamp(y / hz);
		return [0.6 * t ** 4, mix(c.chat, c.accent, t ** 2)];
	});
	const farC = mix(c.ground, c.accent, 0.16);
	const nearC: RGB = [c.ground[0] * 0.55, c.ground[1] * 0.55, c.ground[2] * 0.55];
	for (let x = 0; x < w; x++) {
		const f = Math.round(far(x));
		const n = Math.round(near(x));
		for (let y = Math.max(0, f); y < h; y++) {
			if (y < n) b.dot(x, y, farC, 1);
			else {
				b.dot(x, y, nearC, 1);
				// a rim of light along the near ridge
				if (0.5 * Math.exp(-(y - n) / (0.02 * h)) > threshold(x >> 1, y >> 1)) b.dot(x, y, c.accent, 0.14);
			}
		}
	}
}

/** J: plain dark with a fine film grain, nothing else. */
function grainy(b: Buf, c: Colours) {
	for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) b.dot(x, y, c.ink, 0.06 * dust(x, y, 71) ** 2);
}

/** K: plain dark, and one soft dithered glow behind the content in the main and chat colours. */
function glow(b: Buf, c: Colours) {
	const { w, h } = b;
	for (let y = 0; y < h; y++)
		for (let x = 0; x < w; x++) {
			const e = Math.exp(-(((x - 0.5 * w) / (0.3 * w)) ** 2 + ((y - 0.5 * h) / (0.34 * h)) ** 2));
			if (e < 0.02) continue;
			if (0.2 * e > dust(x, y, 81)) b.dot(x, y, mix(c.accent, c.chat, smooth(0.3, 0.7, x / w)), 0.45);
		}
}

/** L: a hairline grid that dissolves away from the top centre, the crossings in the main colour. */
function grid(b: Buf, c: Colours) {
	const { w, h } = b;
	const step = 44;
	const ox = Math.round(w / 2) % step;
	for (let y = 0; y < h; y++)
		for (let x = 0; x < w; x++) {
			const onX = (x - ox + step * 100) % step === 0;
			const onY = y % step === 0;
			if (!onX && !onY) continue;
			const f = Math.exp(-(((x - 0.5 * w) / (0.5 * w)) ** 2 + ((y + 0.1 * h) / (0.8 * h)) ** 2));
			if (f <= dust(x, y, 91)) continue;
			b.dot(x, y, c.ink, 0.13);
			if (onX && onY) b.cell(x - 1, y - 1, 3, c.accent, 0.7 * f);
		}
}

/** M: four soft pools of the theme's colours meeting in the dark, through a coarse Bayer dither. */
function mesh(b: Buf, c: Colours) {
	const { w, h } = b;
	const side = Math.max(w, h);
	const pools: [number, number, number, RGB][] = [
		[0.08, 0.05, 0.22, c.accent],
		[0.95, 0.12, 0.17, c.a2],
		[0.92, 0.98, 0.24, c.chat],
		[0.05, 0.95, 0.16, c.a3]
	];
	field(b, 3, 0.3, 'bayer', (x, y) => {
		let sw = 0;
		const col = [0, 0, 0];
		for (const [u, v, s, k] of pools) {
			const wt = Math.exp(-(((x - u * w) / side) ** 2 + ((y - v * h) / side) ** 2) / (2 * s * s));
			sw += wt;
			col[0] += wt * k[0];
			col[1] += wt * k[1];
			col[2] += wt * k[2];
		}
		if (sw < 0.02) return null;
		return [Math.min(1, sw) * 0.6, [col[0] / sw, col[1] / sw, col[2] / sw]];
	});
}

const PAINTERS: Record<BackdropKind, (b: Buf, c: Colours) => void> = {
	sky,
	dense,
	milkyway,
	constellations,
	trails,
	planet,
	aurora,
	nebula,
	horizon,
	grain: grainy,
	glow,
	grid,
	mesh
};

/** The background `kind` at `w` × `h` CSS px in colours `c`. */
export function paintBackdrop(kind: BackdropKind, w: number, h: number, c: Colours): Buf {
	const b = new Buf(w, h, c.ground);
	PAINTERS[kind](b, c);
	return b;
}

/** The stars of the shipped sky alone, for the motion previews: position, brightness and colour index. */
export { starList, type Star };
