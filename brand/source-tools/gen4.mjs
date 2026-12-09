// Round 4: variations of Reach C, the pick from round 3. A heavy C whose lower jaw dissolves in ordered dither, open
// toward the exam ring in its mouth.
//
// What changed from round 3, for every variant:
// - The whole C is ONE masked dither layer: where the density is 1 every cell is lit, so the solid part and the
//   dissolving part are the same pixels and there is no seam between them at any size (round 3 drew a solid arc and a
//   separate dithered arc that met on an anti-aliased edge, which left a hairline).
// - The 16 px drawing has its own geometry: a wider mouth, the jaw dissolving in whole-pixel steps (solid, checker,
//   sparse) and the exam ring set clear of the C, so it reads as C + ring, not as an "o".
// Run: node tools/gen4.mjs   (writes options-4/<slug>/*.svg, Geist Bold lockups)
import fs from 'node:fs';
import path from 'node:path';
import { P, oklch, thr } from './gen.mjs';
import { f, disc, ring, rrect, stroke, arc, dots, W, doc, placed, writeOption, setGrid, pitchFor, DARK } from './gen3.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const clamp = (v) => Math.min(1, Math.max(0, v));
const thr2 = (gx, gy) => thr(gy + 3, gx + 5); // a second, decorrelated threshold for picking hues

// ── the C ──
// g: { cx, cy, R, w, top, bot } in the drawing's units; the C runs from the upper tip (`top`, e.g. -45°) the long way
// round through 180° to the lower tip (`bot`, e.g. 40°). t is 0 at the upper tip and 1 at the lower tip.
const span = (g) => 360 - (g.bot - g.top);
function tAt(g, x, y) {
	const a = (Math.atan2(y - g.cy, x - g.cx) * 180) / Math.PI;
	let r = (((g.top - a) % 360) + 360) % 360;
	if (r > span(g) + (360 - span(g)) / 2) r -= 360; // past the upper tip (inside the mouth, nearer the top)
	return r / span(g);
}
const pt = (g, a, R = g.R) => [g.cx + R * Math.cos((a * Math.PI) / 180), g.cy + R * Math.sin((a * Math.PI) / 180)];
/** The C's silhouette as white mask shapes: the arc with butt ends, plus each end's treatment. */
function cMask(g, caps) {
	let m = stroke(arc(g.cx, g.cy, g.R, g.top, g.top - span(g)), g.w, W, 1, 'butt');
	if (caps[0] === 'round') m += disc(...pt(g, g.top), g.w / 2, W);
	if (caps[1] === 'round') m += disc(...pt(g, g.bot), g.w / 2, W);
	return m;
}
/** The C as one dither layer: density along t, colour per cell. */
function drawC(g, caps, dens, colour, box) {
	return dots(cMask(g, caps), (x, y) => dens(clamp(tAt(g, x, y))), (x, y, gx, gy) => colour(clamp(tAt(g, x, y)), gx, gy), box);
}
/** At 16 px the fade snaps to whole-pixel levels: solid, checkerboard, sparse, nothing. */
const snap = (d) => (d >= 0.8 ? 1 : d >= 0.42 ? 0.5 : d >= 0.14 ? 0.25 : 0);

// ── fades along the C (1 = solid) ──
const FADE = {
	lower: (t0 = 0.55) => (t) => (t < t0 ? 1 : 1 - (t - t0) / (1 - t0)),
	banded: (t0 = 0.55) => (t) => (t < t0 ? 1 : t < 0.7 ? 0.5 : t < 0.85 ? 0.25 : t < 0.97 ? 0.1 : 0)
};
// ── colours of the C's cells ──
const COLOUR = {
	coral: (c) => () => c.a,
	/** coral → apricot → sky through the dissolving part, each cell one of the three */
	dusk: (c, t0 = 0.55) => (t, gx, gy) => {
		const u = clamp((t - t0) / (1 - t0)) * 2, i = Math.min(1, Math.floor(u));
		const stops = [c.a, c.b, c.s];
		return thr2(gx, gy) < u - i ? stops[i + 1] : stops[i];
	},
	on: (c) => () => c.on
};

// ── the exam ──
function exam(e, c, col = c.k) {
	const { x, y, r, sw } = e;
	switch (e.type) {
		case 'none': return '';
		case 'dot': return disc(x, y, r, col);
		case 'core': return ring(x, y, r, sw, col) + dots(disc(x, y, r - sw - (e.gap ?? 1), W), () => 0.5, c.a, { x0: x - r, x1: x + r, y0: y - r, y1: y + r });
		default: return ring(x, y, r, sw, col);
	}
}

// ── the builder ──
const BASE = {
	g: { cx: 26, cy: 32, R: 18, w: 10, top: -45, bot: 40 },
	caps: ['round', 'butt'],
	fade: FADE.lower(),
	colour: 'coral',
	exam: { type: 'ring', x: 51, y: 32, r: 9, sw: 4 },
	s: { g: { cx: 6.25, cy: 8, R: 4.5, w: 3, top: -52, bot: 52 }, exam: { type: 'ring', x: 13.25, y: 8, r: 2.75, sw: 1.25 } }
};
function reach(p) {
	const q = { ...BASE, ...p, s: { ...BASE.s, ...p.s } };
	const sFade = q.s.fade ?? q.fade, sCaps = q.s.caps ?? q.caps;
	const colourOf = (c, small) => (q.tile ? COLOUR.on(c) : COLOUR[q.colour](c));
	const tile = (c, n) => (q.tile ? rrect(0, 0, n, n, (n * 14) / 64, c.a) : '');
	return {
		...q,
		master: (c) => tile(c, 64) + drawC(q.g, q.caps, q.fade, colourOf(c), { x0: 0, x1: 64, y0: 0, y1: 64 }) + exam(q.exam, c, q.tile ? c.on : c.k),
		small: (c) => tile(c, 16) + drawC(q.s.g, sCaps, (t) => snap(sFade(t)), colourOf(c, true), { x0: 0, x1: 16, y0: 0, y1: 16 }) + exam(q.s.exam, c, q.tile ? c.on : c.k)
	};
}

// ── app-icon treatments ──
/** The default tile, from gen3, unless a variant brings its own. A "lit" tile: Dusk ink-blue with a faint Bayer
 *  gradient, lighter at the top left, and the mark a touch larger and nudged so the C's bowl, not the bounding box,
 *  sits on the centre. */
function litIcon(o) {
	return (S) => {
		const k = S / 64;
		setGrid(k, pitchFor(S));
		const glow = dots(rrect(0, 0, 64, 64, 14, W), (x, y) => 0.7 - ((x + y) / 128) * 1.1, oklch(0.235, 0.032, 258));
		const m = Math.round(S * 0.12), px = S - 2 * m, dx = Math.round(S * 0.02);
		return `<rect width="${S}" height="${S}" rx="${f(S * 14 / 64)}" fill="${P.tile}"/><g transform="scale(${f(k)})">${glow}</g>` + placed(o, DARK, px, m + dx, m);
	};
}
/** The inverted mark is its own tile, so the app icon is simply the mark. */
const selfIcon = (o) => (S) => placed(o, DARK, S);

// ── motion: the C draws itself in along t, cells switching on in Bayer order, then the ring lands ──
function frame(o, p) {
	const grow = (t) => clamp((p * 1.35 - t) * 5);
	const q = reach({ ...o.params, fade: (t) => o.fade(t) * grow(t), exam: p >= 1 ? o.exam : { ...o.exam, type: p >= 0.8 ? 'core' : 'none' } });
	return q;
}

// ═══════════════════════ variants ═══════════════════════
const V = (slug, name, params, line, extra = {}) => ({ slug, name, params, line, ...reach(params), ...extra });

export const OPTIONS4 = [
	V('fixed', 'Reach C, fixed', {}, 'The pick, repaired: the C is one dither layer, so the solid part and the dissolving jaw share pixels and there is no seam; the 16 px drawing has a wider mouth and the ring set clear.'),
	V('heavy', 'Heavy', { g: { cx: 24, cy: 32, R: 17, w: 13, top: -38, bot: 34 }, exam: { type: 'ring', x: 50, y: 32, r: 8.5, sw: 4.5 }, s: { g: { cx: 6, cy: 8, R: 4.25, w: 3.5, top: -48, bot: 48 } } }, 'A heavier C (stroke 13 instead of 10) with a narrower mouth and a slightly smaller ring: more letter, more weight next to the wordmark.'),
	V('light', 'Light', { g: { cx: 25, cy: 32, R: 19, w: 7, top: -52, bot: 48 }, exam: { type: 'ring', x: 51, y: 32, r: 8, sw: 3 } }, 'A lighter C (stroke 7) with a wider mouth and a thinner ring: airier, closer to a line icon.'),
	V('banded', 'Banded', { fade: FADE.banded() }, 'The lower jaw dissolves in three clean bands (solid, checkerboard, sparse) instead of a smooth ramp: more graphic, and it matches the 16 px drawing exactly.'),
	V('dusk', 'Dusk', { colour: 'dusk' }, 'The dissolving jaw runs coral to apricot to sky, each cell one of the three: the whole Dusk palette in one stroke.'),
	V('dot', 'Dot goal', { exam: { type: 'dot', x: 50, y: 32, r: 6.5 }, s: { exam: { type: 'dot', x: 13.25, y: 8, r: 2.25 } } }, 'The exam is a solid dot instead of a ring: quieter, and the C reads as the C of CRAM followed by a full stop.'),
	V('mouth', 'Ring in the mouth', { g: { cx: 30, cy: 32, R: 18, w: 10, top: -50, bot: 50 }, exam: { type: 'ring', x: 48, y: 32, r: 8, sw: 4 }, s: { g: { cx: 6.75, cy: 8, R: 4.75, w: 3, top: -56, bot: 56 }, exam: { type: 'ring', x: 12.1, y: 8, r: 2.75, sw: 1.25 } } }, 'The ring is pulled halfway into the mouth of the C: one compact shape, the C closing around the goal.'),
	V('inverted', 'Inverted tile', { tile: true, g: { cx: 25, cy: 32, R: 14.5, w: 8.5, top: -45, bot: 40 }, exam: { type: 'ring', x: 46, y: 32, r: 7, sw: 3.25 }, s: { g: { cx: 6.25, cy: 8, R: 3.6, w: 2.4, top: -52, bot: 52 }, exam: { type: 'ring', x: 12, y: 8, r: 2.25, sw: 1 } } }, 'The mark lives on a coral tile, with a light C and ring: the boldest favicon of the set, and the app icon is the mark itself.'),
	V('lit', 'Lit tile', {}, 'The same mark on a premium app icon: a faint Bayer gradient lights the tile from the top left, and the mark is a touch larger and nudged so the C, not its bounding box, is centred.'),
	V('motion', 'In motion', {}, 'How the mark could animate in: the C draws itself along its stroke, cells switching on in Bayer order, then the ring lands. Still frames below the sizes.')
];
for (const o of OPTIONS4) if (o.slug === 'inverted') o.appIcon = selfIcon(o);
for (const o of OPTIONS4) if (o.slug === 'lit') o.appIcon = litIcon(o);
for (const o of OPTIONS4) if (o.slug === 'motion') o.frames = [0.3, 0.55, 0.8, 1].map((p) => frame(o, p));

if (process.argv[1] === import.meta.filename) {
	const only = process.argv.slice(2);
	for (const o of OPTIONS4) {
		if (only.length && !only.includes(o.slug)) continue;
		writeOption(o, 'options-4', ['geist']);
		if (o.frames) o.frames.forEach((fr, i) => fs.writeFileSync(path.join(ROOT, 'options-4', o.slug, `frame-${i + 1}-128.svg`), doc(128, 128, placed(fr, DARK, 128), `CRAM, Reach C animating in, frame ${i + 1}`)));
	}
	console.log('wrote', OPTIONS4.length, 'Reach C variants');
}
