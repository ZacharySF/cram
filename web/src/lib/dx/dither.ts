/**
 * The lab's dither engine: one ordered 8×8 Bayer matrix behind every dithered thing (fills, fades, dissolves,
 * screen-door panes, halftones), the same family as the backdrop's 4×4 shader. Patterns are drawn at device pixels
 * so a dot never lands between two pixels; CSS sizes are the device size over `devicePixelRatio`.
 */

/** 8×8 Bayer thresholds, 0–63. */
export const BAYER8: readonly number[] = (() => {
	let m = [[0]];
	for (let n = 1; n < 8; n *= 2) {
		const next: number[][] = Array.from({ length: n * 2 }, () => new Array<number>(n * 2).fill(0));
		for (let y = 0; y < n; y++)
			for (let x = 0; x < n; x++) {
				const v = m[y][x] * 4;
				next[y][x] = v;
				next[y][x + n] = v + 2;
				next[y + n][x] = v + 3;
				next[y + n][x + n] = v + 1;
			}
		m = next;
	}
	return m.flat();
})();

/** The threshold at a cell, 0 < t < 1. */
export const threshold = (x: number, y: number) => (BAYER8[(y & 7) * 8 + (x & 7)] + 0.5) / 64;

/**
 * 64×64 blue-noise ranks (void-and-cluster, Ulichney 1993), built once on first use from a fixed seed. Thresholding a
 * ramp against it gives even grain: none of Bayer's lattice at the lightest levels and no repeating rows in a short
 * ramp, which is what a 30px control has room for. 64 rather than 32 so the tile's period (32 CSS px at 2×) does not
 * show as a repeating motif along a button.
 */
const BN = 64;
let blue: Float32Array | undefined;
function blueNoise(): Float32Array {
	if (blue) return blue;
	const n = BN * BN;
	// Gaussian energy kernel, sigma 1.5, cut at 6 cells (e^-8: nothing past it moves a pick); toroidal
	const R = 6;
	const side = 2 * R + 1;
	const kernel = new Float32Array(side * side);
	for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) kernel[(y + R) * side + x + R] = Math.exp(-(x * x + y * y) / (2 * 1.5 * 1.5));
	const on = new Uint8Array(n);
	const energy = new Float32Array(n);
	const touch = (i: number, sign: number) => {
		const ix = i % BN;
		const iy = (i / BN) | 0;
		for (let y = -R; y <= R; y++) {
			const row = ((iy + y + BN) % BN) * BN;
			const k = (y + R) * side + R;
			for (let x = -R; x <= R; x++) energy[row + ((ix + x + BN) % BN)] += sign * kernel[k + x];
		}
	};
	// the tightest cluster among cells in state `s` (s = 1), or the largest void (s = 0)
	const pick = (s: number) => {
		let best = -1;
		let v = s ? -Infinity : Infinity;
		for (let i = 0; i < n; i++) {
			if (on[i] !== s) continue;
			if (s ? energy[i] > v : energy[i] < v) {
				v = energy[i];
				best = i;
			}
		}
		return best;
	};
	// seed: ~10% of cells from a fixed LCG, then relax until the cluster removed is the void refilled
	let seed = 0x9e3779b9;
	const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
	let ones = 0;
	while (ones < n / 10) {
		const i = Math.floor(rand() * n);
		if (on[i]) continue;
		on[i] = 1;
		touch(i, 1);
		ones++;
	}
	for (;;) {
		const c = pick(1);
		on[c] = 0;
		touch(c, -1);
		const v = pick(0);
		on[v] = 1;
		touch(v, 1);
		if (v === c) break;
	}
	const rank = new Int32Array(n);
	const start = on.slice();
	const startEnergy = energy.slice();
	// below the seed: strip the tightest clusters, highest rank first
	for (let r = ones - 1; r >= 0; r--) {
		const c = pick(1);
		on[c] = 0;
		touch(c, -1);
		rank[c] = r;
	}
	// up to half: fill the largest voids
	on.set(start);
	energy.set(startEnergy);
	const half = n >> 1;
	for (let r = ones; r < half; r++) {
		const v = pick(0);
		on[v] = 1;
		touch(v, 1);
		rank[v] = r;
	}
	// past half the empty cells are the minority: measure their energy instead and fill their tightest clusters first,
	// or the upper levels clump into worms
	energy.fill(0);
	for (let i = 0; i < n; i++) if (!on[i]) touch(i, 1);
	for (let r = half; r < n; r++) {
		let c = -1;
		for (let i = 0; i < n; i++) if (!on[i] && (c < 0 || energy[i] > energy[c])) c = i;
		on[c] = 1;
		touch(c, -1);
		rank[c] = r;
	}
	blue = new Float32Array(n);
	for (let i = 0; i < n; i++) blue[i] = (rank[i] + 0.5) / n;
	return blue;
}

/** The blue-noise threshold at a cell, 0 < t < 1. */
export const grain = (x: number, y: number) => blueNoise()[(y & (BN - 1)) * BN + (x & (BN - 1))];

export const dpr = () => (typeof devicePixelRatio === 'number' && devicePixelRatio > 0 ? devicePixelRatio : 1);

function canvas(w: number, h: number) {
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	return c;
}

const tiles = new Map<string, string>();

/**
 * A repeating 8×8-cell tile where the cells under `level` (0–64) are painted `color`: a uniform ordered dither.
 * Used as a mask (white) for dissolves and as a screen-door pattern for see-through panes.
 */
export function levelTile(level: number, dotDev = 2, color = '#fff'): { url: string; css: number } {
	const ratio = dpr();
	const key = `${level}|${dotDev}|${color}`;
	let url = tiles.get(key);
	if (!url) {
		const size = 8 * dotDev;
		const c = canvas(size, size);
		const g = c.getContext('2d')!;
		g.fillStyle = color;
		for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (BAYER8[y * 8 + x] < level) g.fillRect(x * dotDev, y * dotDev, dotDev, dotDev);
		url = c.toDataURL();
		tiles.set(key, url);
	}
	return { url, css: (8 * dotDev) / ratio };
}

/**
 * A strip that repeats along x: ordered dither in `color`, densest (`foot`, 0–1) at the bottom and thinning to nothing
 * `height` CSS px up. Selected and hover states wear it anchored at the foot, so the accent rises through the row.
 */
export function rampTile(height: number, foot: number, color: string, dotDev = 2): { url: string; w: number; h: number } {
	const ratio = dpr();
	const rows = Math.max(1, Math.round((height * ratio) / dotDev));
	const key = `ramp|${rows}|${foot}|${dotDev}|${color}`;
	let url = tiles.get(key);
	if (!url) {
		const c = canvas(8 * dotDev, rows * dotDev);
		const g = c.getContext('2d')!;
		g.fillStyle = color;
		for (let y = 0; y < rows; y++) {
			// 0 at the top row, 1 at the foot; eased so the foot holds and the top fades out
			const v = (y + 0.5) / rows;
			const d = foot * v * v;
			for (let x = 0; x < 8; x++) if (d > threshold(x, y)) g.fillRect(x * dotDev, y * dotDev, dotDev, dotDev);
		}
		url = c.toDataURL();
		tiles.set(key, url);
	}
	return { url, w: (8 * dotDev) / ratio, h: (rows * dotDev) / ratio };
}

export type Side = 'top' | 'bottom' | 'left' | 'right';

/**
 * A dithered fade for `mask-image` along a scroll edge: empty at `side`, opaque `length` CSS px in. It repeats along
 * the edge, so one strip serves any width.
 */
export function fadeMask(side: Side, length: number, dotDev = 2): { image: string; size: string; repeat: string; position: string } {
	const ratio = dpr();
	const key = `fade|${side}|${length}|${dotDev}|${ratio}`;
	let url = tiles.get(key);
	const along = 8 * dotDev;
	const across = Math.max(dotDev, Math.round((length * ratio) / dotDev) * dotDev);
	const vertical = side === 'top' || side === 'bottom';
	if (!url) {
		const c = vertical ? canvas(along, across) : canvas(across, along);
		const g = c.getContext('2d')!;
		g.fillStyle = '#fff';
		const cells = across / dotDev;
		for (let i = 0; i < cells; i++) {
			// distance in from the edge, 0 at the edge; eased so the content side stays nearly solid
			const d = (i + 0.5) / cells;
			const v = d * d * (3 - 2 * d);
			for (let j = 0; j < 8; j++) {
				if (v <= threshold(j, i)) continue;
				const at = side === 'top' || side === 'left' ? i : cells - 1 - i;
				if (vertical) g.fillRect(j * dotDev, at * dotDev, dotDev, dotDev);
				else g.fillRect(at * dotDev, j * dotDev, dotDev, dotDev);
			}
		}
		url = c.toDataURL();
		tiles.set(key, url);
	}
	const cssAlong = along / ratio;
	const cssAcross = across / ratio;
	return {
		image: `url(${url})`,
		size: vertical ? `${cssAlong}px ${cssAcross}px` : `${cssAcross}px ${cssAlong}px`,
		repeat: vertical ? 'repeat-x' : 'repeat-y',
		position: side
	};
}

export function reducedMotion(): boolean {
	return document.documentElement.dataset.motion === 'reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function setMask(node: HTMLElement, image: string, size: string) {
	node.style.setProperty('mask-image', image);
	node.style.setProperty('-webkit-mask-image', image);
	node.style.setProperty('mask-size', size);
	node.style.setProperty('-webkit-mask-size', size);
}

/**
 * Svelte transition: the element arrives (or leaves) through the ordered dither, cell by cell, instead of fading.
 * Reduced motion: no transition at all.
 */
export function dissolve(node: HTMLElement, { duration = 220, delay = 0, dot = 2 }: { duration?: number; delay?: number; dot?: number } = {}) {
	if (reducedMotion()) return { duration: 0 };
	const steps = Array.from({ length: 65 }, (_, k) => levelTile(k, dot));
	return {
		delay,
		duration,
		tick: (t: number) => {
			const k = Math.round(t * 64);
			if (k >= 64) {
				setMask(node, '', '');
				return;
			}
			setMask(node, `url(${steps[k].url})`, `${steps[k].css}px ${steps[k].css}px`);
		}
	};
}
