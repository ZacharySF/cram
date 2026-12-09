// Round 3: modern vector marks. Smooth geometry on a 64-unit master with an ordered Bayer dither as the one accent, and
// a separate 16-unit drawing for 16 and 32 px where the dither becomes a two-tone split or a few crisp pixels. Every
// mark comes in Dusk colours for dark and light grounds, mono white and mono ink, as an app-icon tile, and in lockups
// with two wordmarks: the Geist Pixel CRAM and a clean Geist Bold CRAM.
//
// The dither is real ordered dither, the app's way (web/src/lib/dx/dither.ts): gapless square cells on the OUTPUT pixel
// grid, thresholded against the 8×8 Bayer matrix, masked by the vector shape so the silhouette stays smooth. Because the
// cells live on output pixels, each master is written per size (mark-<size>.svg) and must be shown at that size or an
// integer multiple of it; scaling a dithered SVG by any other factor smears it.
// Run: node tools/gen3.mjs   (writes options-3/<slug>/*.svg)
import fs from 'node:fs';
import path from 'node:path';
import opentype from 'opentype.js';
import { P, oklch, thr } from './gen.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');

// ── colour sets: a = mastered, b = second mastered, s = learning, k = exam / ink, e = edges ──
export const DARK = { a: P.coral, b: P.apricot, s: P.sky, k: P.ink, e: P.ink, eo: 0.32, on: P.ink };
// on paper the light Dusk tones lose contrast, so the same hues go deeper
export const LIGHT = { a: oklch(0.64, 0.16, 32), b: oklch(0.72, 0.13, 62), s: oklch(0.6, 0.1, 228), k: P.inkOnPaper, e: P.inkOnPaper, eo: 0.3, on: P.ink };
// `on`: what sits on a tile filled with `a` (the inverted marks)
const mono = (c, on) => ({ a: c, b: c, s: c, k: c, e: c, eo: 0.35, on });
export const SETS = { dark: DARK, light: LIGHT, 'mono-white': mono(P.ink, P.ground), 'mono-ink': mono(P.inkOnPaper, P.paper) };

// ── geometry helpers (SVG strings) ──
export const f = (v) => +v.toFixed(3);
export const disc = (cx, cy, r, c) => `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="${c}"/>`;
/** A ring whose OUTER radius is r, stroke w. */
export const ring = (cx, cy, r, w, c) => `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r - w / 2)}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
export const rrect = (x, y, w, h, r, c) => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${f(r)}" fill="${c}"/>`;
export const rframe = (x, y, w, h, r, sw, c) => `<rect x="${f(x + sw / 2)}" y="${f(y + sw / 2)}" width="${f(w - sw)}" height="${f(h - sw)}" rx="${f(r - sw / 2)}" fill="none" stroke="${c}" stroke-width="${sw}"/>`;
export const stroke = (d, w, c, o = 1, cap = 'round') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="${cap}" stroke-linejoin="round"${o < 1 ? ` stroke-opacity="${o}"` : ''}/>`;
export const fill = (d, c) => `<path d="${d}" fill="${c}"/>`;
/** Arc path on circle (cx, cy, R) from angle a0 to a1 in degrees (SVG: y down, 0° = right, negative = upward). */
export function arc(cx, cy, R, a0, a1) {
	const p = (a) => [cx + R * Math.cos((a * Math.PI) / 180), cy + R * Math.sin((a * Math.PI) / 180)];
	const [x0, y0] = p(a0), [x1, y1] = p(a1);
	const large = Math.abs(a1 - a0) > 180 ? 1 : 0, sweep = a1 > a0 ? 1 : 0;
	return `M${f(x0)} ${f(y0)}A${R} ${R} 0 ${large} ${sweep} ${f(x1)} ${f(y1)}`;
}
/** The output grid the next dither is drawn on: k output px per master unit, and the cell pitch in output px. */
let RC = { k: 8, pitch: 4 };
export const setGrid = (k, pitch) => { RC = { k, pitch }; };
let maskN = 0;
/** Cell pitch for a mark drawn `px` wide: one device pixel when small, coarser cells only where there is room to see them. */
export const pitchFor = (px) => (px >= 300 ? 4 : px >= 100 ? 2 : 1);
/** Ordered dither: gapless square cells of RC.pitch output px, lit where density (in master units) beats the Bayer
 *  threshold of that cell, and masked by `mask` (white SVG shapes in master units) so the edge follows the vector shape.
 *  The cells are drawn in output pixels (scale 1/k inside the k-scaled mark), crisp-edged, so none lands between two
 *  pixels. `c` is a colour or a function (x, y, gx, gy) → colour, x and y in master units. `box` limits the cells. */
export function dots(mask, density, c, { x0 = 0, y0 = 0, x1 = 64, y1 = 64 } = {}) {
	const { k, pitch } = RC;
	const by = new Map();
	for (let gy = Math.floor((y0 * k) / pitch); gy * pitch < y1 * k; gy++)
		for (let gx = Math.floor((x0 * k) / pitch); gx * pitch < x1 * k; gx++) {
			const x = ((gx + 0.5) * pitch) / k, y = ((gy + 0.5) * pitch) / k;
			if (density(x, y) <= thr(gx, gy)) continue;
			const col = typeof c === 'function' ? c(x, y, gx, gy) : c;
			by.set(col, (by.get(col) || '') + `M${gx * pitch} ${gy * pitch}h${pitch}v${pitch}h-${pitch}z`);
		}
	if (!by.size) return '';
	const id = `dm${++maskN}`;
	return `<mask id="${id}" maskUnits="userSpaceOnUse" x="-8" y="-8" width="${f(64 * k + 16)}" height="${f(64 * k + 16)}"><g transform="scale(${f(k)})">${mask}</g></mask>` +
		`<g transform="scale(${1 / k})" mask="url(#${id})" shape-rendering="crispEdges">${[...by].map(([col, d]) => `<path fill="${col}" d="${d}"/>`).join('')}</g>`;
}
export const W = 'white';
/** Lower half of a disc (the 16 px "learning" two-tone split). */
const halfDisc = (cx, cy, r, c) => fill(`M${f(cx - r)} ${f(cy)}A${r} ${r} 0 0 0 ${f(cx + r)} ${f(cy)}Z`, c);
/** A learning node: a ring with dither rising from the bottom inside it (master), or a ring half filled (small). */
function learning(cx, cy, r, w, c, small) {
	if (small) return ring(cx, cy, r, w, c) + halfDisc(cx, cy, r - w + 0.01, c);
	const ri = r - w - 1;
	return ring(cx, cy, r, w, c) + dots(disc(cx, cy, ri, W), (x, y) => 0.1 + ((y - (cy - ri)) / (2 * ri)) * 1.0, c, { x0: cx - r, y0: cy - r, x1: cx + r, y1: cy + r });
}

// ═══════════════════════ the options ═══════════════════════
// Each returns { master(c), small(c) }: SVG bodies on a 64 and a 16 unit square.

/** Study map, smoothed: a mastered unit and a unit being learned join on one curve into the exam. */
const map = {
	master: (c) =>
		stroke('M22 17C31 17 31 32 38 32H41M22 47C31 47 31 32 38 32', 4, c.e, c.eo) +
		disc(14, 17, 9, c.a) + learning(14, 47, 9, 4, c.s) + ring(50, 32, 9, 4, c.k),
	small: (c) =>
		stroke('M6 4C8.5 4 8 8 10 8M6 12C8.5 12 8 8 10 8', 1.5, c.e, c.eo + 0.15) +
		disc(4, 4, 3, c.a) + learning(4, 12, 3, 1.5, c.s, true) + ring(12.25, 8, 3.25, 1.5, c.k)
};

/** Rise: the same graph read bottom to top, the exam on top. */
const rise = {
	master: (c) =>
		stroke('M17 42C17 33 32 33 32 26V23M47 42C47 33 32 33 32 26', 4, c.e, c.eo) +
		disc(17, 50, 9, c.a) + learning(47, 50, 9, 4, c.s) + ring(32, 14, 9, 4, c.k),
	small: (c) =>
		stroke('M4 10C4 7.5 8 8 8 6M12 10C12 7.5 8 8 8 6', 1.5, c.e, c.eo + 0.15) +
		disc(4, 12.5, 3, c.a) + learning(12, 12.5, 3, 1.5, c.s, true) + ring(8, 3.75, 3.25, 1.5, c.k)
};

/** Track: what you know is a solid bar that dithers out along its leading edge, toward the exam ring. */
const track = {
	master: (c) =>
		fill('M12 23H31V41H12A9 9 0 0 1 12 23Z', c.a) +
		dots(`<rect x="30" y="23" width="11" height="18" fill="${W}"/>`, (x) => 1.0 - ((x - 31) / 10), c.a, { x0: 30, x1: 41, y0: 22, y1: 42 }) +
		ring(53, 32, 9, 4, c.k),
	small: (c) =>
		fill('M3 6H6V10H3A2 2 0 0 1 3 6Z', c.a) + fill('M6 6h1v1h-1zM7 7h1v1h-1zM6 8h1v1h-1zM7 9h1v1h-1z', c.a) + ring(12.25, 8, 3.25, 1.5, c.k)
};

/** Reach C: a heavy C in coral that dithers out at its lower end, open toward the exam ring sitting in its mouth. */
const reachC = {
	master: (c) => {
		const cx = 26, cy = 32, R = 18, w = 10;
		const ang = (x, y) => (Math.atan2(y - cy, x - cx) * 180) / Math.PI; // the dithered jaw runs from 127° down to 40°
		const at = (a) => [cx + R * Math.cos((a * Math.PI) / 180), cy + R * Math.sin((a * Math.PI) / 180)];
		return stroke(arc(cx, cy, R, -45, -233), w, c.a, 1, 'butt') + disc(...at(-45), w / 2, c.a) +
			dots(stroke(arc(cx, cy, R, 127, 40), w, W, 1, 'butt'), (x, y) => 1 - (127 - ang(x, y)) / 87, c.a, { x0: 2, x1: 50, y0: 30, y1: 60 }) +
			ring(51, 32, 9, 4, c.k);
	},
	// 16 px: the dissolving jaw becomes the same coral at low opacity, a crisp two-tone split
	small: (c) =>
		stroke(arc(6.75, 8, 4.75, -45, -225), 3, c.a) + stroke(arc(6.75, 8, 4.75, 135, 45), 3, c.a, 0.4, 'butt') + ring(13.25, 8, 2.5, 1.5, c.k)
};

/** Orbit C: a C whose stroke is the path; mastered in coral, then it dithers out, and the exam is the dot at its end. */
const orbitC = {
	master: (c) => {
		const cx = 33, cy = 32, R = 20, w = 10;
		const ang = (x, y) => (Math.atan2(y - cy, x - cx) * 180) / Math.PI; // the dithered stretch runs from 170° (left) down to 58°
		const at = (a) => [cx + R * Math.cos((a * Math.PI) / 180), cy + R * Math.sin((a * Math.PI) / 180)];
		return stroke(arc(cx, cy, R, -42, -190), w, c.a, 1, 'butt') + disc(...at(-42), w / 2, c.a) +
			dots(stroke(arc(cx, cy, R, 170, 58), w, W, 1, 'butt'), (x, y) => 1 - ((170 - ang(x, y)) / 112) * 0.92, c.s, { x0: 6, x1: 60, y0: 26, y1: 60 }) +
			disc(...at(44), w / 2, c.k);
	},
	small: (c) =>
		stroke(arc(8.5, 8, 5, -42, -185), 3.5, c.a, 1, 'round') + stroke(arc(8.5, 8, 5, 175, 72), 3.5, c.s, 1, 'butt') +
		disc(8.5 + 5 * Math.cos(0.75), 8 + 5 * Math.sin(0.75), 1.75, c.k)
};

/** Map C: the study map laid on a C. Mastered at the top terminal, learning at the back, the exam at the bottom terminal. */
const mapC = {
	master: (c) => {
		const cx = 34, cy = 32, R = 21;
		const at = (a) => [cx + R * Math.cos((a * Math.PI) / 180), cy + R * Math.sin((a * Math.PI) / 180)];
		// the edges stop short of each node, so no line shows through a ring
		const gap = (r) => ((r + 2) / R) * (180 / Math.PI);
		return stroke(arc(cx, cy, R, -48 - gap(8), -180 + gap(9)), 4, c.e, c.eo) + stroke(arc(cx, cy, R, -180 - gap(9), -312 + gap(8)), 4, c.e, c.eo) +
			disc(...at(-48), 8, c.a) + learning(...at(180), 9, 4, c.s) + ring(...at(48), 8, 4, c.k);
	},
	// 16 px: no arc; three nodes placed on a C read as one by adjacency
	small: (c) => disc(11.5, 3.5, 2.75, c.a) + learning(4, 8, 3.25, 1.5, c.s, true) + ring(11.5, 12.5, 3, 1.5, c.k)
};

export const OPTIONS3 = [
	{ slug: 'map', name: 'Map', ...map, line: 'The study map, smoothed: a mastered unit (coral) and a unit being learned (a sky ring filling up with dither) join on one curve into the exam, an open ring.' },
	{ slug: 'rise', name: 'Rise', ...rise, line: 'The same graph read bottom to top: two units below branch up into the exam ring on top.' },
	{ slug: 'track', name: 'Track', ...track, line: 'What you know is a solid coral bar that dithers out along its leading edge, toward the exam ring.' },
	{ slug: 'reach-c', name: 'Reach C', ...reachC, line: 'A heavy coral C that dithers out at its lower end, open toward the exam ring sitting in its mouth: the letter reaching for the goal.' },
	{ slug: 'orbit-c', name: 'Orbit C', ...orbitC, line: 'A C drawn as the path: coral where it is mastered, dithering out into sky, and the exam is the dot at its end.' },
	{ slug: 'map-c', name: 'Map C', ...mapC, line: 'The study map laid on a C: mastered at the top terminal, learning at the back of the C, the exam ring at the bottom terminal.' }
];

// ── wordmarks: outlined, so the files need no font ──
const load = (file) => { const b = fs.readFileSync(path.join(import.meta.dirname, file)); return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const PIXEL = load('geist-pixel-latin-400-normal.woff'), GEIST = load('fonts/geist-700.ttf');
/** "CRAM" with cap height `cap`, ink starting at x0, baseline y; `track` in em added between letters. */
export function word(font, x0, base, cap, color, track = 0) {
	const capU = font.tables.os2.sCapHeight || 722, size = (cap * font.unitsPerEm) / capU;
	const glyphs = [...'CRAM'].map((ch) => font.charToGlyph(ch));
	let x = 0, d = '', minX = Infinity, maxX = -Infinity;
	const paths = glyphs.map((g, i) => {
		const p = g.getPath(x, base, size);
		const bb = p.getBoundingBox(); minX = Math.min(minX, bb.x1); maxX = Math.max(maxX, bb.x2);
		x += (g.advanceWidth * size) / font.unitsPerEm + (i < glyphs.length - 1 ? ((font.getKerningValue(g, glyphs[i + 1]) || 0) * size) / font.unitsPerEm + track * size : 0);
		return p;
	});
	for (const p of paths) { for (const cmd of p.commands) { if ('x' in cmd) cmd.x += x0 - minX; if ('x1' in cmd) cmd.x1 += x0 - minX; if ('x2' in cmd) cmd.x2 += x0 - minX; } d += p.toPathData(3); }
	return { svg: fill(d, color), width: maxX - minX };
}
export const WORDMARKS = { pixel: { name: 'Geist Pixel', font: PIXEL, track: 0.02 }, geist: { name: 'Geist Bold', font: GEIST, track: -0.01 } };

// ── files ──
export const MARK_SIZES = [512, 256, 128, 64], ICON_SIZES = [512, 256, 128, 64, 48], LOCKUP_HEIGHTS = [64, 128];
export const doc = (w, h, body, title) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f(w)} ${h}" width="${f(w)}" height="${h}"><title>${title}</title>${body}</svg>\n`;
/** The master drawn `px` wide at (ox, oy) on the output pixel grid, its dither on that grid. */
export function placed(o, c, px, ox = 0, oy = 0) {
	RC = { k: px / 64, pitch: pitchFor(px) };
	return `<g transform="translate(${ox} ${oy}) scale(${f(px / 64)})">${o.master(c)}</g>`;
}
/** The app-icon tile at S px: Dusk ink-blue at the platform-icon radius, the mark at about 70%, on whole pixels.
 *  An option may bring its own (`o.appIcon(S)`). */
function appIcon(o, S) {
	if (o.appIcon) return o.appIcon(S);
	const m = Math.round(S * 0.15), px = S - 2 * m;
	return `<rect width="${S}" height="${S}" rx="${f((S * 14) / 64)}" fill="${P.tile}"/>${placed(o, DARK, px, m, m)}`;
}

/** Writes every file of one option into <round dir>/<slug>/. `wordmarks` picks the lockup wordmarks. */
export function writeOption(o, roundDir, wordmarks = Object.keys(WORDMARKS)) {
	const dir = path.join(ROOT, roundDir, o.slug);
	fs.rmSync(dir, { recursive: true, force: true });
	fs.mkdirSync(dir, { recursive: true });
	const put = (name, body) => fs.writeFileSync(path.join(dir, name), body);
	for (const [set, c] of Object.entries(SETS)) {
		const sfx = set === 'dark' ? '' : `-${set}`;
		for (const S of MARK_SIZES) put(`mark${sfx}-${S}.svg`, doc(S, S, placed(o, c, S), `CRAM, ${o.name}, ${S} px (${set})`));
		RC = { k: 1, pitch: 1 }; // the 16 px drawing: one cell per pixel (and two at 32)
		put(`mark-16${sfx}.svg`, doc(16, 16, o.small(c), `CRAM, ${o.name}, 16 px drawing (${set})`));
	}
	for (const S of ICON_SIZES) put(`app-icon-${S}.svg`, doc(S, S, appIcon(o, S), `CRAM app icon, ${o.name}, ${S} px`));
	// lockups: the mark at H, the wordmark's cap height 26/64 of it, centred, a gap of 16/64
	for (const H of LOCKUP_HEIGHTS) for (const wk of wordmarks) for (const [g, c] of [['dark', DARK], ['light', LIGHT]]) {
		const wm = WORDMARKS[wk], w = word(wm.font, 80, 45, 26, c.k, wm.track), k = H / 64;
		put(`lockup-${wk}-${g}-${H}.svg`, doc(Math.ceil((80 + w.width) * k), H, placed(o, c, H) + `<g transform="scale(${k})">${w.svg}</g>`, `CRAM, ${o.name} with the ${wm.name} wordmark, ${g} ground, ${H} px`));
	}
}

if (process.argv[1] === import.meta.filename) {
	for (const o of OPTIONS3) writeOption(o, 'options-3');
	console.log('wrote', OPTIONS3.length, 'modern options');
}
