// node --test: the light-bending and the glow's shapes behind the hole lab's mocks (trace.ts, glow.ts)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { B_C, bendAt, traceRay } from './trace.ts';
import { hazeDensity, isSite, laneCover, lensSource, rimThin } from './glow.ts';

test('far from the hole a sight line bends by about 4/b + 15π/4b², as Einstein has it', () => {
	for (const b of [40, 60, 120, 300]) {
		const a = bendAt(b);
		const want = 4 / b + (15 * Math.PI) / (4 * b * b);
		assert.ok(Math.abs(a - want) / want < 0.01, `b ${b}: bent ${a}, want ${want}`);
	}
});

test('a sight line falls in just inside the shadow and escapes just outside it, bent the more the closer', () => {
	assert.equal(traceRay(0.98 * B_C, 0).falls, true);
	assert.equal(traceRay(0, -0.98 * B_C).falls, true);
	assert.equal(traceRay(1.02 * B_C, 0).falls, false);
	assert.ok(bendAt(1.01 * B_C) > Math.PI, 'one that grazes the shadow winds round it');
	assert.ok(bendAt(2 * B_C) > bendAt(3 * B_C));
});

test('starlight from straight behind the hole shows as a ring a little outside thetaE, and is unbent at the edge of the lens', () => {
	const thetaE = 2 * B_C;
	const reach = 12 * B_C;
	// inside the ring the sky comes from the far side, outside from the near side; the strong bending near the hole
	// widens the ring a little past the far-off formula's thetaE
	assert.ok(lensSource(0.95 * thetaE, bendAt(0.95 * thetaE), thetaE, reach) < 0);
	assert.ok(lensSource(1.25 * thetaE, bendAt(1.25 * thetaE), thetaE, reach) > 0);
	assert.equal(lensSource(reach, bendAt(reach), thetaE, reach), reach);
	assert.equal(lensSource(2 * reach, bendAt(2 * reach), thetaE, reach), 2 * reach);
});

test('the lens fades out smoothly: no seam where it stops', () => {
	const thetaE = 2 * B_C;
	const reach = 12 * B_C;
	let prev = lensSource(3 * thetaE, bendAt(3 * thetaE), thetaE, reach);
	for (let b = 3 * thetaE + 0.25; b <= reach + 2; b += 0.25) {
		const s = lensSource(b, bendAt(b), thetaE, reach);
		assert.ok(s > prev && s - prev < 0.6, `at b ${b.toFixed(2)} the sky jumps from ${prev} to ${s}`);
		prev = s;
	}
});

test('the haze is densest at the hole and thins to nothing with no edge', () => {
	const ext = { w: 46, h: 27 };
	const roll = 0.05;
	const peak = hazeDensity(0, 0, ext, roll);
	assert.ok(peak > 0.1 && peak < 0.5, `peak ${peak}`);
	for (const ang of [0, 0.7, 1.6, 2.5, 3.6, 5]) {
		let prev = peak;
		for (let d = 1; d < 400; d++) {
			const v = hazeDensity(d * Math.cos(ang), d * Math.sin(ang), ext, roll);
			assert.ok(v <= prev + 1e-12, `rises at ${d} along ${ang}`);
			assert.ok(prev - v < 0.02, `a step at ${d} along ${ang}`);
			prev = v;
		}
		assert.ok(prev < 0.002, `still ${prev} far out along ${ang}`);
	}
	// wider across than up, like the disk
	assert.ok(hazeDensity(60, 0, ext, 0) > hazeDensity(0, 60, ext, 0));
});

test('the disk thins at its rim to the sky’s own density, and only there', () => {
	const inner = 6;
	const outer = 19.5;
	const floor = 0.1;
	assert.equal(rimThin(inner, inner, outer, 0.6, floor), 1);
	assert.equal(rimThin(9, inner, outer, 0.6, floor), 1);
	assert.ok(Math.abs(rimThin(outer, inner, outer, 0.6, floor) - floor) < 1e-9);
	let prev = 1;
	for (let r = inner; r <= outer; r += 0.1) {
		const v = rimThin(r, inner, outer, 0.6, floor);
		assert.ok(v <= prev + 1e-12 && v >= floor - 1e-12);
		prev = v;
	}
	assert.equal(rimThin(14, inner, outer, 0, floor), 1, 'no thinning asked for, none done');
});

test('star sites are single dots like the stars: no two touch', () => {
	let n = 0;
	const size = 200;
	for (let y = 0; y < size; y++)
		for (let x = 0; x < size; x++) {
			if (!isSite(x, y, 7)) continue;
			n++;
			for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (i || j) assert.ok(!isSite(x + i, y + j, 7), `sites touch at ${x},${y}`);
		}
	// about one dot in nine: dense enough to draw a disk with, never a blob
	const share = n / size ** 2;
	assert.ok(share > 0.08 && share < 0.14, `share ${share}`);
});

test('the dust lane is a long dark strip across the sky, not a blot on the hole', () => {
	const lane = { x: 100, y: 100, angle: -0.5, width: 16 };
	assert.ok(laneCover(100, 100, lane, 3) > 0.5);
	const far = 220;
	assert.ok(laneCover(100 + far * Math.cos(lane.angle), 100 + far * Math.sin(lane.angle), lane, 3) > 0.4, 'it runs on past the hole');
	const off = 60;
	assert.equal(laneCover(100 - off * Math.sin(lane.angle), 100 + off * Math.cos(lane.angle), lane, 3), 0);
	for (let x = 0; x < 300; x++) {
		const v = laneCover(x, 80, lane, 3);
		assert.ok(v >= 0 && v <= 1);
	}
});
