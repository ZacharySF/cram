// node --test: Saturn in the night sky (saturn.ts): where it sits, which of planet and rings is nearer, the shadows,
// the rings' gaps and the slow turn
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SATURN, TURN, paintSaturn, ringDensity, saturnAt, saturnExtent, saturnPlace } from './saturn.ts';
import type { SkyColours } from './sky.ts';

const C: SkyColours = { ground: [10, 12, 20], ink: [240, 240, 245], accent: [230, 120, 90], chat: [90, 170, 230] };

/** A point given in the rings' own tilt (u along their long axis, v across it, planet radii) as on screen. */
const screen = (u: number, v: number): [number, number] => {
	const c = Math.cos(SATURN.roll);
	const s = Math.sin(SATURN.roll);
	return [u * c - v * s, u * s + v * c];
};

test('Saturn sits in the right of the sky, a feature but not the whole view, inside the window at any size', () => {
	const { x, r } = saturnPlace(1400, 900);
	const wide = 2 * saturnExtent(r).w;
	assert.ok(wide >= 180 && wide <= 260, `${wide.toFixed(0)} px wide at 1400×900`);
	for (const [W, H] of [
		[1400, 900],
		[1280, 720],
		[1920, 1080],
		[2560, 1440],
		[900, 700],
		[390, 844]
	]) {
		const p = saturnPlace(W, H);
		const e = saturnExtent(p.r);
		assert.ok(p.x - e.w >= W / 2, `kept off the left at ${W}×${H}`);
		assert.ok(p.x + e.w <= W && p.y - e.h >= 0 && p.y + e.h <= H / 2 + e.h, `inside the window and high at ${W}×${H}`);
		assert.ok(2 * e.w <= W * 0.45, `never fills the view at ${W}×${H}`);
	}
});

test('the near half of the rings passes in front of the planet, the far half behind it', () => {
	// straight below the centre the rings' near arc crosses the planet's face; straight above, their far arc is behind it
	const near = saturnAt(...screen(0, -0.6));
	assert.ok(near.planet && near.ring, 'both there below the centre');
	assert.equal(near.front, 'ring');
	const far = saturnAt(...screen(0, 0.6));
	assert.ok(far.planet && far.ring, 'both there above the centre');
	assert.equal(far.front, 'planet');
	// out to the sides only the rings, and nothing past them
	assert.equal(saturnAt(...screen(1.8, 0)).front, 'ring');
	assert.equal(saturnAt(...screen(2.6, 0)).front, null);
	assert.equal(saturnAt(...screen(0, 0)).front, 'planet');
});

test('the planet is lit from one side: bright toward the sun, a dithered terminator, the far side dark', () => {
	const lightAt = (X: number) => saturnAt(X, 0.05).planet?.light ?? -1;
	const sunward = Math.sign(SATURN.light[0]);
	assert.ok(lightAt(0.6 * sunward) > 0.6, 'bright toward the sun');
	assert.ok(lightAt(0.6 * sunward) > lightAt(0) && lightAt(0) > lightAt(-0.6 * sunward), 'darkening away from it');
	assert.equal(lightAt(-0.97 * sunward), 0, 'the night side is dark');
	// the light falls off gradually, not at a hard edge
	let steps = 0;
	for (let X = -0.99; X <= 0.99; X += 0.02) {
		const l = lightAt(X);
		if (l > 0.05 && l < 0.5) steps++;
	}
	assert.ok(steps >= 5, `${steps} samples in the terminator`);
});

test('the planet casts its shadow on the far rings, on the side away from the sun, and only there', () => {
	let shadowed = 0;
	let far = 0;
	let lit = 0;
	const [lx, ly, lz] = SATURN.light;
	for (let X = -2.4; X <= 2.4; X += 0.02)
		for (let Y = -1.5; Y <= 1.5; Y += 0.02) {
			const h = saturnAt(X, Y);
			if (h.front !== 'ring' || !h.ring) continue;
			if (h.ring.shadow) {
				shadowed++;
				if (h.ring.z < 0) far++;
				assert.ok(X * lx + Y * ly + h.ring.z * lz < 0, 'only behind the planet as the sun sees it');
				assert.ok(X * lx < 0, 'only on the side away from the sun');
			} else lit++;
		}
	assert.ok(shadowed > 20 && shadowed < lit * 0.15, `${shadowed} shadowed, ${lit} lit`);
	assert.ok(far >= 0.9 * shadowed, `${far} of ${shadowed} on the far half`);
});

test('the rings have their gaps: the Cassini division between the bright B and A rings, the faint C ring inside', () => {
	const mean = (a: number, b: number) => {
		let s = 0;
		for (let i = 0; i < 40; i++) s += ringDensity(a + ((b - a) * (i + 0.5)) / 40);
		return s / 40;
	};
	const B = mean(1.6, 1.9);
	const A = mean(2.06, 2.18);
	const Cring = mean(1.28, 1.48);
	const cassini = mean(1.97, 2.01);
	assert.ok(B > 0.5 && A > 0.35 && B > A, `B ${B.toFixed(2)}, A ${A.toFixed(2)}`);
	assert.ok(Cring > 0.05 && Cring < A * 0.6, `C ${Cring.toFixed(2)}`);
	assert.ok(cassini < 0.25 * A, `Cassini ${cassini.toFixed(2)}`);
	assert.equal(ringDensity(1.1), 0, 'nothing between the planet and the rings');
	assert.equal(ringDensity(2.4), 0, 'nothing past them');
});

test('a frame is the dither: see-through around Saturn, its disc opaque, every dot whole', () => {
	const f = paintSaturn(36, C, 0);
	assert.equal(f.d.length, f.w * f.h * 4);
	let clear = 0;
	let solid = 0;
	for (let p = 3; p < f.d.length; p += 4) {
		if (f.d[p] === 0) clear++;
		else if (f.d[p] === 255) solid++;
		else assert.fail('a dot is there or not');
	}
	assert.ok(clear > 0 && solid > 0);
	// the disc's centre is never see-through, lit or not: no star shows through the planet
	const mid = (Math.round(f.cy) * f.w + Math.round(f.cx)) * 4;
	assert.equal(f.d[mid + 3], 255);
});

test('Saturn is painted in the theme: its dots lean toward both the main and the chat colour', () => {
	const f = paintSaturn(40, C, 0);
	let accent = 0;
	let chat = 0;
	for (let p = 0; p < f.d.length; p += 4) {
		if (!f.d[p + 3]) continue;
		const [r, , b] = [f.d[p], f.d[p + 1], f.d[p + 2]];
		if (r - b > 25) accent++;
		if (b - r > 25) chat++;
	}
	assert.ok(accent > 40 && chat > 40, `${accent} main, ${chat} chat`);
});

/** The share of Saturn's dots (any dot either frame shows) that visibly differ between two frames: on or off, or
 * a shade more than a few steps apart (a colour drifting a step at a time reads as smooth). */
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

test('it turns smoothly: each painted frame changes only a few of its dots, steadily, never a burst', () => {
	// it blinked when it stepped a frame every 650 ms: half the face's dots slid at once
	for (const R of [30, 51]) {
		const steps: number[] = [];
		let prev = paintSaturn(R, C, 0).d;
		for (let f = 1; f <= 80; f++) {
			const next = paintSaturn(R, C, (f * 1000) / TURN.fps).d;
			steps.push(change(prev, next));
			prev = next;
		}
		const mean = steps.reduce((s, v) => s + v, 0) / steps.length;
		const max = Math.max(...steps);
		assert.ok(max < 0.02, `R ${R}: at most ${(max * 100).toFixed(2)}% of the dots change in a frame`);
		assert.ok(max < 4 * mean, `R ${R}: no burst, ${(max * 100).toFixed(2)}% against ${(mean * 100).toFixed(2)}% on average`);
		assert.ok(steps.filter((s) => s > 0).length >= 0.9 * steps.length, `R ${R}: it moves on nearly every frame`);
	}
	assert.ok(TURN.fps >= 15, 'often enough to read as motion');
});

test('over a few seconds it has clearly turned, and the time it is shown at is all that matters', () => {
	const a = paintSaturn(40, C, 0);
	assert.deepEqual(paintSaturn(40, C, 0).d, a.d);
	assert.ok(change(a.d, paintSaturn(40, C, 10_000).d) > 0.05, 'ten seconds on, plenty has moved');
});

test('the bands turn the way the rings do: across the face from left to right, a dot or two a second', () => {
	// The bands themselves look the same however far it has turned; what moves is their wavy edges and storms. Take the
	// hue of the lit dots (not their shade, which follows the light), less its average over a whole repeat of the
	// surface, and see how far along the rows across the face's middle that pattern has slid a few seconds on.
	const R = 51;
	const a = paintSaturn(R, C, 0);
	const frames = Array.from({ length: 36 }, (_, s) => paintSaturn(R, C, s * 1000).d);
	const hue = (d: Uint8ClampedArray, i: number) => (d[i * 4] - d[i * 4 + 2]) / (d[i * 4] + d[i * 4 + 2] + 1);
	const lit = (d: Uint8ClampedArray, i: number) => d[i * 4] !== C.ground[0] || d[i * 4 + 1] !== C.ground[1] || d[i * 4 + 2] !== C.ground[2];
	const still = new Float64Array(a.w * a.h);
	const seen = new Float64Array(a.w * a.h);
	for (const d of frames)
		for (let i = 0; i < still.length; i++)
			if (lit(d, i)) {
				still[i] += hue(d, i);
				seen[i]++;
			}
	for (let i = 0; i < still.length; i++) still[i] /= seen[i] || 1;
	const slid = (secs: number) => {
		const b = frames[secs];
		let best = 0;
		let bestFit = -Infinity;
		for (let s = -8; s <= 16; s++) {
			let fit = 0;
			for (let y = Math.round(a.cy - R * 0.5); y < Math.round(a.cy + R * 0.1); y++)
				for (let x = Math.round(a.cx - R * 0.35); x < Math.round(a.cx + R * 0.35); x++) {
					const i = y * a.w + x;
					if (lit(frames[0], i) && lit(b, i + s)) fit += (hue(frames[0], i) - still[i]) * (hue(b, i + s) - still[i + s]);
				}
			if (fit > bestFit) [best, bestFit] = [s, fit];
		}
		return best;
	};
	// the middle of the face is a little way north, where a turn carries it a little less far than at the equator
	for (const secs of [2, 8]) {
		const best = slid(secs);
		const most = TURN.dotsPerSecond * secs;
		assert.ok(best >= 0.5 * most && best <= 1.1 * most, `the bands moved ${best} dots in ${secs} s (at most about ${most})`);
	}
});

test('the rings turn too: their clumps move on while their gaps and the shadow on them stay put', () => {
	const R = 48;
	const a = paintSaturn(R, C, 0);
	const b = paintSaturn(R, C, 20_000);
	let ring = 0;
	let moved = 0;
	let shadowLit = 0;
	for (let y = 0; y < a.h; y++)
		for (let x = 0; x < a.w; x++) {
			const h = saturnAt((x + 0.5 - a.cx) / R, -(y + 0.5 - a.cy) / R);
			if (h.front !== 'ring' || h.planet || !h.ring) continue;
			const p = (y * a.w + x) * 4;
			if (h.ring.shadow) {
				if (b.d[p + 3]) shadowLit++;
				continue;
			}
			ring++;
			if (a.d[p + 3] !== b.d[p + 3]) moved++;
		}
	assert.ok(moved > 0.03 * ring, `${moved} of ${ring} ring dots changed in 20 s`);
	assert.ok(shadowLit < 20, `${shadowLit} dots lit in the planet's shadow`);
	for (const r of [1.99, 2.21]) assert.ok(ringDensity(r) < 0.05, `a gap at ${r}`);
});
