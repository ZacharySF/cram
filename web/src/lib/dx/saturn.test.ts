// node --test: Saturn in the night sky (saturn.ts): where it sits, which of planet and rings is nearer, the shadows,
// the rings' gaps and the slow turn
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SATURN, paintSaturn, ringDensity, saturnAt, saturnExtent, saturnLoop, saturnPlace, saturnSheet } from './saturn.ts';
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

test('it turns in a seamless loop of tens of seconds, in calm steps', () => {
	const R = 40;
	const { frames, ms } = saturnLoop(R);
	assert.ok(frames >= 24 && frames <= 96, `${frames} frames`);
	assert.ok(ms * frames >= 20_000 && ms * frames <= 75_000, `a loop of ${((ms * frames) / 1000).toFixed(0)} s`);
	assert.ok(ms >= 250, 'calm steps, not a flicker');
	const a = paintSaturn(R, C, 0);
	assert.deepEqual(paintSaturn(R, C, frames).d, a.d, 'frame N is frame 0');
	for (const f of [1, frames >> 1, frames - 1]) assert.notDeepEqual(paintSaturn(R, C, f).d, a.d, `frame ${f} moved on`);
});

/** Whether the dot at (`x`, `y`) of a frame is lit (its shade follows the light, which holds still). */
const lit = (f: { w: number; d: Uint8ClampedArray }, x: number, y: number) => {
	const p = (y * f.w + x) * 4;
	return f.d[p + 3] > 0 && (f.d[p] !== C.ground[0] || f.d[p + 1] !== C.ground[1] || f.d[p + 2] !== C.ground[2]);
};

test('the face turns without jitter: a step is the last frame slid sideways one dot, not reshuffled', () => {
	// across the middle of the face the dots move as a whole, a dot a step, the way the planet turns; a dither keyed to
	// latitude rows tilted across the rows of dots matched little better slid than left where it was
	for (const R of [30, 48, 60]) {
		const a = paintSaturn(R, C, 0);
		const b = paintSaturn(R, C, 1);
		const match = (sx: number, sy: number) => {
			let n = 0;
			let m = 0;
			for (let y = Math.round(a.cy - R * 0.3); y < Math.round(a.cy + R * 0.1); y++)
				for (let x = Math.round(a.cx - R * 0.25); x < Math.round(a.cx + R * 0.25); x++) {
					n++;
					if (lit(a, x, y) === lit(b, x + sx, y + sy)) m++;
				}
			return m / n;
		};
		const slid = match(1, 0);
		assert.ok(slid >= 0.88, `R ${R}: ${(slid * 100).toFixed(0)}% match slid one dot`);
		for (const [sx, sy] of [
			[0, 0],
			[-1, 0],
			[0, 1],
			[0, -1]
		])
			assert.ok(match(sx, sy) < slid - 0.1, `R ${R}: slid beats (${sx}, ${sy})`);
	}
});

test('the rings turn without sparkle: their clumps drift through a dither that holds still, few dots changing a step', () => {
	const R = 48;
	const a = paintSaturn(R, C, 0);
	const b = paintSaturn(R, C, 1);
	const far = paintSaturn(R, C, saturnLoop(R).frames >> 1);
	let n = 0;
	let step = 0;
	let half = 0;
	for (let y = 0; y < a.h; y++)
		for (let x = 0; x < a.w; x++) {
			const h = saturnAt((x + 0.5 - a.cx) / R, -(y + 0.5 - a.cy) / R);
			if (h.front !== 'ring' || h.planet) continue;
			n++;
			if (lit(a, x, y) !== lit(b, x, y)) step++;
			if (lit(a, x, y) !== lit(far, x, y)) half++;
		}
	assert.ok(step > 0 && step / n < 0.05, `${((step / n) * 100).toFixed(1)}% of ring dots change a step`);
	assert.ok(half > 2 * step, 'but over half a loop the clumps have moved on');
});

test('held still it paints a single frame; turning, a sheet of every frame, laid out in a grid', () => {
	const one = saturnSheet(30, C, true);
	assert.equal(one.frames, 1);
	assert.equal(one.w, one.fw);
	const all = saturnSheet(30, C, false);
	assert.equal(all.frames, saturnLoop(30).frames);
	assert.ok(all.cols * all.rows >= all.frames && all.cols * (all.rows - 1) < all.frames);
	assert.equal(all.w, all.cols * all.fw);
	assert.equal(all.h, all.rows * all.fh);
	// the grid stays a sane texture, never one long strip
	assert.ok(all.w <= 4096 && all.h <= 4096);
	// frame 5 of the sheet is the frame painted on its own
	const f = paintSaturn(30, C, 5);
	const col = 5 % all.cols;
	const r = Math.floor(5 / all.cols);
	for (let y = 0; y < all.fh; y += 3)
		for (let x = 0; x < all.fw; x += 3) {
			const p = ((r * all.fh + y) * all.w + col * all.fw + x) * 4;
			const q = (y * f.w + x) * 4;
			assert.deepEqual([...all.d.subarray(p, p + 4)], [...f.d.subarray(q, q + 4)]);
		}
});
