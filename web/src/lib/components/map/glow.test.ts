// node --test: the map's module glows (glow.ts): the dot grid they are baked on and the dust they are dithered into
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { glowCovers, glowGrid, glowPlace, paintGlow, type GlowGrid } from './glow.ts';
import type { Band, Box } from './layout.ts';
import type { Rgb } from '../../dx/sky.ts';

const band = (module: string, units: [number, number][]): Band => ({
	module,
	box: { x: 0, y: 0, w: 0, h: 0 },
	units: units.map(([x, y], i) => ({ id: `${module}${i}`, x, y })),
	label: { x: 0, y: 0 }
});
const PINK: Rgb = [240, 170, 200];
const TEAL: Rgb = [140, 220, 210];
/** the sky's star ink (sky.ts), a cool white, and a warm one from another look */
const INK: Rgb = [236, 236, 242];
const WARM: Rgb = [250, 232, 205];
/** a module of three cards in a row, 230 apart, centred on (0, 0) */
const ROW = band('A', [
	[-230, 0],
	[0, 0],
	[230, 0]
]);
const bounds = (bs: Band[]): Box => {
	const xs = bs.flatMap((b) => b.units.map((u) => u.x));
	const ys = bs.flatMap((b) => b.units.map((u) => u.y));
	return { x: Math.min(...xs) - 100, y: Math.min(...ys) - 52, w: Math.max(...xs) - Math.min(...xs) + 200, h: Math.max(...ys) - Math.min(...ys) + 104 };
};
/** the dot at world (x, y) in a painted grid, or null off it */
const dotAt = (d: Uint8ClampedArray, g: GlowGrid, x: number, y: number) => {
	const i = Math.floor((x - g.x) / g.dot);
	const j = Math.floor((y - g.y) / g.dot);
	if (i < 0 || j < 0 || i >= g.w || j >= g.h) return null;
	const p = (j * g.w + i) * 4;
	return [d[p], d[p + 1], d[p + 2], d[p + 3]];
};
/** the share of lit dots in a world rectangle */
const litShare = (d: Uint8ClampedArray, g: GlowGrid, r: Box) => {
	let n = 0;
	let on = 0;
	for (let y = r.y; y < r.y + r.h; y += g.dot)
		for (let x = r.x; x < r.x + r.w; x += g.dot) {
			const v = dotAt(d, g, x, y);
			if (!v) continue;
			n++;
			if (v[3] > 0) on++;
		}
	return on / n;
};

test('every glow dot is the same whole number of device pixels at any zoom and screen scale, on one grid', () => {
	const b = bounds([ROW]);
	for (const zoom of [0.35, 0.6, 0.85, 1, 1.4, 2.5])
		for (const ratio of [1, 1.25, 1.5, 2, 3]) {
			const g = glowGrid({ x: -600, y: -400, w: 1400 / zoom, h: 900 / zoom }, b, zoom, ratio);
			const k = g.dot * zoom * ratio;
			assert.ok(Math.abs(k - Math.round(k)) < 1e-9 && Math.round(k) === Math.max(1, Math.round(ratio)), `zoom ${zoom} ratio ${ratio}: ${k} device px a dot`);
			// the grid starts on a whole dot from the world's origin, so two bakes at one zoom share their dots
			assert.ok(Math.abs(g.x / g.dot - Math.round(g.x / g.dot)) < 1e-6 && Math.abs(g.y / g.dot - Math.round(g.y / g.dot)) < 1e-6);
			assert.ok(Number.isInteger(g.w) && Number.isInteger(g.h) && g.w > 0 && g.h > 0);
		}
});

test('at the zoom it was baked for, a bake is shown unscaled on whole device pixels, lined up with the cards, however the map was panned', () => {
	// a dot straddling two device pixels, or resampled through the map's scale, is drawn smeared at about half
	// strength wherever a browser filters the moving map smoothly: the glow faded while the map was dragged
	const b = bounds([ROW]);
	for (const zoom of [0.33, 0.85, 1, 1.4])
		for (const ratio of [1, 1.25, 1.5, 2])
			for (const [tx, ty] of [
				[-202.1, -461.35],
				[13.37, 0.5],
				[407.77, -88.01]
			]) {
				const g = glowGrid({ x: -tx / zoom, y: -ty / zoom, w: 1400 / zoom, h: 900 / zoom }, b, zoom, ratio);
				const p = glowPlace(g, { k: zoom, tx, ty }, ratio);
				assert.equal(p.scale, 1, 'not resampled');
				for (const v of [p.x, p.y, p.w, p.h]) assert.ok(Math.abs(v * ratio - Math.round(v * ratio)) < 1e-6, `zoom ${zoom} ratio ${ratio}: ${v} CSS px is not whole device pixels`);
				assert.ok(Math.abs(p.w * ratio - g.w * Math.max(1, Math.round(ratio))) < 1e-6, 'a dot is its whole device pixels');
				assert.ok(Math.abs(p.x - (tx + zoom * g.x)) <= 0.5 / ratio + 1e-9 && Math.abs(p.y - (ty + zoom * g.y)) <= 0.5 / ratio + 1e-9, 'within half a device pixel of the cards');
			}
});

test('zoomed away from its bake (until the next lands), a bake scales and moves with the cards', () => {
	const b = bounds([ROW]);
	const g = glowGrid({ x: -700, y: -450, w: 1400, h: 900 }, b, 1, 1);
	const p = glowPlace(g, { k: 1.3, tx: 10.2, ty: -5.7 }, 1);
	assert.ok(Math.abs(p.scale - 1.3) < 1e-9);
	assert.ok(Math.abs(p.x - (10.2 + 1.3 * g.x)) <= 0.5 && Math.abs(p.y - (-5.7 + 1.3 * g.y)) <= 0.5);
	assert.ok(Math.abs(p.w * p.scale - g.w * g.dot * 1.3) < 1e-6, 'as wide as the world shows it');
});

test('the bake covers what is on screen of the glows, and zoomed into a big map no more than about three windows', () => {
	const big = band(
		'B',
		Array.from({ length: 120 }, (_, i) => [(i % 12) * 230, Math.floor(i / 12) * 200] as [number, number])
	);
	const b = bounds([big]);
	// zoomed out: the whole map is on screen and the whole glow is baked
	const all = glowGrid({ x: b.x - 400, y: b.y - 400, w: b.w + 800, h: b.h + 800 }, b, 0.4, 1);
	assert.ok(all.x <= b.x && all.y <= b.y && all.x + all.w * all.dot >= b.x + b.w && all.y + all.h * all.dot >= b.y + b.h);
	// zoomed in: what is on screen and a margin round it for panning, not the whole map
	for (const ratio of [1, 2]) {
		const zoom = 1.5;
		const view = { x: 300, y: 500, w: 1400 / zoom, h: 900 / zoom };
		const g = glowGrid(view, b, zoom, ratio);
		assert.ok(g.x <= view.x && g.y <= view.y && g.x + g.w * g.dot >= view.x + view.w && g.y + g.h * g.dot >= view.y + view.h, 'covers the screen');
		const k = Math.max(1, Math.round(ratio));
		const device = g.w * g.h * k * k;
		assert.ok(device <= 3 * 1400 * 900 * ratio * ratio, `${(device / (1400 * 900 * ratio * ratio)).toFixed(2)} windows`);
		assert.ok(g.w * g.dot < b.w, 'not the whole map');
	}
});

test('a short pan keeps the bake; a longer one asks for the next while the screen is still well inside this one', () => {
	const big = band(
		'B',
		Array.from({ length: 120 }, (_, i) => [(i % 12) * 230, Math.floor(i / 12) * 200] as [number, number])
	);
	const b = bounds([big]);
	// the middle of a big map, so the bake is cut short by no edge of the glows
	const view = { x: 900, y: 600, w: 1400 / 1.5, h: 900 / 1.5 };
	const g = glowGrid(view, b, 1.5, 1);
	assert.ok(glowCovers(g, view, b));
	assert.ok(glowCovers(g, { ...view, x: view.x + 100, y: view.y - 80 }, b), 'a short pan');
	assert.ok(!glowCovers(g, { ...view, y: view.y + view.h }, b), 'a screen further down');
	// the bake reaches a good way past each edge of the screen, and the next is asked for with half of that still to
	// go, so the bake (tens of ms in the worker) lands before the screen gets past the old one's edge
	const room = Math.min(view.x - g.x, view.y - g.y, g.x + g.w * g.dot - view.x - view.w, g.y + g.h * g.dot - view.y - view.h);
	assert.ok(room >= view.h * 0.3, `${room.toFixed(0)} units past the nearest edge`);
	for (const [dx, dy] of [
		[1, 0],
		[-1, 0],
		[0, 1],
		[0, -1]
	]) {
		let step = 0;
		while (step < 2000 && glowCovers(g, { ...view, x: view.x + dx * step, y: view.y + dy * step }, b)) step += 5;
		const left = dx > 0 ? g.x + g.w * g.dot - (view.x + view.w + step) : dx < 0 ? view.x - step - g.x : dy > 0 ? g.y + g.h * g.dot - (view.y + view.h + step) : view.y - step - g.y;
		assert.ok(step > 0 && left >= room * 0.4, `pan ${dx},${dy}: asks after ${step} with ${left.toFixed(0)} still baked past the screen`);
	}
	// far off to the side there is nothing to show, so no new bake
	assert.ok(glowCovers(g, { ...view, x: b.x + b.w + 2000 }, b));
});

test('a glow is sparse dust like the Milky Way’s: its module’s colour drawn toward the sky’s star ink, one colour at one strength or nothing', () => {
	// the module's colour at full strength is a layer laid over the sky; drawn toward the stars' own ink, it is of it
	const g = glowGrid({ x: -700, y: -450, w: 1400, h: 900 }, bounds([ROW]), 1, 1);
	for (const ink of [INK, WARM]) {
		const d = paintGlow(g, [ROW], [PINK], ink);
		const colours = new Set<string>();
		const alphas = new Set<number>();
		let lit = 0;
		for (let p = 0; p < d.length; p += 4) {
			if (d[p + 3] === 0) continue;
			lit++;
			alphas.add(d[p + 3]);
			colours.add(`${d[p]},${d[p + 1]},${d[p + 2]}`);
		}
		assert.ok(lit > 500, `${lit} dots`);
		assert.equal(colours.size, 1, `colours ${[...colours].join(' ')}`);
		assert.equal(alphas.size, 1, `strengths ${[...alphas].join(', ')}`);
		const [a] = alphas;
		assert.ok(a >= 60 && a <= 170, 'soft: a dot never shows at full strength');
		// on the line from the ink to the module's colour, nearer the colour: every channel the same share of the way
		const c = [...colours][0].split(',').map(Number);
		const k = [0, 1, 2].reduce((m, i) => (Math.abs(PINK[i] - ink[i]) > Math.abs(PINK[m] - ink[m]) ? i : m));
		const share = (c[k] - ink[k]) / (PINK[k] - ink[k]);
		assert.ok(share > 0.5 && share < 0.85, `${ink}: ${share.toFixed(2)} of the way to the module's colour`);
		for (let i = 0; i < 3; i++) assert.ok(Math.abs(c[i] - (ink[i] + (PINK[i] - ink[i]) * share)) <= 1.5, `${ink}: ${c} is not between the ink and the module's colour`);
	}
});

test('a glow clumps like the Milky Way’s dust: thick and thin patches where its cloud is as strong', () => {
	// even dust at one density reads as a sheet laid over the sky; the sky's own dust comes in clumps
	const big = band(
		'B',
		Array.from({ length: 64 }, (_, i) => [(i % 8) * 230, Math.floor(i / 8) * 200] as [number, number])
	);
	const g = glowGrid({ x: 0, y: 0, w: 1610, h: 1400 }, bounds([big]), 1, 1);
	const d = paintGlow(g, [big], [PINK], INK);
	// the middle of the module, where its cards' clouds have run together into one about as strong all through
	const shares: number[] = [];
	for (let y = 300; y < 1100; y += 50) for (let x = 300; x < 1300; x += 50) shares.push(litShare(d, g, { x, y, w: 50, h: 50 }));
	shares.sort((a, b) => a - b);
	const thin = shares[Math.floor(shares.length * 0.1)];
	const thick = shares[Math.floor(shares.length * 0.9)];
	assert.ok(thin > 0.01, `the thinnest tenth ${thin.toFixed(3)}: thinned, not torn open`);
	assert.ok(thick > 2 * thin, `the thickest tenth ${thick.toFixed(3)}, the thinnest ${thin.toFixed(3)}`);
});

test('a glow is thickest round its cards and fades to nothing away from them, sparse even at its heart', () => {
	const g = glowGrid({ x: -900, y: -600, w: 1800, h: 1200 }, bounds([ROW]), 1, 1);
	const d = paintGlow(g, [ROW], [PINK], INK);
	const heart = litShare(d, g, { x: -330, y: -60, w: 660, h: 120 });
	const edge = litShare(d, g, { x: -330, y: 110, w: 660, h: 40 });
	// the bake ends where the glow can reach; just inside that it has faded out
	const far = litShare(d, g, { x: -330, y: g.y + g.h * g.dot - 30, w: 660, h: 25 });
	assert.ok(heart > 0.05 && heart < 0.45, `heart ${heart.toFixed(3)}`);
	assert.ok(edge > 0 && edge < heart, `edge ${edge.toFixed(3)} vs heart ${heart.toFixed(3)}`);
	assert.ok(far < 0.002, `far ${far.toFixed(4)}`);
	assert.ok(g.y + g.h * g.dot < 400, 'nothing baked out where no glow reaches');
});

test('panning bakes the same dots again: two bakes at one zoom agree wherever they overlap', () => {
	const b = bounds([ROW]);
	const g1 = glowGrid({ x: -700, y: -450, w: 700, h: 450 }, b, 1.25, 1.5);
	const g2 = glowGrid({ x: -300, y: -200, w: 700, h: 450 }, b, 1.25, 1.5);
	const d1 = paintGlow(g1, [ROW], [PINK], INK);
	const d2 = paintGlow(g2, [ROW], [PINK], INK);
	let both = 0;
	for (let j = 0; j < g2.h; j++)
		for (let i = 0; i < g2.w; i++) {
			const x = g2.x + (i + 0.5) * g2.dot;
			const y = g2.y + (j + 0.5) * g2.dot;
			const v1 = dotAt(d1, g1, x, y);
			if (!v1) continue;
			const p = (j * g2.w + i) * 4;
			assert.deepEqual(v1, [d2[p], d2[p + 1], d2[p + 2], d2[p + 3]]);
			if (v1[3]) both++;
		}
	assert.ok(both > 100, 'the overlap has dots');
});

test('the dust never repeats as a tile: shifted by a dither tile’s width it is a different pattern', () => {
	const g = glowGrid({ x: -700, y: -450, w: 1400, h: 900 }, bounds([ROW]), 1, 1);
	const d = paintGlow(g, [ROW], [PINK], INK);
	const on = (i: number, j: number) => d[(j * g.w + i) * 4 + 3] > 0;
	const i0 = Math.floor((-300 - g.x) / g.dot);
	const j0 = Math.floor((-40 - g.y) / g.dot);
	for (const shift of [4, 8, 16, 32, 64]) {
		let lit = 0;
		let same = 0;
		for (let j = j0; j < j0 + 80; j++)
			for (let i = i0; i < i0 + 400; i++)
				if (on(i, j)) {
					lit++;
					if (on(i + shift, j) && on(i, j + shift)) same++;
				}
		assert.ok(same < lit * 0.4, `shift ${shift}: ${same} of ${lit}`);
	}
});

test('modules glow in their own colours round their own cards, and mingle where they meet', () => {
	const left = band('L', [
		[-260, 0],
		[-30, 0]
	]);
	const right = band('R', [
		[230, 0],
		[460, 0]
	]);
	const g = glowGrid({ x: -800, y: -450, w: 1600, h: 900 }, bounds([left, right]), 1, 1);
	const d = paintGlow(g, [left, right], [PINK, TEAL], INK);
	/** the one colour a module's dots are on their own */
	const dotOf = (b: Band, colour: Rgb) => {
		const alone = paintGlow(g, [b], [colour], INK);
		const p = alone.findIndex((v, i) => i % 4 === 3 && v > 0) - 3;
		return [alone[p], alone[p + 1], alone[p + 2]];
	};
	const pink = dotOf(left, PINK);
	const teal = dotOf(right, TEAL);
	const colours = (r: Box) => {
		const seen = { pink: 0, teal: 0 };
		for (let y = r.y; y < r.y + r.h; y += g.dot)
			for (let x = r.x; x < r.x + r.w; x += g.dot) {
				const v = dotAt(d, g, x, y);
				if (!v || !v[3]) continue;
				if (v[0] === pink[0] && v[1] === pink[1] && v[2] === pink[2]) seen.pink++;
				else if (v[0] === teal[0] && v[1] === teal[1] && v[2] === teal[2]) seen.teal++;
			}
		return seen;
	};
	const l = colours({ x: -420, y: -120, w: 120, h: 240 });
	const r = colours({ x: 520, y: -120, w: 120, h: 240 });
	assert.ok(l.pink > 20 && l.teal === 0, JSON.stringify(l));
	assert.ok(r.teal > 20 && r.pink === 0, JSON.stringify(r));
	const mid = colours({ x: 70, y: 52, w: 60, h: 60 });
	assert.ok(mid.pink > 0 && mid.teal > 0, JSON.stringify(mid));
});
