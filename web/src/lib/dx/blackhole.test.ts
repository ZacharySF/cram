// node --test: the black hole in the night sky (blackhole.ts): where it sits, its shadow and photon ring, the dense disk
// band and the lensed halo over the shadow, the side coming toward us brighter, the look's colours and the smooth swirl
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SWIRL, blackHoleExtent, blackHoleModel, blackHolePlace, paintBlackHole } from './blackhole.ts';
import { TURN, saturnExtent, saturnPlace } from './saturn.ts';
import type { LookColours, Rgb } from './sky.ts';

const DUSK: LookColours = {
	ground: [10, 12, 20],
	ink: [240, 240, 245],
	sweep: [
		[230, 90, 70],
		[235, 200, 110],
		[90, 170, 230]
	]
};
const PLUM: LookColours = {
	ground: [12, 10, 18],
	ink: [240, 238, 245],
	sweep: [
		[200, 60, 150],
		[170, 110, 220],
		[150, 220, 120]
	]
};

/** A frame's dots that show something other than the ground (lit), and how bright they are over it. */
const lit = (d: Uint8ClampedArray, p: number, c: LookColours) => d[p + 3] === 255 && (d[p] !== c.ground[0] || d[p + 1] !== c.ground[1] || d[p + 2] !== c.ground[2]);
const shine = (d: Uint8ClampedArray, p: number, c: LookColours) => d[p] + d[p + 1] + d[p + 2] - c.ground[0] - c.ground[1] - c.ground[2];

/** The share of the dots in a box (in shadow radii from the centre, y down) that are lit. */
function density(f: { w: number; h: number; cx: number; cy: number; d: Uint8ClampedArray }, Rs: number, x0: number, x1: number, y0: number, y1: number, c = DUSK) {
	let n = 0;
	let on = 0;
	for (let y = 0; y < f.h; y++)
		for (let x = 0; x < f.w; x++) {
			const dx = (x + 0.5 - f.cx) / Rs;
			const dy = (y + 0.5 - f.cy) / Rs;
			if (dx < x0 || dx >= x1 || dy < y0 || dy >= y1) continue;
			n++;
			if (lit(f.d, (y * f.w + x) * 4, c)) on++;
		}
	return { n, on, share: on / n };
}

test('the black hole sits down in the bottom left, small with distance beside Saturn, clear of it, inside the window', () => {
	for (const [W, H] of [
		[1568, 958],
		[1400, 900],
		[1280, 720],
		[1920, 1080],
		[2560, 1440],
		[900, 700],
		[390, 844],
		[844, 390]
	]) {
		const p = blackHolePlace(W, H);
		const s = saturnPlace(W, H);
		const se = saturnExtent(s.r);
		if (!p) {
			assert.ok(Math.min(W, H) < 600, `only left out of a small window, not ${W}×${H}`);
			continue;
		}
		assert.ok(Math.min(W, H) >= 600, `left out of a small window ${W}×${H}`);
		const e = blackHoleExtent(p.r);
		assert.ok(p.x - e.w >= 0 && p.y + e.h <= H, `inside the window at ${W}×${H}`);
		assert.ok(p.x + e.w <= 0.3 * W && p.y - e.h >= 0.55 * H, `in the bottom left at ${W}×${H}`);
		assert.ok(p.x + e.w < s.x - se.w && p.y - e.h > s.y + se.h, `clear of Saturn at ${W}×${H}`);
		assert.ok(p.r >= 0.18 * s.r && p.r <= 0.25 * s.r, `its shadow ${(p.r / s.r).toFixed(2)} of Saturn's planet at ${W}×${H}`);
		// the shadow small beside its wide disk
		assert.ok(e.w >= 3.8 * p.r, `it reaches ${(e.w / p.r).toFixed(1)} shadow radii across at ${W}×${H}`);
		const share = e.w / se.w;
		assert.ok(share >= 0.3 && share <= 0.45, `${(share * 100).toFixed(0)}% of Saturn's width at ${W}×${H}`);
	}
	// the user's window: on a course's pages it clears the folded course rail (about 95 px), and on Home it sits in the
	// margin left of the courses, which start about 192 px in
	const p = blackHolePlace(1568, 958)!;
	const e = blackHoleExtent(p.r);
	assert.ok(p.x - e.w >= 95, `clear of the course rail at 1568×958: from ${(p.x - e.w).toFixed(0)} px`);
	assert.ok(p.x + e.w <= 192, `in the left margin at 1568×958: reaches ${(p.x + e.w).toFixed(0)} px`);
});

test('every dot is whole, and the frame holds all of it', () => {
	for (const Rs of [8, 14, 21]) {
		const f = paintBlackHole(Rs, DUSK, 0);
		const e = blackHoleExtent(Rs);
		let solid = 0;
		for (let y = 0; y < f.h; y++)
			for (let x = 0; x < f.w; x++) {
				const a = f.d[(y * f.w + x) * 4 + 3];
				if (a === 0) continue;
				assert.equal(a, 255, 'a dot is there or not');
				solid++;
				assert.ok(Math.abs(x + 0.5 - f.cx) <= e.w + 0.5 && Math.abs(y + 0.5 - f.cy) <= e.h + 0.5, `Rs ${Rs}: a dot at (${x}, ${y}) past its extent`);
			}
		assert.ok(solid > 0);
	}
});

test('the shadow is an opaque black disc, hugged by a crisp, unbroken photon ring, the brightest thing in it', () => {
	for (const Rs of [14, 21]) {
		const f = paintBlackHole(Rs, DUSK, 0);
		let inside = 0;
		let dark = 0;
		for (let y = 0; y < f.h; y++)
			for (let x = 0; x < f.w; x++) {
				const dx = x + 0.5 - f.cx;
				const dy = y + 0.5 - f.cy;
				const p = (y * f.w + x) * 4;
				if (Math.hypot(dx, dy) >= 0.9 * Rs) continue;
				// no star shows through any of it
				assert.equal(f.d[p + 3], 255, `Rs ${Rs}: a see-through dot in the shadow at (${x}, ${y})`);
				// above the band crossing in front of it, it is the ground
				if (dy < -0.1 * Rs) {
					inside++;
					if (!lit(f.d, p, DUSK)) dark++;
				}
			}
		assert.ok(dark === inside, `Rs ${Rs}: ${inside - dark} lit dots in the shadow`);
		// all round its top half, every step of the way, a bright dot just outside the shadow
		let ringShine = 0;
		for (let k = 0; k <= 180; k++) {
			const a = (k * Math.PI) / 180;
			const x = Math.floor(f.cx + (Rs + 0.6) * Math.cos(a));
			const y = Math.floor(f.cy - (Rs + 0.6) * Math.sin(a));
			const p = (y * f.w + x) * 4;
			assert.ok(lit(f.d, p, DUSK), `Rs ${Rs}: the ring broken at ${k}°`);
			ringShine += shine(f.d, p, DUSK);
		}
		let diskShine = 0;
		let disk = 0;
		for (let p = 0; p < f.d.length; p += 4)
			if (lit(f.d, p, DUSK)) {
				diskShine += shine(f.d, p, DUSK);
				disk++;
			}
		assert.ok(ringShine / 181 > 1.3 * (diskShine / disk), `Rs ${Rs}: the ring ${(ringShine / 181).toFixed(0)} against ${(diskShine / disk).toFixed(0)} on average`);
	}
});

test('a dense band crosses in front of the shadow and reaches well past it both ways', () => {
	const Rs = 21;
	const f = paintBlackHole(Rs, DUSK, 0);
	// across the shadow's lower half, in front of it
	let best = 0;
	for (let y = 0.05; y < 0.6; y += 1 / Rs) best = Math.max(best, density(f, Rs, -0.8, 0.8, y, y + 1 / Rs).share);
	assert.ok(best > 0.85, `its densest row across the shadow ${(best * 100).toFixed(0)}% lit`);
	assert.ok(density(f, Rs, -0.8, 0.8, 0.1, 0.5).share > 0.5, 'the band is solid across the shadow');
	// out past the shadow on both sides, along the disk's line
	for (const [x0, x1, side] of [
		[-3, -1.6, 'left'],
		[1.6, 3, 'right']
	] as const)
		assert.ok(density(f, Rs, x0, x1, -0.4, 0.4).share > 0.3, `the band reaches out to the ${side}`);
});

test('the lensed far side arches unbroken over the shadow, with a thinner arc under it', () => {
	const Rs = 21;
	const f = paintBlackHole(Rs, DUSK, 0);
	// every way out from the centre across the top meets the halo, outside the photon ring, if sparsely through the
	// haze on the side going away
	for (let k = 20; k <= 160; k++) {
		const a = (k * Math.PI) / 180;
		let on = 0;
		let n = 0;
		for (let t = 1.15 * Rs; t < 2 * Rs; t += 0.5, n++) if (lit(f.d, (Math.floor(f.cy - t * Math.sin(a)) * f.w + Math.floor(f.cx + t * Math.cos(a))) * 4, DUSK)) on++;
		assert.ok(on >= 0.25 * n, `the halo broken at ${k}°: ${on} of ${n}`);
	}
	const over = density(f, Rs, -1.2, 1.2, -2.1, -1.1);
	const under = density(f, Rs, -1.2, 1.2, 1.1, 2.1);
	assert.ok(over.share > 0.6, `the halo ${(over.share * 100).toFixed(0)}% lit`);
	assert.ok(under.on > 0.25 * over.on, `an arc under the shadow: ${under.on} dots`);
	assert.ok(under.on < 0.8 * over.on, `the arc under it (${under.on}) thinner than the halo (${over.on})`);
});

test('the side of the disk coming toward us is brighter than the side going away, which still shows', () => {
	const Rs = 21;
	const f = paintBlackHole(Rs, DUSK, 0);
	let left = 0;
	let right = 0;
	for (let y = 0; y < f.h; y++)
		for (let x = 0; x < f.w; x++) {
			const dx = x + 0.5 - f.cx;
			const p = (y * f.w + x) * 4;
			if (Math.abs(dx) < 1.2 * Rs || !lit(f.d, p, DUSK)) continue;
			if (dx < 0) left += shine(f.d, p, DUSK);
			else right += shine(f.d, p, DUSK);
		}
	assert.ok(left > 1.6 * right, `coming toward us ${left}, going away ${right}`);
	assert.ok(right > 0.2 * left, `going away it still shows: ${right} against ${left}`);
});

/** Which of the ink and the sweep's colours each lit dot in a frame is nearest, by its hue (its colour over its
 * brightness), on the left and right of the shadow. */
function hues(c: LookColours) {
	const f = paintBlackHole(21, c, 0);
	const hue = (r: number, g: number, b: number): Rgb => {
		const s = r + g + b || 1;
		return [r / s, g / s, b / s];
	};
	const refs = [c.ink, ...c.sweep].map((s) => hue(...s));
	const left = [0, 0, 0, 0];
	const right = [0, 0, 0, 0];
	for (let y = 0; y < f.h; y++)
		for (let x = 0; x < f.w; x++) {
			const p = (y * f.w + x) * 4;
			if (!lit(f.d, p, c)) continue;
			const h = hue(f.d[p] - c.ground[0], f.d[p + 1] - c.ground[1], f.d[p + 2] - c.ground[2]);
			const dist = refs.map((s) => Math.hypot(s[0] - h[0], s[1] - h[1], s[2] - h[2]));
			(x + 0.5 < f.cx ? left : right)[dist.indexOf(Math.min(...dist))]++;
		}
	return { f, left, right };
}

test('it is painted by heat in the look: white-hot ink, then a1 and a2, and a3 only at the faint rim', () => {
	for (const [name, c] of [
		['dusk', DUSK],
		['plum', PLUM]
	] as const) {
		const { left, right } = hues(c);
		const all = left.map((v, i) => v + right[i]);
		const sum = all.reduce((a, b) => a + b);
		assert.ok(left[0] > 40, `${name}: ${left[0]} white-hot dots coming toward us`);
		assert.ok(all[1] > 0.15 * sum && all[2] > 0.15 * sum, `${name}: a1 ${all[1]}, a2 ${all[2]} of ${sum}`);
		// going away the gas is dimmer, not another colour
		const r = right.reduce((a, b) => a + b);
		assert.ok(right[3] < 0.1 * r, `${name}: ${right[3]} of ${r} dots going away in a3`);
	}
	// another look, other colours
	const a = paintBlackHole(21, DUSK, 0).d;
	const b = paintBlackHole(21, PLUM, 0).d;
	let same = 0;
	for (let p = 0; p < a.length; p += 4) if (a[p + 3] && a[p] === b[p] && a[p + 2] === b[p + 2]) same++;
	assert.ok(same < 0.2 * (a.length / 4), `${same} dots the same in another look`);
});

/** The share of its dots (any dot either frame shows) that visibly differ between two frames: on or off, or a shade
 * more than a few steps apart (a colour drifting a step at a time reads as smooth). */
const change = (a: Uint8ClampedArray, b: Uint8ClampedArray) => {
	let n = 0;
	let on = 0;
	for (let p = 0; p < a.length; p += 4) {
		if (!a[p + 3] && !b[p + 3]) continue;
		on++;
		if (a[p + 3] !== b[p + 3] || Math.abs(a[p] - b[p]) + Math.abs(a[p + 1] - b[p + 1]) + Math.abs(a[p + 2] - b[p + 2]) > 24) n++;
	}
	return n / on;
};

test('the disk swirls smoothly: each painted frame changes only a few of its dots, steadily, never a burst', () => {
	for (const Rs of [14, 21]) {
		const m = blackHoleModel(Rs, DUSK);
		const steps: number[] = [];
		let prev = new Uint8ClampedArray(m.w * m.h * 4);
		m.paint(0, prev);
		for (let f = 1; f <= 80; f++) {
			const next = new Uint8ClampedArray(m.w * m.h * 4);
			m.paint((f * 1000) / TURN.fps, next);
			steps.push(change(prev, next));
			prev = next;
		}
		const mean = steps.reduce((s, v) => s + v, 0) / steps.length;
		const max = Math.max(...steps);
		assert.ok(max < 0.02, `Rs ${Rs}: at most ${(max * 100).toFixed(2)}% of the dots change in a frame`);
		assert.ok(max < 3 * mean, `Rs ${Rs}: no burst, ${(max * 100).toFixed(2)}% against ${(mean * 100).toFixed(2)}% on average`);
		assert.ok(steps.filter((s) => s > 0).length >= 0.95 * steps.length, `Rs ${Rs}: it moves on nearly every frame`);
	}
	assert.ok(SWIRL.dotsPerSecond >= 3 && SWIRL.dotsPerSecond < TURN.ringDotsPerSecond, 'slow, slower than Saturn’s rings, as a far thing seems');
});

test('over a few seconds the disk has clearly swirled, and the time it is shown at is all that matters', () => {
	const a = paintBlackHole(14, DUSK, 0);
	assert.deepEqual(paintBlackHole(14, DUSK, 0).d, a.d);
	assert.ok(change(a.d, paintBlackHole(14, DUSK, 4000).d) > 0.1, 'four seconds on, plenty has moved');
	// a model painted at another time first paints the same frame
	const m = blackHoleModel(14, DUSK);
	const d = new Uint8ClampedArray(m.w * m.h * 4);
	m.paint(7300, d);
	m.paint(0, d);
	assert.deepEqual(d, a.d);
});
