// Round 2: variants of the Study map direction (and hybrids with the Dithered C).
// Same conventions as gen.mjs: a 32×32 master (64 px and up), a hand-tuned 16×16 drawing (16 and 32 px), lockups with
// the outlined Geist Pixel wordmark. Marks without a tile also get *-light.svg versions with ink swapped for dark ink.
// Run: node tools/gen2.mjs   (writes options-2/<slug>/*.svg)
import fs from 'node:fs';
import path from 'node:path';
import { Grid, P, thr, ramp, svg, lockup } from './gen.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const E = P.ink3; // edges

// ── drawing helpers ──
function inShape(shape, dx, dy, w, h) {
	if (shape === 'round') {
		const cx = Math.min(dx, w - 1 - dx), cy = Math.min(dy, h - 1 - dy);
		return !(cx === 0 && cy === 0) && !(w >= 9 && cx + cy === 1);
	}
	return true;
}
/** A square node at (x, y) of side s. look: fill | dither (learning: thin at the top, solid bottom row) | ring (exam). */
function node(g, x, y, s, look, col, { shape = 'square', hole = P.well, ring = 1 } = {}) {
	const S = (dx, dy) => dx >= 0 && dy >= 0 && dx < s && dy < s && inShape(shape, dx, dy, s, s);
	for (let dy = 0; dy < s; dy++) for (let dx = 0; dx < s; dx++) {
		if (!S(dx, dy)) continue;
		const X = x + dx, Y = y + dy;
		let c = col;
		if (look === 'dither') c = dy === s - 1 || 0.3 + (dy / (s - 1)) * 0.85 > thr(X, Y) ? col : hole;
		else if (look === 'ring') {
			let edge = false;
			for (let j = -ring; j <= ring; j++) for (let i = -ring; i <= ring; i++) if (!S(dx + i, dy + j)) edge = true;
			c = edge ? col : hole;
		}
		g.set(X, Y, c);
	}
}
/** A Bresenham edge, `w` pixels thick (extra pixels to the right). */
function edge(g, x0, y0, x1, y1, { w = 1, c = E } = {}) { g.line(x0, y0, x1, y1, (x, y) => { for (let k = 0; k < w; k++) g.set(x + k, y, c); }); }
const chk = (c) => (x, y) => ((x + y) % 2 === 0 ? c : undefined);
const KEY = { c: P.coral, a: P.apricot, s: P.sky, z: chk(P.sky), k: P.ink, K: chk(P.ink), '-': E, w: P.well, C: chk(P.coral), A: chk(P.apricot), Z: chk(P.sky) };
const art = (g, rows) => { g.art(0, 0, rows, KEY); return g; };
const tiled = (n) => { const g = new Grid(n); g.tile(); return g; };

/** A heavy pixel C (the round-1 Dithered C), ramp-filled top to bottom, terminals dissolving. */
function bigC(g, ox, oy, w, h, th, fade) {
	const steps = [3, 2, 1];
	const cut = (x, y, x0, y0, ww, hh, st) => st.some((s, i) => (y === y0 + i || y === y0 + hh - 1 - i) && (x < x0 + s || x >= x0 + ww - s));
	for (let y = oy; y < oy + h; y++) for (let x = ox; x < ox + w; x++) {
		if (cut(x, y, ox, oy, w, h, steps)) continue;
		const inBar = y < oy + th || y >= oy + h - th;
		if (!inBar && x >= ox + th) continue;
		const k = inBar ? Math.max(0, x - (ox + w - 1 - fade)) / fade : 0;
		if (1.05 - k * 0.8 > thr(x, y)) g.set(x, y, ramp((y - oy) / (h - 1), x, y));
	}
}

// ═══════════════════════ variants ═══════════════════════

/** Three units, mastered, mastered and learning, join one trunk into the exam, a target. */
function converge(n) {
	const g = tiled(n);
	if (n === 16) return art(g, [
		'................',
		'................',
		'.ccc............',
		'.ccc--..........',
		'.ccc.-..kkkkkkk.',
		'.....-..k.....k.',
		'.aaa.-..k.ccc.k.',
		'.aaa----k.ccc.k.',
		'.aaa.-..k.ccc.k.',
		'.....-..k.....k.',
		'.zzz.-..kkkkkkk.',
		'.sss--..........',
		'.sss............'
	]);
	node(g, 3, 4, 7, 'fill', P.coral); node(g, 3, 13, 7, 'fill', P.apricot); node(g, 3, 22, 7, 'dither', P.sky);
	for (const y of [7, 16, 25]) g.rect(10, y, 2, 1, E);
	g.rect(12, 7, 1, 19, E); g.rect(13, 16, 5, 1, E);
	node(g, 18, 11, 11, 'ring', P.ink, { ring: 2 }); g.rect(22, 15, 3, 3, P.coral);
	return g;
}

/** Rounded nodes touching corner to corner, run to a checkered finish flag. */
function flag(n) {
	const g = tiled(n);
	if (n === 16) return art(g, [
		'................',
		'..cc............',
		'.cccc......kk.k.',
		'.cccc......k.k..',
		'..cc-......kk.k.',
		'.....-.....k.k..',
		'......-zz..kk.k.',
		'......zzzz.k....',
		'......ssss-k....',
		'......-ss..k....',
		'.....-.....k....',
		'..aa-......k....',
		'.aaaa......k....',
		'.aaaa.....kkk...',
		'..aa............'
	]);
	edge(g, 9, 9, 13, 13, { w: 2 }); edge(g, 9, 22, 13, 18, { w: 2 });
	node(g, 3, 3, 7, 'fill', P.coral, { shape: 'round' }); node(g, 3, 22, 7, 'fill', P.apricot, { shape: 'round' });
	node(g, 13, 12, 7, 'dither', P.sky, { shape: 'round' });
	g.rect(20, 15, 2, 1, E);
	g.rect(22, 4, 2, 24, P.ink); g.rect(20, 27, 6, 1, P.ink);
	for (let y = 4; y < 12; y++) for (let x = 24; x < 30; x++) if ((((x - 24) >> 1) + ((y - 4) >> 1)) % 2 === 0) g.set(x, y, P.ink);
	return g;
}

/** No tile, no edges: four units step up to the right, corners touching through one pixel. At 16 px the steps fill
 *  the whole square and touch corner to corner. */
function stairs(n) {
	const g = new Grid(n);
	if (n === 16) return art(g, [
		'............kkkk',
		'............k..k',
		'............k..k',
		'............kkkk',
		'.........s.s....',
		'........s.s.....',
		'........ssss....',
		'........ssss....',
		'....aaaa........',
		'....aaaa........',
		'....aaaa........',
		'....aaaa........',
		'cccc............',
		'cccc............',
		'cccc............',
		'cccc............'
	]);
	node(g, 2, 24, 6, 'fill', P.coral); node(g, 9, 17, 6, 'fill', P.apricot); node(g, 16, 10, 6, 'dither', P.sky, { hole: null });
	node(g, 23, 3, 6, 'ring', P.ink, { ring: 2, hole: null });
	for (const [x, y] of [[8, 23], [15, 16], [22, 9]]) g.set(x, y, E);
	return g;
}

/** Bottom to top: two mastered units branch into the one being learned, which leads up to the exam, a star. */
const STAR9 = ['....k....', '....k....', '...kkk...', 'kkkkkkkkk', '.kkkkkkk.', '..kkkkk..', '..kkkkk..', '.kkk.kkk.', '.kk...kk.'];
function tree(n) {
	const g = tiled(n);
	if (n === 16) return art(g, [
		'................',
		'.......k........',
		'......kkk.......',
		'.....kkkkk......',
		'......kkk.......',
		'......k.k.......',
		'.......-........',
		'......zzz.......',
		'...---sss---....',
		'...-..sss..-....',
		'...-.......-....',
		'...-.......-....',
		'..ccc.....aaa...',
		'..ccc.....aaa...',
		'..ccc.....aaa...'
	]);
	g.art(11, 2, STAR9, { k: P.ink });
	g.rect(15, 11, 1, 2, E);
	node(g, 12, 13, 7, 'dither', P.sky);
	g.rect(8, 16, 4, 1, E); g.rect(19, 16, 4, 1, E); g.rect(8, 16, 1, 6, E); g.rect(22, 16, 1, 6, E);
	node(g, 5, 22, 7, 'fill', P.coral); node(g, 19, 22, 7, 'fill', P.apricot);
	return g;
}

/** The original Study map without the tile, larger, with two-pixel edges. */
function open(n) {
	const g = new Grid(n);
	if (n === 16) return art(g, [
		'................',
		'cccc............',
		'cccc--..........',
		'cccc--..........',
		'cccc.-..........',
		'.....-..........',
		'.....-.zzzz.kkkk',
		'.....--zzzz-k..k',
		'.....--ssss-k..k',
		'.....-.ssss.kkkk',
		'.....-..........',
		'aaaa.-..........',
		'aaaa--..........',
		'aaaa--..........',
		'aaaa............'
	]);
	node(g, 1, 2, 8, 'fill', P.coral); node(g, 1, 22, 8, 'fill', P.apricot);
	g.rect(9, 5, 1, 2, E); g.rect(9, 25, 1, 2, E); g.rect(10, 5, 2, 22, E);
	node(g, 12, 12, 8, 'dither', P.sky, { hole: null });
	g.rect(20, 15, 3, 2, E);
	node(g, 23, 12, 8, 'ring', P.ink, { ring: 2, hole: null });
	return g;
}

/** Hybrid: seven units on a 3×3 grid trace a C, from the first unit at the top right round to the exam at the bottom right. */
function nodeC(n) {
	const g = tiled(n);
	const [o, step, s, t] = n === 32 ? [4, 9, 6, 2] : [2, 5, 3, 1];
	const oy = n === 32 ? 4 : 1;
	const path = [[2, 0], [1, 0], [0, 0], [0, 1], [0, 2], [1, 2], [2, 2]];
	const looks = [['fill', P.coral], ['fill', P.coral], ['fill', P.apricot], ['fill', P.apricot], ['fill', P.sky], ['dither', P.sky], ['ring', P.ink]];
	const at = ([i, j]) => [o + i * step, oy + j * step];
	path.forEach((p, k) => {
		if (k === 0) return;
		const [x0, y0] = at(path[k - 1]), [x1, y1] = at(p);
		const mid = (s - t) / 2;
		if (y0 === y1) g.rect(Math.min(x0, x1) + s, y0 + mid, step - s, t, E);
		else g.rect(x0 + mid, Math.min(y0, y1) + s, t, step - s, E);
	});
	path.forEach((p, k) => {
		const [x, y] = at(p);
		const [look, col] = looks[k];
		if (n === 16 && look === 'dither') g.art(x, y, ['s.s', '.s.', 'sss'], { s: P.sky });
		else node(g, x, y, s, look, col);
	});
	return g;
}

/** Hybrid: a C as a trail. Four units sit at its corners and ends, joined by dotted edges; the exam closes the bottom. */
function trail(n) {
	const g = tiled(n);
	if (n === 16) return art(g, [
		'................',
		'.aaaa......cccc.',
		'.aaaa..--..cccc.',
		'.aaaa..--..cccc.',
		'.aaaa......cccc.',
		'................',
		'................',
		'..--............',
		'..--............',
		'................',
		'................',
		'.zzzz......kkkk.',
		'.zzzz..--..k..k.',
		'.ssss..--..k..k.',
		'.ssss......kkkk.'
	]);
	node(g, 21, 3, 8, 'fill', P.coral); node(g, 3, 3, 8, 'fill', P.apricot);
	node(g, 3, 21, 8, 'dither', P.sky); node(g, 21, 21, 8, 'ring', P.ink, { ring: 2 });
	for (const d of [12, 15, 18]) { g.rect(d, 6, 2, 2, E); g.rect(6, d, 2, 2, E); g.rect(d, 24, 2, 2, E); }
	return g;
}

/** Hybrid: the map leads into the Dithered C. Two mastered units join one edge that ends at the back of the C. */
function cGoal(n) {
	const g = tiled(n);
	if (n === 16) return art(g, [
		'................',
		'................',
		'.ccc....cccccCC.',
		'.ccc--.ccccccCC.',
		'.ccc.-.ccccccCC.',
		'.....-.ccc......',
		'.....-.aaa......',
		'.....--aaa......',
		'.....--aaa......',
		'.....-.aaa......',
		'.....-.sss......',
		'.aaa.-.ssssssZZ.',
		'.aaa--.ssssssZZ.',
		'.aaa....sssssZZ.'
	]);
	node(g, 2, 7, 5, 'fill', P.coral); node(g, 2, 20, 5, 'fill', P.apricot);
	g.rect(7, 9, 2, 1, E); g.rect(7, 22, 2, 1, E); g.rect(9, 9, 1, 14, E); g.rect(10, 15, 2, 2, E);
	bigC(g, 12, 5, 18, 22, 6, 5);
	return g;
}

export const OPTIONS2 = [
	{ slug: 'converge', name: 'Three into one', fn: converge, line: 'Three units on the left, two mastered and one being learned, join one trunk that runs into the exam, drawn as a target with a coral centre.' },
	{ slug: 'flag', name: 'Finish flag', fn: flag, line: 'Rounded units touching corner to corner on diagonal edges, running to a checkered finish flag: the exam as the finish line.' },
	{ slug: 'stairs', name: 'Steps', frameless: true, fn: stairs, line: 'No tile and no edges: four units climb to the top right, each touching the next through one pixel. Coral, apricot, sky being learned, then the open exam.' },
	{ slug: 'tree', name: 'Tree to a star', fn: tree, line: 'Read bottom to top: two mastered units branch into the unit being learned, which leads up to the exam, a pixel star.' },
	{ slug: 'open', name: 'Open map', frameless: true, fn: open, line: 'The original Study map without the tile, filling the whole square, with two-pixel edges. Ink turns dark on light grounds.' },
	{ slug: 'node-c', name: 'C of nodes', fn: nodeC, line: 'Hybrid: seven units on a 3 by 3 grid trace a C, from the first unit at the top right round to the open exam at the bottom right.' },
	{ slug: 'trail', name: 'C trail', fn: trail, line: 'Hybrid: a C drawn as a dotted trail with a unit at each corner and end; the open exam closes the bottom of the C.' },
	{ slug: 'c-goal', name: 'C as the goal', fn: cGoal, line: 'Hybrid: two mastered units join one edge that runs into the back of the Dithered C, so the map leads to CRAM itself.' }
];

const LIGHT = (c) => (c === P.ink ? P.inkOnPaper : c);
function write({ slug, name, fn, frameless }) {
	const dir = path.join(ROOT, 'options-2', slug);
	fs.rmSync(dir, { recursive: true, force: true });
	fs.mkdirSync(dir, { recursive: true });
	const big = fn(32), small = fn(16);
	fs.writeFileSync(path.join(dir, 'mark.svg'), svg(32, 32, big.paths(), `CRAM, ${name}`));
	fs.writeFileSync(path.join(dir, 'mark-16.svg'), svg(16, 16, small.paths(), `CRAM, ${name} (16 px)`));
	if (frameless) {
		fs.writeFileSync(path.join(dir, 'mark-light.svg'), svg(32, 32, big.paths(LIGHT), `CRAM, ${name}, for light grounds`));
		fs.writeFileSync(path.join(dir, 'mark-16-light.svg'), svg(16, 16, small.paths(LIGHT), `CRAM, ${name} (16 px), for light grounds`));
	}
	fs.writeFileSync(path.join(dir, 'lockup-dark.svg'), lockup(big, P.ink, `CRAM, ${name} with wordmark, for dark grounds`));
	fs.writeFileSync(path.join(dir, 'lockup-light.svg'), lockup(big, P.inkOnPaper, `CRAM, ${name} with wordmark, for light grounds`, frameless ? LIGHT : undefined));
}

if (process.argv[1] === import.meta.filename) {
	OPTIONS2.forEach(write);
	console.log('wrote', OPTIONS2.length, 'study map variants');
}
