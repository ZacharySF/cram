// Generates every CRAM logo option as pixel-grid SVGs.
// Each option has a master mark on a 32×32 grid (64 px and up) and a hand-tuned 16×16 mark (favicon, 16 and 32 px),
// plus lockups with the Geist Pixel CRAM wordmark (outlined, so the files need no font) for dark and light grounds.
// Run: node tools/gen.mjs   (writes options/<slug>/*.svg and current/*.svg)
import fs from 'node:fs';
import path from 'node:path';
import opentype from 'opentype.js';

const ROOT = path.resolve(import.meta.dirname, '..');

// ── colour: oklch → sRGB hex ──
export function oklch(L, C, h) {
	const a = C * Math.cos((h * Math.PI) / 180), b = C * Math.sin((h * Math.PI) / 180);
	const l_ = L + 0.3963377774 * a + 0.2158037573 * b, m_ = L - 0.1055613458 * a - 0.0638541728 * b, s_ = L - 0.0894841775 * a - 1.291485548 * b;
	const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3;
	const lin = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
	const enc = (v) => { v = Math.min(1, Math.max(0, v)); v = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055; return Math.round(v * 255).toString(16).padStart(2, '0'); };
	return '#' + lin.map(enc).join('');
}
export const P = {
	ground: oklch(0.07, 0.012, 255), // the app's field
	tile: oklch(0.17, 0.022, 258), // the mark's square pane
	well: oklch(0.11, 0.016, 258), // a recess inside the tile
	ink: oklch(0.95, 0.008, 255),
	ink3: oklch(0.6, 0.02, 255),
	dim: oklch(0.36, 0.025, 258),
	coral: oklch(0.72, 0.15, 32),
	apricot: oklch(0.83, 0.11, 68),
	sky: oklch(0.78, 0.09, 228),
	paper: oklch(0.965, 0.006, 255), // light ground
	inkOnPaper: oklch(0.2, 0.03, 258)
};

// ── the app's 8×8 Bayer matrix (web/src/lib/dx/dither.ts) ──
const BAYER = (() => { let m = [[0]]; for (let n = 1; n < 8; n *= 2) { const x = Array.from({ length: n * 2 }, () => Array(n * 2).fill(0)); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = m[i][j] * 4; x[i][j] = v; x[i][j + n] = v + 2; x[i + n][j] = v + 3; x[i + n][j + n] = v + 1; } m = x; } return m.flat(); })();
export const thr = (x, y) => (BAYER[(y & 7) * 8 + (x & 7)] + 0.5) / 64;
const thr2 = (x, y) => thr(y + 3, x + 5); // a second, decorrelated threshold for picking hues
export const RAMP = [P.coral, P.apricot, P.sky];
/** Dithered colour along coral → apricot → sky: never a blend, always one of the three. */
export function ramp(t, x, y, stops = RAMP) {
	t = Math.min(1, Math.max(0, t)) * (stops.length - 1);
	const i = Math.min(stops.length - 2, Math.floor(t));
	return thr2(x, y) < t - i ? stops[i + 1] : stops[i];
}

// ── pixel grid ──
export class Grid {
	constructor(n) { this.n = n; this.px = Array(n * n).fill(null); }
	set(x, y, c) { if (x >= 0 && y >= 0 && x < this.n && y < this.n) this.px[y * this.n + x] = c; }
	get(x, y) { return x >= 0 && y >= 0 && x < this.n && y < this.n ? this.px[y * this.n + x] : null; }
	rect(x0, y0, w, h, c) { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) this.set(x, y, typeof c === 'function' ? c(x, y) : c); }
	/** Bresenham line, calling `fn(x, y)` per pixel. */
	line(x0, y0, x1, y1, fn) {
		const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
		let e = dx + dy;
		for (;;) { fn(x0, y0); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
	}
	/** Paint where density(x,y) beats the Bayer threshold. */
	dither(x0, y0, w, h, density, color) { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (density(x, y) > thr(x, y)) this.set(x, y, typeof color === 'function' ? color(x, y) : color); }
	/** Draw ASCII art: each char maps through `key` (space or '.' = untouched). */
	art(x0, y0, rows, key) { rows.forEach((r, y) => [...r].forEach((ch, x) => { const k = key[ch], c = typeof k === 'function' ? k(x0 + x, y0 + y) : k; if (c !== undefined) this.set(x0 + x, y0 + y, c); })); }
	/** The mark's square: a pane with stepped (pixel-rounded) corners. */
	tile(c = P.tile) {
		const n = this.n; this.rect(0, 0, n, n, c);
		const cut = n >= 32 ? [[0, 0], [1, 0], [0, 1]] : [[0, 0]];
		for (const [dx, dy] of cut) { this.set(dx, dy, null); this.set(n - 1 - dx, dy, null); this.set(dx, n - 1 - dy, null); this.set(n - 1 - dx, n - 1 - dy, null); }
	}
	/** Horizontal runs per colour, as one <path> per colour; `map` swaps colours (e.g. ink for a light ground). */
	paths(map = (c) => c) {
		const by = new Map();
		for (let y = 0; y < this.n; y++) {
			let x = 0;
			while (x < this.n) {
				const c = map(this.get(x, y)); if (!c) { x++; continue; }
				let e = x + 1; while (e < this.n && map(this.get(e, y)) === c) e++;
				(by.get(c) ?? by.set(c, []).get(c)).push(`M${x} ${y}h${e - x}v1h-${e - x}z`);
				x = e;
			}
		}
		return [...by].map(([c, d]) => `<path fill="${c}" d="${d.join('')}"/>`).join('');
	}
}

// ── the wordmark: Geist Pixel "CRAM", outlined, 1 font pixel (38 units) = 1 grid unit, cap height 19 ──
const fontBuf = fs.readFileSync(path.join(import.meta.dirname, 'geist-pixel-latin-400-normal.woff'));
const font = opentype.parse(fontBuf.buffer.slice(fontBuf.byteOffset, fontBuf.byteOffset + fontBuf.length));
const MOD = 38, CAP = 722 / MOD;
export function wordmark(x0, top, color) {
	let pen = 0, d = '', left = null;
	for (const ch of 'CRAM') {
		const g = font.charToGlyph(ch);
		const bb = g.getBoundingBox();
		if (left === null) left = bb.x1; // sit the C's ink on x0
		for (const c of g.path.commands) {
			const X = (v) => +(x0 + (pen + v - left) / MOD).toFixed(3), Y = (v) => +(top + (722 - v) / MOD).toFixed(3);
			if (c.type === 'M') d += `M${X(c.x)} ${Y(c.y)}`;
			else if (c.type === 'L') d += `L${X(c.x)} ${Y(c.y)}`;
			else if (c.type === 'Z') d += 'Z';
			else throw new Error('curve in pixel font: ' + c.type);
		}
		pen += g.advanceWidth;
	}
	const last = font.charToGlyph('M');
	const width = (pen - last.advanceWidth + last.getBoundingBox().x2 - left) / MOD;
	return { svg: `<path fill="${color}" fill-rule="nonzero" d="${d}"/>`, width };
}

export const svg = (w, h, body, title) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * 16}" height="${h * 16}" shape-rendering="crispEdges"><title>${title}</title>${body}</svg>\n`;

// ═══════════════════════ the options ═══════════════════════

/** 1. Recall curve: the sawtooth from the README hero. Recall decays toward the target, each review (an ink point)
 *  lifts it back, gaps grow, and on exam day it is still high. Coral, apricot, sky per stretch, dithering to the floor. */
function recall(n) {
	const g = new Grid(n); g.tile();
	const L = n === 32 ? { x0: 3, top: 7, target: 17, bottom: 27, w: [6, 8, 12], endHi: 0.45 } : { x0: 2, top: 3, target: 8, bottom: 13, w: [3, 4, 5], endHi: 0.5 };
	const tops = [];
	let x = L.x0;
	L.w.forEach((w, i) => {
		const last = i === L.w.length - 1;
		for (let t = 0; t < w; t++) {
			const k = last ? 1.1 : 2.2; // the last tooth forgets slowest
			let f = (1 - Math.exp((-k * t) / (w - 1))) / (1 - Math.exp(-k));
			if (last) f *= L.endHi;
			tops.push({ x: x + t, y: Math.round(L.top + (L.target - L.top) * f), tooth: i });
		}
		x += w;
	});
	for (const { x, y, tooth } of tops) {
		// solid rows from the curve down in the tooth's colour, then Bayer dither thinning to the floor
		const solid = n === 32 ? 4 : 3;
		for (let yy = y; yy <= L.bottom; yy++) {
			const dd = yy - y + 1, rest = (dd - solid) / Math.max(1, L.bottom - y + 1 - solid);
			const on = n === 32 ? dd <= solid || 0.85 - rest * 0.8 > thr(x, yy) : dd <= solid || (x + yy) % 2 === 0;
			if (on) g.set(x, yy, RAMP[tooth]);
		}
	}
	// each review is an ink point at the top of a tooth, as in the hero
	tops.forEach(({ x, y }, i) => { if (i === 0 || tops[i - 1].tooth !== tops[i].tooth) g.set(x, y, P.ink); });
	return g;
}

/** 2. Deck: three square cards fanned back-to-front. Density is recency: the front card is solid coral, the ones
 *  behind thin out in dither (apricot, then sky), the way older cards fade until they come back up. */
function deck(n) {
	const g = new Grid(n); g.tile();
	const c = n === 32 ? { size: 16, at: [[12, 4], [8, 8], [4, 12]], gap: 1 } : { size: 8, at: [[6, 2], [4, 4], [2, 6]], gap: 1 };
	const looks = [
		{ col: P.sky, d: n === 32 ? 0.4 : 0.5 },
		{ col: P.apricot, d: n === 32 ? 0.72 : 0.75 },
		{ col: P.coral, d: 1.1 }
	];
	c.at.forEach(([x, y], i) => {
		const { col, d } = looks[i];
		// clear a gap ring so each card reads as its own pane
		g.rect(x - c.gap, y - c.gap, c.size + 2 * c.gap, c.size + 2 * c.gap, P.tile);
		g.rect(x, y, c.size, c.size, P.well);
		// a solid edge on top and right (the visible lip), dithered face
		g.dither(x, y, c.size, c.size, () => d, col);
		g.rect(x, y, c.size, 1, col); g.rect(x + c.size - 1, y, 1, c.size, col);
		if (i === 2) g.rect(x, y, 1, c.size, col), g.rect(x, y + c.size - 1, c.size, 1, col);
	});
	return g;
}

/** 3. Brain: a side-view pixel brain, its gyri drawn by a grid of wavy folds, with the stem below. The front is solid
 *  coral; toward the back it dithers into apricot and sky and thins out: memory held and memory fading in one shape. */
function brain(n) {
	const g = new Grid(n); g.tile();
	const s = n / 32, big = n === 32;
	const ell = (cx, cy, rx, ry) => (x, y) => ((x + 0.5) / s - cx) ** 2 / rx ** 2 + ((y + 0.5) / s - cy) ** 2 / ry ** 2 <= 1;
	const body = ell(16, 13, 12.6, 9), temporal = ell(13.5, 17, 9, 4.6), occipital = ell(22, 14.5, 6.4, 5.2);
	const inside = (x, y) => (body(x, y) && (y + 0.5) / s < 17.5) || temporal(x, y) || occipital(x, y);
	// folds: two wavy runs front to back, short wavy runs between them, in grid units then scaled
	const wave = big
		? [['h', 5, 27, (x) => 9.5 + 1.2 * Math.sin(x * 0.9)], ['h', 4, 21, (x) => 15.2 + 1.2 * Math.sin(x * 0.9 + 2)],
			['v', 4, 9, (y) => 11 + Math.sin(y * 1.2)], ['v', 4, 9, (y) => 19.5 + Math.sin(y * 1.2 + 1)],
			['v', 10, 15, (y) => 15 + Math.sin(y * 1.2 + 2)], ['v', 10, 16, (y) => 23.5 + Math.sin(y * 1.2)],
			['v', 16, 21, (y) => 9.5 + Math.sin(y * 1.2)], ['v', 16, 20, (y) => 17.5 + Math.sin(y * 1.2 + 1)]]
		: [['h', 1, 14, (x) => 4.6 + Math.sin(x * 1.3)], ['h', 1, 11, (x) => 8 + Math.sin(x * 1.3 + 2)], ['v', 2, 4, () => 7], ['v', 5, 7, () => 11]];
	const fold = new Set();
	for (const [dir, a0, a1, f] of wave) {
		let prev = null;
		for (let a = a0; a <= a1; a++) {
			const p = dir === 'h' ? [a, Math.round(f(a))] : [Math.round(f(a)), a];
			if (prev) g.line(...prev, ...p, (x, y) => fold.add(`${x},${y}`));
			prev = p;
		}
	}
	const near = (x, y) => inside(x, y) || inside(x, y - 1) || inside(x - 1, y) || inside(x + 1, y);
	const stem = (x, y) => { const py = (y + 0.5) / s, x0 = 17.6 + (py - 20) * 0.4; return py > 20 && py < 27.5 && (x + 0.5) / s > x0 && (x + 0.5) / s < x0 + (big ? 2.4 : 2.8) && !near(x, y); };
	const [x0, x1] = [3.4 * s, 28.6 * s];
	for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
		if (stem(x, y)) { g.set(x, y, P.ink3); continue; }
		if (!inside(x, y) || fold.has(`${x},${y}`)) continue;
		const t = (x + 0.5 - x0) / (x1 - x0);
		if (big) {
			const dens = t < 0.55 ? 1.1 : 1.1 - ((t - 0.55) / 0.45) * 0.65;
			if (dens > thr(x, y)) g.set(x, y, ramp(Math.max(0, (t - 0.25) / 0.75), x, y));
		} else if (t < 0.45) g.set(x, y, P.coral);
		else if (t < 0.7) g.set(x, y, P.apricot);
		else if ((x + y) % 2 === 0 || t < 0.8) g.set(x, y, P.sky);
	}
	return g;
}

/** 4. Dithered C: a heavy pixel C in the wordmark's construction (stepped corners, square terminals), filled with the
 *  Dusk ramp top to bottom. The two terminals dissolve in dither: the letter is the thing you are holding on to. */
function monogram(n) {
	const g = new Grid(n); g.tile();
	const m = n === 32 ? { o: [5, 5, 22, 22], th: 6, r: [3, 2, 1], openY: [12, 19], openX: 19, fade: 6 } : { o: [2, 2, 12, 12], th: 3, r: [1], openY: [6, 9], openX: 9, fade: 3 };
	const [ox, oy, ow, oh] = m.o;
	const inside = (x, y, x0, y0, w, h, steps) => {
		if (x < x0 || y < y0 || x >= x0 + w || y >= y0 + h) return false;
		// stepped corners: steps[i] pixels removed on row i from each corner
		for (let i = 0; i < steps.length; i++) {
			const rowTop = y === y0 + i, rowBot = y === y0 + h - 1 - i;
			if (rowTop || rowBot) if (x < x0 + steps[i] || x >= x0 + w - steps[i]) return false;
		}
		return true;
	};
	const inner = [ox + m.th, oy + m.th, ow - 2 * m.th, oh - 2 * m.th];
	const innerSteps = n === 32 ? [1] : [];
	for (let y = oy; y < oy + oh; y++) for (let x = ox; x < ox + ow; x++) {
		if (!inside(x, y, ox, oy, ow, oh, m.r)) continue;
		if (inside(x, y, ...inner, innerSteps)) continue;
		if (x >= m.openX && y >= m.openY[0] && y <= m.openY[1]) continue;
		const t = (y - oy) / (oh - 1);
		// terminals: the last `fade` columns of each arm thin out toward the opening
		const end = ox + ow - 1;
		const inArm = y < m.openY[0] || y > m.openY[1];
		const k = inArm ? Math.max(0, x - (end - m.fade)) / m.fade : 0;
		if (n === 32) {
			const d = 1.05 - k * 0.8;
			if (d > thr(x, y)) g.set(x, y, ramp(t, x, y));
		} else {
			const col = t < 0.34 ? P.coral : t < 0.67 ? P.apricot : P.sky;
			if (k < 0.7 || (x + y) % 2 === 0) g.set(x, y, col);
		}
	}
	return g;
}

/** 5. Hourglass: time to the exam. Coral sand drains from the top bulb, falls as a dotted stream and settles below in
 *  sky, its surface the shape of a forgetting curve. Solid ink caps, hairline glass. */
function hourglass(n) {
	const g = new Grid(n); g.tile();
	if (n === 32) {
		g.rect(7, 4, 18, 2, P.ink); g.rect(7, 26, 18, 2, P.ink);
		// glass: half-width per row, top half narrowing to the neck at rows 15–16
		const half = (y) => { const d = y <= 15 ? 15 - y : y - 16; return Math.round(1 + 7.2 * Math.pow(Math.min(d, 9) / 9, 0.75)); };
		for (let y = 6; y <= 25; y++) { const h = half(y); g.set(15 - h, y, P.ink3); g.set(16 + h, y, P.ink3); }
		const inside = (x, y) => { const h = half(y); return x > 15 - h && x < 16 + h; };
		// top sand: rows 10–15, solid toward the neck, thinning at its surface (it is draining)
		for (let y = 10; y <= 15; y++) for (let x = 0; x < 32; x++) if (inside(x, y) && [0.45, 0.8, 1.1, 1.1, 1.1, 1.1][y - 10] > thr(x, y)) g.set(x, y, ramp(((y - 10) / 5) * 0.4, x, y));
		// stream through the neck: two-wide grains, every other row
		for (let y = 17; y <= 19; y += 2) g.set(15, y, P.apricot), g.set(16, y, P.apricot);
		// bottom pile: its surface is a decay curve falling away from the centre
		for (let x = 0; x < 32; x++) {
			const surf = Math.round(19 + 5 * (1 - Math.exp(-Math.abs(x - 15.5) / 3.2)));
			for (let y = surf; y <= 25; y++) if (inside(x, y)) g.set(x, y, ramp(0.55 + ((y - 20) / 5) * 0.45, x, y));
		}
	} else {
		g.art(0, 0, [
			'................',
			'...##########...',
			'....g......g....',
			'....g.cccc.g....',
			'.....g.cc.g.....',
			'......gccg......',
			'.......gg.......',
			'.......aa.......',
			'......g..g......',
			'.....g.a..g.....',
			'....g..ss..g....',
			'....gssssssg....',
			'...##########...',
			'................',
			'................',
			'................'
		], { '#': P.ink, g: P.ink3, c: P.coral, a: P.apricot, s: P.sky });
	}
	return g;
}

/** 6. Study map: the course as a graph. Two mastered units (coral, apricot) feed the one you are learning (sky,
 *  half dithered), which feeds the exam, an open ink square. Hairline edges, square nodes, reads as a forward arrow. */
function graph(n) {
	const g = new Grid(n); g.tile();
	if (n === 32) {
		const S = 7;
		const A = [4, 4], B = [4, 21], C = [13, 12], D = [22, 12];
		// edges first (ink3 hairlines): A → C, B → C as elbows, C → D straight
		g.rect(11, 7, 1, 1, P.ink3); g.rect(11, 7, 1, 9, P.ink3); g.rect(11, 15, 2, 1, P.ink3);
		g.rect(11, 16, 1, 9, P.ink3); g.rect(11, 24, 1, 1, P.ink3);
		g.rect(20, 15, 2, 1, P.ink3);
		g.rect(A[0] + S, 7, 1, 1, P.ink3); g.rect(B[0] + S, 24, 1, 1, P.ink3);
		g.rect(...A, S, S, P.coral);
		g.rect(...B, S, S, P.apricot);
		g.rect(...C, S, S, P.well);
		g.dither(...C, S, S, (x, y) => 0.3 + ((y - C[1]) / (S - 1)) * 0.85, P.sky);
		g.rect(C[0], C[1] + S - 1, S, 1, P.sky);
		g.rect(...D, S, S, P.ink); g.rect(D[0] + 1, D[1] + 1, S - 2, S - 2, P.well);
	} else {
		g.art(0, 0, [
			'................',
			'................',
			'.aaa............',
			'.aaa-...........',
			'.aaa-...........',
			'....-...........',
			'....-.zzzz.kkkk.',
			'....-.ssss.k..k.',
			'....--ssss-k..k.',
			'....-.ssss.kkkk.',
			'....-...........',
			'.bbb-...........',
			'.bbb-...........',
			'.bbb............',
			'................',
			'................'
		], { a: P.coral, b: P.apricot, s: P.sky, z: (x, y) => ((x + y) % 2 === 0 ? P.sky : undefined), k: P.ink, '-': P.ink3 });
	}
	return g;
}

export const OPTIONS = [
	{ slug: 'recall-curve', name: 'Recall curve', fn: recall, line: 'The sawtooth from the README hero: recall decays, each review (an ink point) lifts it back, the gaps grow, and on exam day it is still high. Coral, apricot, then sky, dithering away toward the floor.' },
	{ slug: 'deck', name: 'Deck', fn: deck, line: 'Three square cards fanned back to front. Dither density is recency: the front card is solid coral, older ones thin out into apricot and sky.' },
	{ slug: 'brain', name: 'Brain', fn: brain, line: 'A side-view pixel brain with wavy folds and a stem, solid coral at the front and dissolving into apricot and sky toward the back: memory held and memory fading.' },
	{ slug: 'dithered-c', name: 'Dithered C', fn: monogram, line: 'A heavy pixel C built like the wordmark, filled with the Dusk ramp top to bottom; both terminals dissolve in Bayer dither.' },
	{ slug: 'hourglass', name: 'Hourglass', fn: hourglass, line: 'Time to the exam. Coral sand drains from the top, falls as a dotted stream and settles in sky below, its surface shaped like a forgetting curve.' },
	{ slug: 'study-map', name: 'Study map', fn: graph, line: 'The course as a graph: two mastered units feed the one you are learning, which feeds the exam, an open square. Reads as an arrow forward.' }
];

// ── write ──
export function lockup(markGrid, color, title, map) {
	const gap = 8, top = 7;
	const w = wordmark(32 + gap, top, color);
	const W = Math.ceil(32 + gap + w.width);
	return svg(W, 32, `<g>${markGrid.paths(map)}</g>${w.svg}`, title);
}
function writeOption({ slug, name, fn }) {
	const dir = path.join(ROOT, 'options', slug); fs.mkdirSync(dir, { recursive: true });
	const big = fn(32), small = fn(16);
	fs.writeFileSync(path.join(dir, 'mark.svg'), svg(32, 32, big.paths(), `CRAM, ${name}`));
	fs.writeFileSync(path.join(dir, 'mark-16.svg'), svg(16, 16, small.paths(), `CRAM, ${name} (16 px)`));
	fs.writeFileSync(path.join(dir, 'lockup-dark.svg'), lockup(big, P.ink, `CRAM, ${name} with wordmark, for dark grounds`));
	fs.writeFileSync(path.join(dir, 'lockup-light.svg'), lockup(big, P.inkOnPaper, `CRAM, ${name} with wordmark, for light grounds`));
}
function writeCurrent() {
	const dir = path.join(ROOT, 'current'); fs.mkdirSync(dir, { recursive: true });
	const wd = wordmark(0, 0, P.ink), wl = wordmark(0, 0, P.inkOnPaper);
	const W = Math.ceil(wd.width);
	fs.writeFileSync(path.join(dir, 'wordmark-dark.svg'), svg(W, Math.ceil(CAP), wd.svg, 'CRAM wordmark, for dark grounds'));
	fs.writeFileSync(path.join(dir, 'wordmark-light.svg'), svg(W, Math.ceil(CAP), wl.svg, 'CRAM wordmark, for light grounds'));
	// today's favicon (web/static/favicon.svg at 66103d4), copied verbatim
	fs.writeFileSync(path.join(dir, 'favicon.svg'), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges"><rect width="16" height="16" fill="#06080c"/><g fill="#e9a07f"><rect x="3" y="3" width="2" height="2"/><rect x="7" y="3" width="2" height="2"/><rect x="11" y="3" width="2" height="2"/><rect x="3" y="7" width="2" height="2"/><rect x="7" y="7" width="2" height="2"/><rect x="3" y="11" width="2" height="2"/></g></svg>\n');
}

if (import.meta.main ?? process.argv[1] === import.meta.filename) {
	OPTIONS.forEach(writeOption);
	writeCurrent();
	fs.writeFileSync(path.join(ROOT, 'tools', 'palette.json'), JSON.stringify(P, null, 2) + '\n');
	console.log('wrote', OPTIONS.length, 'options + current');
}
