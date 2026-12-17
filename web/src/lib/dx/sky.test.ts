// node --test: the night sky behind every page (sky.ts): where its stars fall, the Milky Way, the drift and the shooting stars
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DRIFT, SHOOTING, SKY_CELL, depthOf, dotGrid, driftLoop, dust, paintBand, paintStars, shootingInk, shootingStar, stars, type SkyColours } from './sky.ts';

const key = (s: { x: number; y: number }) => `${s.x.toFixed(3)},${s.y.toFixed(3)}`;

test('the same window and seed give the same sky', () => {
	assert.deepEqual(stars(1400, 900, 7), stars(1400, 900, 7));
});

test('another seed gives another sky', () => {
	const a = new Set(stars(1400, 900, 7).map(key));
	const b = stars(1400, 900, 8).map(key);
	assert.ok(b.filter((k) => a.has(k)).length < b.length / 10);
});

test('every star is inside the window', () => {
	for (const [w, h] of [
		[1400, 900],
		[1920, 1080],
		[2560, 1440],
		[333, 777]
	])
		for (const s of stars(w, h, 1)) {
			assert.ok(s.x >= 0 && s.x < w && s.y >= 0 && s.y < h, `${s.x},${s.y} in ${w}×${h}`);
			assert.ok(s.a > 0 && s.a <= 1);
		}
});

test('resizing keeps every star that is still on screen where it was', () => {
	const big = new Set(stars(2560, 1440, 3).map(key));
	for (const s of stars(1400, 900, 3)) assert.ok(big.has(key(s)), key(s));
});

test('sparse: about the same few stars per screenful at any size, never a dense field', () => {
	for (const [w, h] of [
		[1400, 900],
		[1920, 1080],
		[2560, 1440]
	]) {
		const per = stars(w, h, 5).length / ((w * h) / 1e6);
		assert.ok(per > 80 && per < 260, `${per.toFixed(0)} stars per megapixel at ${w}×${h}`);
	}
});

test('irregular, not a grid: stars are not evenly spread across cells', () => {
	const cols = Math.floor(2560 / SKY_CELL);
	const rows = Math.floor(1440 / SKY_CELL);
	const counts = new Array(cols * rows).fill(0);
	for (const s of stars(cols * SKY_CELL, rows * SKY_CELL, 11)) counts[Math.floor(s.y / SKY_CELL) * cols + Math.floor(s.x / SKY_CELL)]++;
	assert.ok(new Set(counts).size >= 3, 'cells hold different numbers of stars');
	assert.ok(counts.includes(0), 'some cells are empty');
	// and within a cell positions are not snapped to a lattice
	const xs = new Set(stars(2560, 1440, 11).map((s) => Math.round(s.x % SKY_CELL)));
	assert.ok(xs.size > SKY_CELL / 2);
});

test('mostly faint, a few bright ones with a halo', () => {
	const all = stars(2560, 1440, 2);
	const faint = all.filter((s) => s.a < 0.55).length;
	const halos = all.filter((s) => s.halo > 0);
	assert.ok(faint > all.length * 0.7, `${faint} of ${all.length} faint`);
	assert.ok(halos.length >= 3 && halos.length < all.length * 0.06, `${halos.length} halos of ${all.length}`);
	for (const s of halos) assert.ok(s.a >= 0.6, 'only bright stars get a halo');
});

test('most stars are plain ink; some take the main colour and fewer the chat colour', () => {
	const all = stars(2560, 1440, 4);
	const n = [0, 1, 2].map((t) => all.filter((s) => s.tint === t).length);
	assert.ok(n[0] > n[1] && n[1] > n[2] && n[2] > 0, n.join(' / '));
});

test('the dust threshold is even and never repeats like a tile', () => {
	let sum = 0;
	let same = 0;
	const n = 256;
	for (let y = 0; y < n; y++)
		for (let x = 0; x < n; x++) {
			const t = dust(x, y);
			assert.ok(t >= 0 && t < 1);
			sum += t;
			for (const p of [8, 32, 64, 128]) if (Math.abs(t - dust(x + p, y)) < 1e-9 || Math.abs(t - dust(x, y + p)) < 1e-9) same++;
		}
	assert.ok(Math.abs(sum / (n * n) - 0.5) < 0.01);
	assert.equal(same, 0);
	assert.equal(dust(5, 9), dust(5, 9));
});

test('every dot is the same whole number of device pixels at any screen scale', () => {
	// a fractional scale stretched 1 CSS px dots into a mix of 1 and 2 device px: stripes and blotches
	for (const [W, H, ratio, k] of [
		[1400, 900, 1, 1],
		[1750, 1125, 1.25, 1],
		[2100, 1350, 1.5, 2],
		[2450, 1575, 1.75, 2],
		[2800, 1800, 2, 2],
		[4200, 2700, 3, 3]
	]) {
		const g = dotGrid(W, H, ratio);
		assert.equal(g.k, k, `scale ${ratio}`);
		assert.ok(Number.isInteger(g.w) && Number.isInteger(g.h));
		// the grid covers the canvas, overshooting by less than one dot
		assert.ok(g.w * g.k >= W && (g.w - 1) * g.k < W);
		assert.ok(g.h * g.k >= H && (g.h - 1) * g.k < H);
	}
	assert.equal(dotGrid(800, 600, 0.5).k, 1, 'never under a device pixel');
});

const C: SkyColours = { ground: [10, 12, 20], ink: [240, 240, 245], accent: [230, 120, 90], chat: [90, 170, 230] };
const at = (d: Uint8ClampedArray, w: number, x: number, y: number) => [d[(y * w + x) * 4], d[(y * w + x) * 4 + 1], d[(y * w + x) * 4 + 2], d[(y * w + x) * 4 + 3]];
const lit = (d: Uint8ClampedArray, w: number, x: number, y: number) => {
	const [r, g, b] = at(d, w, x, y);
	return r !== C.ground[0] || g !== C.ground[1] || b !== C.ground[2];
};

test('a star’s depth follows its brightness: the faint far, the bright and haloed near', () => {
	const all = stars(2560, 1440, 6);
	const by = [0, 1, 2].map((d) => all.filter((s) => depthOf(s) === d));
	for (const layer of by) assert.ok(layer.length > all.length * 0.08, `${by.map((l) => l.length).join(' / ')}`);
	for (const s of all) if (s.halo) assert.equal(depthOf(s), 2);
	const brightest = (d: number) => Math.max(...by[d].map((s) => s.a));
	const faintest = (d: number) => Math.min(...by[d].map((s) => s.a));
	assert.ok(brightest(0) <= faintest(1) && brightest(1) <= faintest(2), 'a nearer star is never fainter');
});

test('the band is the same every time and denser along its middle than out in the sky', () => {
	const [w, h] = [700, 450];
	const a = paintBand(w, h, C, 3);
	assert.deepEqual(a, paintBand(w, h, C, 3));
	// the band runs from low left to high right; its middle passes the centre of the window
	const density = (off: number) => {
		let n = 0;
		let all = 0;
		for (let t = 0.2; t <= 0.8; t += 0.002) {
			const x = Math.round(t * w);
			const y = Math.round(h * 0.95 - t * h * 0.9 + off);
			if (y < 0 || y >= h) continue;
			for (let dy = -3; dy <= 3; dy++) {
				all++;
				if (lit(a, w, x, y + dy)) n++;
			}
		}
		return n / all;
	};
	assert.ok(density(0) > 2 * density(-170), `${density(0)} vs ${density(-170)}`);
	assert.ok(density(0) > 2 * density(170));
	assert.ok(density(-170) > 0, 'stars still show away from the band');
});

test('the band is one dither: every pixel is the ground or a dot, and even its middle is mostly ground', () => {
	const [w, h] = [600, 400];
	const d = paintBand(w, h, C, 1);
	for (let p = 3; p < d.length; p += 4) assert.equal(d[p], 255, 'the band layer is opaque');
	// a smooth gradient would tint every pixel; a dither lights a few and leaves the rest exactly the ground
	let n = 0;
	let on = 0;
	for (let y = 150; y < 250; y++)
		for (let x = 250; x < 350; x++) {
			n++;
			if (lit(d, w, x, y)) on++;
		}
	assert.ok(on > n * 0.02 && on < n * 0.4, `${((on / n) * 100).toFixed(1)}% of the band’s middle is lit`);
});

test('no seam down the middle of the band: both tints show on both sides of it', () => {
	const [w, h] = [800, 500];
	const d = paintBand(w, h, C, 2);
	const len = Math.hypot(w, h * 0.9);
	const tint = (rgb: number[]) => (rgb[2] > rgb[0] ? 'chat' : 'accent');
	const seen = { above: new Set<string>(), below: new Set<string>() };
	for (let y = 0; y < h; y++)
		for (let x = 0; x < w; x++) {
			const off = ((x - 0) * -h * 0.9 - (y - h * 0.95) * w) / len;
			if (Math.abs(off) > 40 || !lit(d, w, x, y)) continue;
			const rgb = at(d, w, x, y);
			// tinted dust only, not white stars
			if (Math.max(rgb[0], rgb[1], rgb[2]) - Math.min(rgb[0], rgb[1], rgb[2]) < 6) continue;
			(off < 0 ? seen.above : seen.below).add(tint(rgb));
		}
	assert.deepEqual([...seen.above].sort(), ['accent', 'chat']);
	assert.deepEqual([...seen.below].sort(), ['accent', 'chat']);
});

test('a drifting star layer repeats exactly every period, so the loop never jumps', () => {
	const period = 4 * SKY_CELL;
	const extra = 250;
	const h = 300;
	for (const depth of [1, 2] as const) {
		const d = paintStars(period, extra, h, depth, C, 9);
		const w = period + extra;
		let shown = 0;
		for (let y = 0; y < h; y++)
			for (let x = 0; x < extra; x++) {
				assert.deepEqual(at(d, w, x, y), at(d, w, x + period, y), `(${x}, ${y}) at depth ${depth}`);
				if (at(d, w, x, y)[3] > 0) shown++;
			}
		assert.ok(shown > 0, 'the layer has stars');
	}
});

test('a star layer is see-through between its stars and holds only its own depth', () => {
	const period = 6 * SKY_CELL;
	const h = 400;
	const near = paintStars(period, 0, h, 2, C, 4);
	const mid = paintStars(period, 0, h, 1, C, 4);
	let clear = 0;
	for (let p = 3; p < near.length; p += 4) if (near[p] === 0) clear++;
	assert.ok(clear > near.length / 4 * 0.95, 'mostly transparent');
	// every star's centre is lit in its own layer only
	for (const s of stars(period, h, 4)) {
		const x = Math.floor(s.x);
		const y = Math.floor(s.y);
		const inNear = at(near, period, x, y)[3] > 0;
		const inMid = at(mid, period, x, y)[3] > 0;
		if (depthOf(s) === 2) assert.ok(inNear, 'near star in the near layer');
		if (depthOf(s) === 1) assert.ok(inMid, 'middle star in the middle layer');
	}
});

test('the drift: the far sky holds, nearer stars slide faster, one whole dot at a time', () => {
	assert.equal(DRIFT[0], 0);
	assert.ok(DRIFT[2] > DRIFT[1] && DRIFT[1] > 0);
	assert.ok(DRIFT[2] <= 4, 'slow: a few CSS px a second at most');
	for (const [dots, k, ratio] of [
		[1400, 1, 1],
		[1750, 1, 1.25],
		[1050, 2, 1.5],
		[1440, 2, 2],
		[333, 1, 1]
	]) {
		const mid = driftLoop(dots, k, ratio, 1);
		const near = driftLoop(dots, k, ratio, 2);
		for (const l of [mid, near]) {
			assert.ok(l.period >= dots, 'a period covers the window, so no star shows twice');
			assert.equal(l.period % SKY_CELL, 0, 'a whole number of star cells, so the stars tile');
			assert.equal(l.steps, l.period, 'one dot per step');
			assert.ok(Math.abs(l.shift * ratio - l.period * k) < 1e-9, 'the loop moves whole device pixels');
		}
		assert.equal(mid.period, near.period);
		assert.ok(near.seconds < mid.seconds, 'near stars cross sooner');
		assert.ok(Math.abs(near.seconds - near.shift / DRIFT[2]) < 1e-9 && Math.abs(mid.seconds - mid.shift / DRIFT[1]) < 1e-9);
	}
});

test('shooting stars: the same seed gives the same ones, seconds apart, high in the sky and falling', () => {
	assert.deepEqual(shootingStar(42, 3), shootingStar(42, 3));
	const list = Array.from({ length: 200 }, (_, n) => shootingStar(7, n));
	for (const s of list) {
		assert.ok(s.wait >= SHOOTING.minWait && s.wait <= SHOOTING.maxWait, `${s.wait} ms`);
		assert.ok(SHOOTING.minWait >= 15_000 && SHOOTING.maxWait <= 90_000, 'never two at once, never long without one');
		assert.ok(s.x >= 0.1 && s.x <= 0.9 && s.y >= 0.04 && s.y <= 0.45, `starts at ${s.x}, ${s.y}`);
		assert.ok(s.dy > 0, 'it falls');
		assert.ok(Math.abs(s.dy) < Math.abs(s.dx), 'more across than down');
		assert.ok(s.ms >= 400 && s.ms <= 1500, 'gone in about a second');
	}
	assert.ok(list.some((s) => s.dx > 0) && list.some((s) => s.dx < 0), 'from either side');
	assert.ok(new Set(list.map((s) => s.wait)).size > 150, 'never a fixed beat');
	const other = Array.from({ length: 200 }, (_, n) => shootingStar(8, n));
	assert.notDeepEqual(list, other);
});

test('shooting stars come about every forty seconds, in the theme’s two colours by turns', () => {
	const list = Array.from({ length: 200 }, (_, n) => shootingStar(7, n));
	const mean = list.reduce((t, s) => t + s.wait, 0) / list.length;
	assert.ok(mean >= 30_000 && mean <= 50_000, `one every ${Math.round(mean / 1000)} s on average`);
	const c: SkyColours = { ground: [0, 0, 0], ink: [255, 255, 255], accent: [255, 120, 80], chat: [60, 200, 190] };
	assert.deepEqual([0, 1, 2, 3].map((n) => shootingInk(n, c)), [c.accent, c.chat, c.accent, c.chat]);
});
