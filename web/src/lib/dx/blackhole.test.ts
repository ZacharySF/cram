// node --test: the black hole in the night sky (blackhole.ts): where it sits, its shadow and photon ring, the lensed
// disk over and under the shadow, the side coming toward us brighter, the look's colours and the disk's smooth turn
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

test('the black hole sits far from Saturn, small beside it, inside the window at any size', () => {
	for (const [W, H] of [
		[1400, 900],
		[1280, 720],
		[1920, 1080],
		[2560, 1440],
		[900, 700],
		[390, 844]
	]) {
		const p = blackHolePlace(W, H);
		const s = saturnPlace(W, H);
		const se = saturnExtent(s.r);
		if (!p) {
			assert.ok(Math.min(W, H) < 600, `only left out of a small window, not ${W}×${H}`);
			continue;
		}
		const e = blackHoleExtent(p.r);
		assert.ok(p.x - e.w >= 0 && p.x + e.w <= W && p.y - e.h >= 0 && p.y + e.h <= H, `inside the window at ${W}×${H}`);
		assert.ok(Math.abs(p.x - s.x) >= e.w + se.w + 0.2 * W || Math.abs(p.y - s.y) >= e.h + se.h + 0.1 * H, `well clear of Saturn at ${W}×${H}`);
		assert.ok(p.r >= 0.2 * s.r && p.r <= 0.25 * s.r, `its shadow ${(p.r / s.r).toFixed(2)} of Saturn's planet at ${W}×${H}`);
		assert.ok(2 * e.w <= 0.42 * 2 * se.w, `well under half Saturn's width at ${W}×${H}`);
	}
	assert.ok(blackHolePlace(1400, 900), 'shown in an ordinary window');
});

test('every dot is whole, and the frame holds all of it', () => {
	for (const Rs of [6, 12, 16]) {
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

test('the shadow is an opaque dark disc, hugged by a thin bright photon ring', () => {
	const Rs = 12;
	const f = paintBlackHole(Rs, DUSK, 0);
	let inside = 0;
	let dark = 0;
	let ring = 0;
	let ringLit = 0;
	let ringShine = 0;
	for (let y = 0; y < f.h; y++)
		for (let x = 0; x < f.w; x++) {
			const dx = x + 0.5 - f.cx;
			const dy = y + 0.5 - f.cy;
			const d = Math.hypot(dx, dy);
			const p = (y * f.w + x) * 4;
			if (d < 0.9 * Rs) {
				// no star shows through any of it
				assert.equal(f.d[p + 3], 255, `a see-through dot in the shadow at (${x}, ${y})`);
				// its upper half, where the disk doesn't cross in front, is the ground
				if (dy < -0.1 * Rs) {
					inside++;
					if (!lit(f.d, p, DUSK)) dark++;
				}
			} else if (d >= Rs && d < Rs + 1.5 && dy < -0.4 * Rs) {
				ring++;
				if (lit(f.d, p, DUSK)) {
					ringLit++;
					ringShine += shine(f.d, p, DUSK);
				}
			}
		}
	assert.ok(dark >= 0.97 * inside, `${dark} of ${inside} dots dark in the shadow`);
	assert.ok(ringLit >= 0.6 * ring, `${ringLit} of ${ring} dots lit round the shadow's top`);
	assert.ok(ringShine / ringLit > 300, `the ring is bright: ${(ringShine / ringLit).toFixed(0)} over the ground`);
});

test('the disk is lensed: a halo arches over the shadow and a thinner arc shows under it', () => {
	const Rs = 14;
	const f = paintBlackHole(Rs, DUSK, 0);
	/** lit dots in the band of the column over the middle `from` to `to` shadow radii from the centre, down */
	const count = (from: number, to: number) => {
		let n = 0;
		for (let y = 0; y < f.h; y++)
			for (let x = 0; x < f.w; x++) {
				const dx = x + 0.5 - f.cx;
				const dy = (y + 0.5 - f.cy) / Rs;
				if (Math.abs(dx) < 0.5 * Rs && dy >= from && dy < to && lit(f.d, (y * f.w + x) * 4, DUSK)) n++;
			}
		return n;
	};
	const over = count(-2.2, -1.12);
	const under = count(1.12, 2.2);
	assert.ok(over > 0.5 * Rs * 3, `${over} dots in the halo over the shadow`);
	assert.ok(under > 0.4 * Rs, `${under} dots in the arc under it`);
	assert.ok(under < 0.7 * over, `the arc under it (${under}) thinner than the halo (${over})`);
	// and the disk itself crosses in front of the shadow's lower half
	assert.ok(count(0.05, 0.6) > 0.5 * Rs, 'the disk in front of the shadow');
});

test('the side of the disk coming toward us is brighter than the side going away', () => {
	const Rs = 14;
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
});

test('it is painted in the look: the same black hole in two sweeps takes each one’s colours', () => {
	/** which of the sweep's colours each lit dot is nearest, by its hue (its colour over its brightness) */
	const share = (c: LookColours) => {
		const f = paintBlackHole(14, c, 0);
		const n = [0, 0, 0];
		const hue = (r: number, g: number, b: number): Rgb => {
			const s = r + g + b || 1;
			return [r / s, g / s, b / s];
		};
		const sweep = c.sweep.map((s) => hue(...s));
		for (let p = 0; p < f.d.length; p += 4) {
			if (!lit(f.d, p, c)) continue;
			const h = hue(f.d[p] - c.ground[0], f.d[p + 1] - c.ground[1], f.d[p + 2] - c.ground[2]);
			const dist = sweep.map((s) => Math.hypot(s[0] - h[0], s[1] - h[1], s[2] - h[2]));
			const best = dist.indexOf(Math.min(...dist));
			// near-white dots are the hot inner edge, in the ink
			if (dist[best] < 0.06) n[best]++;
		}
		return { n, f };
	};
	const dusk = share(DUSK);
	const plum = share(PLUM);
	for (const [name, s] of [
		['dusk', dusk.n],
		['plum', plum.n]
	] as const)
		for (const i of [0, 1, 2]) assert.ok(s[i] > 15, `${name}: ${s[i]} dots in a${i + 1}`);
	let same = 0;
	for (let p = 0; p < dusk.f.d.length; p += 4) if (dusk.f.d[p] === plum.f.d[p] && dusk.f.d[p + 2] === plum.f.d[p + 2]) same++;
	assert.ok(same < 0.97 * (dusk.f.d.length / 4), 'another look, other colours');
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

test('the disk turns smoothly: each painted frame changes only a few of its dots, steadily, never a burst', () => {
	for (const Rs of [8, 14]) {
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
		// nearly all of it is gas going round (Saturn's slow face keeps its share under 2%), and still only a dozen or
		// two dots a frame
		assert.ok(max < 0.05, `Rs ${Rs}: at most ${(max * 100).toFixed(2)}% of the dots change in a frame`);
		assert.ok(max < 4 * mean, `Rs ${Rs}: no burst, ${(max * 100).toFixed(2)}% against ${(mean * 100).toFixed(2)}% on average`);
		assert.ok(steps.filter((s) => s > 0).length >= 0.9 * steps.length, `Rs ${Rs}: it moves on nearly every frame`);
	}
	assert.ok(SWIRL.dotsPerSecond >= 4 && SWIRL.dotsPerSecond <= 10, 'calm, in step with Saturn’s rings');
});

test('over a few seconds the disk has clearly turned, and the time it is shown at is all that matters', () => {
	const a = paintBlackHole(14, DUSK, 0);
	assert.deepEqual(paintBlackHole(14, DUSK, 0).d, a.d);
	assert.ok(change(a.d, paintBlackHole(14, DUSK, 4000).d) > 0.05, 'four seconds on, plenty has moved');
	// a model painted at another time first paints the same frame
	const m = blackHoleModel(14, DUSK);
	const d = new Uint8ClampedArray(m.w * m.h * 4);
	m.paint(7300, d);
	m.paint(0, d);
	assert.deepEqual(d, a.d);
});
