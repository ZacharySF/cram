// node --test: the night sky behind every page (sky.ts): where its stars fall, the Milky Way, the drift and the shooting stars
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firstDifference } from './frames.ts';
import { BEATS, COMET, DRIFT, SHOOTING, SKY_CELL, TWINKLE, comet, cometAt, depthOf, dotGrid, driftLoop, dust, paintBand, paintComet, paintStars, paintStreak, shootingInk, shootingStar, stars, twinkleOf, twinkleSprites, type SkyColours } from './sky.ts';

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

test('the theme’s colours tint about half the stars, plain ink still the biggest share', () => {
	// two in five tinted still read as mostly white; much past half would drown the white
	const all = [1, 2, 3, 4, 5].flatMap((seed) => stars(2560, 1440, seed));
	const tinted = all.filter((s) => s.tint !== 0).length / all.length;
	assert.ok(tinted >= 0.46 && tinted <= 0.56, `${(tinted * 100).toFixed(1)}% tinted`);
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
	assert.equal(firstDifference(a, paintBand(w, h, C, 3)), -1, 'the same band every time');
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

test('the band’s dust leans clearly toward the theme’s colours, still paler than them', () => {
	const [w, h] = [800, 500];
	const d = paintBand(w, h, C, 2);
	// a dust dot is its colour laid at one fixed strength over the ground: undo that and see how far it sits from
	// plain ink toward the chat or main colour (0 ink, 1 the colour itself)
	const lean = { chat: [] as number[], accent: [] as number[] };
	for (let p = 0; p < d.length; p += 4) {
		const px = [d[p], d[p + 1], d[p + 2]];
		if (px.every((v, i) => v === C.ground[i])) continue;
		const col = px.map((v, i) => (v - 0.76 * C.ground[i]) / 0.24);
		for (const k of ['chat', 'accent'] as const) {
			const to = C[k].map((v, i) => v - C.ink[i]);
			const off = col.map((v, i) => v - C.ink[i]);
			const t = off.reduce((s, v, i) => s + v * to[i], 0) / to.reduce((s, v) => s + v * v, 0);
			const miss = Math.hypot(...off.map((v, i) => v - t * to[i]));
			if (t > 0.05 && t <= 1 && miss < 5) lean[k].push(t);
		}
	}
	const mean = (l: number[]) => l.reduce((s, v) => s + v, 0) / l.length;
	assert.ok(lean.chat.length > 100 && lean.accent.length > 100);
	assert.ok(mean(lean.chat) > 0.55 && mean(lean.chat) < 0.8, `chat dust ${mean(lean.chat).toFixed(2)} of the way`);
	assert.ok(mean(lean.accent) > 0.45 && mean(lean.accent) < 0.7, `main dust ${mean(lean.accent).toFixed(2)} of the way`);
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

test('a few dozen stars twinkle on a screen, mostly bright ones, never all; none with motion reduced', () => {
	for (const seed of [1, 2, 3, 4]) {
		const all = stars(1400, 900, seed);
		const on = all.filter((s) => twinkleOf(s, false, seed));
		assert.ok(on.length >= 15 && on.length <= 60, `${on.length} of ${all.length} twinkle`);
		assert.ok(on.length < all.length * 0.3, 'a small share');
		assert.ok(on.filter((s) => depthOf(s) === 2).length > on.length / 2, 'mostly the bright ones');
		assert.ok(on.every((s) => depthOf(s) > 0), 'the faintest are too faint to see fade');
		assert.equal(all.filter((s) => twinkleOf(s, true, seed)).length, 0, 'none when motion is reduced');
		// the same stars every time, and another sky picks others
		assert.deepEqual(all.map((s) => twinkleOf(s, false, seed)), all.map((s) => twinkleOf(s, false, seed)));
	}
	const pick = (seed: number) => new Set(stars(1400, 900, 1).filter((s) => twinkleOf(s, false, seed)).map(key));
	const a = pick(1);
	const b = [...pick(2)];
	assert.ok(b.filter((k) => a.has(k)).length < b.length / 2);
});

test('each twinkle is slow and on its own beat: seconds long, out of step with the others, dimming but not vanishing', () => {
	assert.ok(TWINKLE.minPeriod >= 4000 && TWINKLE.maxPeriod <= 14_000 && TWINKLE.minPeriod < TWINKLE.maxPeriod);
	const on = [1, 2, 3].flatMap((seed) => stars(2560, 1440, seed).flatMap((s) => twinkleOf(s, false, seed) ?? []));
	for (const t of on) {
		assert.ok(t.period >= TWINKLE.minPeriod && t.period <= TWINKLE.maxPeriod, `${t.period} ms`);
		assert.ok(t.delay <= 0 && t.delay > -t.period, 'starts somewhere inside its own cycle');
		assert.ok(t.low > 0 && t.low <= 0.4, `dims to ${t.low}`);
	}
	assert.ok(new Set(on.map((t) => Math.round(t.period / 100))).size > 20, 'periods differ');
	assert.ok(new Set(on.map((t) => Math.round((t.delay / t.period) * 20))).size >= 15, 'phases differ');
});

test('twinkles share a handful of beats per depth, a few stars to each, so the sky runs few animations', () => {
	for (const seed of [1, 2, 3])
		for (const depth of [1, 2] as const) {
			const on = stars(1400, 900, seed).filter((s) => depthOf(s) === depth && twinkleOf(s, false, seed));
			const beats = new Map<number, number>();
			for (const s of on) {
				const t = twinkleOf(s, false, seed)!;
				beats.set(t.beat, (beats.get(t.beat) ?? 0) + 1);
				// one beat, one period and phase
				const same = on.map((o) => twinkleOf(o, false, seed)!).find((o) => o.beat === t.beat)!;
				assert.deepEqual([t.period, t.delay, t.low], [same.period, same.delay, same.low]);
			}
			assert.ok(beats.size <= BEATS && BEATS <= 10);
			assert.ok(beats.size >= Math.min(on.length, BEATS) / 2, `${on.length} stars on ${beats.size} beats`);
			assert.ok(Math.max(...beats.values()) <= Math.max(3, on.length / 3), 'no beat takes most of the stars');
		}
});

test('a twinkling star leaves its drifting layer for its own sprite, which repeats with the layer', () => {
	const period = 6 * SKY_CELL;
	const extra = 300;
	const h = 400;
	const w = period + extra;
	for (const depth of [1, 2] as const) {
		const layer = paintStars(period, extra, h, depth, C, 3, false);
		const sprites = twinkleSprites(period, extra, h, depth, C, false, 3);
		const own = stars(period, h, 3).filter((s) => depthOf(s) === depth && twinkleOf(s, false, 3));
		assert.ok(own.length > 0);
		for (const s of own) {
			const x = Math.floor(s.x);
			const y = Math.floor(s.y);
			assert.equal(at(layer, w, x, y)[3], 0, 'not painted in the layer');
			// its sprite sits on the dot grid with the star lit, here and again a period on when the strip shows it there
			for (const ox of [0, period].filter((o) => x + o < w)) {
				const sp = sprites.find((p) => x + ox >= p.x && x + ox < p.x + p.w && y >= p.y && y < p.y + p.h && p.twinkle.period === twinkleOf(s, false, 3)?.period);
				assert.ok(sp, `a sprite for the star at ${x + ox}, ${y}`);
				assert.ok(Number.isInteger(sp.x) && Number.isInteger(sp.y));
				assert.ok(at(sp.d, sp.w, x + ox - sp.x, y - sp.y)[3] > 0, 'the star is in its sprite');
			}
		}
		// held still, nothing leaves the layer
		assert.equal(twinkleSprites(period, extra, h, depth, C, true, 3).length, 0);
		assert.equal(firstDifference(paintStars(period, extra, h, depth, C, 3, true), paintStars(period, extra, h, depth, C, 3)), -1, `the same layer at depth ${depth}`);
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
		assert.ok(SHOOTING.minWait >= 6_000 && SHOOTING.maxWait <= 26_000, 'never two at once, never long without one');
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

test('shooting stars come about every sixteen seconds, eight to twenty-five apart, in the theme’s two colours by turns', () => {
	const list = Array.from({ length: 400 }, (_, n) => shootingStar(7, n));
	const mean = list.reduce((t, s) => t + s.wait, 0) / list.length;
	assert.ok(mean >= 14_000 && mean <= 19_000, `one every ${Math.round(mean / 1000)} s on average`);
	const waits = list.map((s) => s.wait);
	assert.ok(Math.min(...waits) < 9_000 && Math.max(...waits) > 24_000, 'the whole spread is used');
	assert.ok(Math.min(...waits) >= 8_000 && Math.max(...waits) <= 25_000);
	const c: SkyColours = { ground: [0, 0, 0], ink: [255, 255, 255], accent: [255, 120, 80], chat: [60, 200, 190] };
	assert.deepEqual([0, 1, 2, 3].map((n) => shootingInk(n, c)), [c.accent, c.chat, c.accent, c.chat]);
});

test('comets: rarer than shooting stars, one every minute or two, the same seed the same comets', () => {
	assert.deepEqual(comet(42, 3), comet(42, 3));
	assert.notDeepEqual(comet(42, 3), comet(43, 3));
	const list = Array.from({ length: 400 }, (_, n) => comet(9, n));
	for (const c of list) assert.ok(c.wait >= COMET.minWait && c.wait <= COMET.maxWait, `${c.wait} ms`);
	assert.ok(COMET.minWait >= 55_000 && COMET.maxWait <= 125_000);
	assert.ok(COMET.minWait > SHOOTING.maxWait, 'always rarer than a shooting star');
	const mean = list.reduce((t, c) => t + c.wait, 0) / list.length;
	assert.ok(mean >= 75_000 && mean <= 105_000, `one every ${Math.round(mean / 1000)} s on average`);
	assert.ok(new Set(list.map((c) => c.wait)).size > 300, 'never a fixed beat');
});

test('a comet crosses part of the sky slowly, over several seconds, on a gentle curve, staying in view', () => {
	const list = Array.from({ length: 300 }, (_, n) => comet(5, n));
	const heading = (c: (typeof list)[number], t: number) => {
		const [x0, y0] = cometAt(c, t - 0.001);
		const [x1, y1] = cometAt(c, t + 0.001);
		return Math.atan2(y1 - y0, x1 - x0);
	};
	for (const c of list) {
		assert.ok(c.ms >= 5_000 && c.ms <= 12_000, `${c.ms} ms`);
		assert.ok(cometAt(c, 0).every((v) => v === 0), 'it starts where it starts');
		const [ex, ey] = cometAt(c, 1);
		const travel = Math.hypot(ex, ey);
		assert.ok(travel >= 0.18 && travel <= 0.45, `travels ${travel.toFixed(2)} of the width`);
		// far slower than a shooting star, which crosses a fifth of the sky in under a second
		assert.ok(travel / (c.ms / 1000) < 0.08, 'slow');
		assert.ok(Math.abs(ey) < Math.abs(ex), 'more across than up or down');
		let turn = heading(c, 0.999) - heading(c, 0.001);
		turn = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) * (180 / Math.PI);
		assert.ok(turn >= 6 && turn <= 32, `turns ${turn.toFixed(1)}°`);
		for (let t = 0; t <= 1; t += 0.05) {
			const [x, y] = cometAt(c, t);
			// x and the drop are shares of the width; the start's y a share of the height (a 16:10 window here)
			assert.ok(c.x + x >= 0.02 && c.x + x <= 0.98, `x ${(c.x + x).toFixed(2)}`);
			assert.ok(c.y + y * 1.6 >= 0.02 && c.y + y * 1.6 <= 0.8, `y ${(c.y + y * 1.6).toFixed(2)}`);
		}
	}
	assert.ok(list.some((c) => c.dx > 0) && list.some((c) => c.dx < 0), 'from either side');
	assert.ok(list.some((c) => c.bend > 0) && list.some((c) => c.bend < 0), 'curving either way');
});

test('a comet is a bright head and a long glowing tail behind it, fading out, in the theme’s two colours', () => {
	const c: SkyColours = { ground: [0, 0, 0], ink: [255, 255, 255], accent: [255, 120, 80], chat: [60, 200, 190] };
	const length = 120;
	const [ux, uy] = [Math.cos(0.3), Math.sin(0.3)];
	const s = paintComet(ux, uy, length, c, 0);
	const streak = paintStreak(ux, uy, 60, c.accent);
	assert.ok(s.w * s.h > 2 * streak.w * streak.h, 'a longer, wider tail than a shooting star’s');
	const lit: { along: number; across: number; a: number; rgb: number[] }[] = [];
	for (let y = 0; y < s.h; y++)
		for (let x = 0; x < s.w; x++) {
			const p = (y * s.w + x) * 4;
			if (!s.d[p + 3]) continue;
			const dx = x - s.head[0];
			const dy = y - s.head[1];
			lit.push({ along: -(dx * ux + dy * uy), across: -dx * uy + dy * ux, a: s.d[p + 3], rgb: [s.d[p], s.d[p + 1], s.d[p + 2]] });
		}
	assert.ok(lit.length < s.w * s.h * 0.35, 'see-through between its dots');
	// the tail trails behind the head, never ahead of it
	for (const p of lit) assert.ok(p.along >= -8, `a dot ${p.along.toFixed(1)} ahead of the head`);
	assert.ok(Math.max(...lit.map((p) => p.along)) >= 0.75 * length, 'the tail runs most of its length');
	const near = lit.filter((p) => p.along >= 0 && p.along < length / 3).length;
	const far = lit.filter((p) => p.along >= (2 * length) / 3).length;
	assert.ok(near > 2 * far && far > 0, `${near} dots near the head, ${far} far down the tail`);
	// the head is the brightest part
	const glow = (p: (typeof lit)[number]) => p.a * (p.rgb[0] + p.rgb[1] + p.rgb[2]);
	const head = Math.max(...lit.filter((p) => Math.hypot(p.along, p.across) < 3).map(glow));
	assert.ok(lit.every((p) => Math.hypot(p.along, p.across) < 3 || glow(p) <= head));
	const leans = (col: readonly number[]) => lit.filter((p) => p.along > 10 && p.rgb.every((v, i) => Math.abs(v - col[i]) < 40)).length;
	assert.ok(leans(c.accent) > 10 && leans(c.chat) > 10, `${leans(c.accent)} main, ${leans(c.chat)} chat dots in the tail`);
});
