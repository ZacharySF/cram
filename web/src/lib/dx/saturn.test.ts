// node --test: Saturn in the night sky (saturn.ts): where it sits, which of planet and rings is nearer, the shadows,
// the rings' gaps, the look's colours, the slow turn and the rings' spin
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SATURN, TURN, paintSaturn, ringDensity, saturnAt, saturnExtent, saturnModel, saturnRadius, skySweep } from './saturn.ts';
import { PALETTES, SWATCHES, hueAccent } from './palettes.ts';
import { hexHue } from './colour.ts';
import { firstDifference } from './frames.ts';
import type { LookColours } from './sky.ts';

const C: LookColours = {
	ground: [10, 12, 20],
	ink: [240, 240, 245],
	sweep: [
		[230, 120, 90],
		[235, 180, 100],
		[90, 170, 230]
	]
};

/** A point given in the rings' own tilt (u along their long axis, v across it, planet radii) as on screen. */
const screen = (u: number, v: number): [number, number] => {
	const c = Math.cos(SATURN.roll);
	const s = Math.sin(SATURN.roll);
	return [u * c - v * s, u * s + v * c];
};

// where it sits is blackhole.test.ts's, which places Saturn and the black hole together
test('Saturn is a feature of the sky but never the whole view, at any size', () => {
	const wide = 2 * saturnExtent(saturnRadius(1400, 900)).w;
	assert.ok(wide >= 180 && wide <= 260, `${wide.toFixed(0)} px wide at 1400×900`);
	for (const [W, H] of [
		[1400, 900],
		[1280, 720],
		[1920, 1080],
		[2560, 1440],
		[900, 700],
		[390, 844]
	]) {
		const e = saturnExtent(saturnRadius(W, H));
		assert.ok(2 * e.w <= W * 0.45 && 2 * e.h <= H * 0.3, `never fills the view at ${W}×${H}`);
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

test("Saturn is painted in the look: another look's colours recolour it, all three of them showing", () => {
	// It took the accent and the chat colour, which stay put when you pick another look and have picked your own
	// accent: Saturn didn't change with the look. Count the planet's lit dots by the way they lean.
	const R = 40;
	const lean = (c: LookColours) => {
		const f = paintSaturn(R, c, 0);
		let warm = 0;
		let cool = 0;
		let green = 0;
		let lit = 0;
		for (let y = 0; y < f.h; y++)
			for (let x = 0; x < f.w; x++) {
				const p = (y * f.w + x) * 4;
				if (saturnAt((x + 0.5 - f.cx) / R, -(y + 0.5 - f.cy) / R).front !== 'planet' || !f.d[p + 3]) continue;
				const [r, g, b] = [f.d[p], f.d[p + 1], f.d[p + 2]];
				if (r === c.ground[0] && g === c.ground[1] && b === c.ground[2]) continue;
				lit++;
				if (r - b > 25) warm++;
				if (b - r > 25) cool++;
				if (g > r && g > b) green++;
			}
		return { warm, cool, green, lit };
	};
	const dusk = lean(C);
	const moss = lean({
		...C,
		sweep: [
			[70, 145, 85],
			[135, 195, 105],
			[185, 215, 160]
		]
	});
	assert.ok(dusk.warm > 40 && dusk.cool > 40, `Dusk-like: ${dusk.warm} warm and ${dusk.cool} cool dots`);
	assert.ok(dusk.green < 0.05 * dusk.lit, `Dusk-like: ${dusk.green} of ${dusk.lit} lit dots green`);
	assert.ok(moss.green > 0.7 * moss.lit, `Moss-like: only ${moss.green} of ${moss.lit} lit dots green`);
});

/** An `oklch(l c h)` colour's three numbers. */
const lch = (s: string) => {
	const m = /^oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)$/.exec(s);
	assert.ok(m, `not an oklch colour: ${s}`);
	return [+m[1], +m[2], +m[3]];
};
/** How far apart two hues are round the wheel, 0 to 180. */
const apart = (a: number, b: number) => Math.abs((((a - b) % 360) + 540) % 360 - 180);

test("with the look's own accent Saturn and the black hole keep the look's own sweep, exactly", () => {
	for (const p of Object.values(PALETTES)) assert.deepEqual(skySweep(p, p.accent), [p.a1, p.a2, p.a3], p.name);
});

test('a picked accent paints them in its own colours, stepped like the look', () => {
	// Zachary, on Dusk with Purple picked: "this needs to update the saturn and black hole"
	const purple = SWATCHES.find((s) => s.id === 'purple')!.hue;
	for (const p of Object.values(PALETTES))
		for (const hue of [purple, SWATCHES.find((s) => s.id === 'blue')!.hue, hexHue('#2fb84a')!, 100.4]) {
			const sweep = skySweep(p, hueAccent(hue));
			const own = [p.a1, p.a2, p.a3].map(lch);
			sweep.map(lch).forEach(([l, c, h], i) => {
				// the look's lightness and chroma steps, so the bands and the disk's heat read the same way
				assert.equal(l, own[i][0], `${p.name} at ${hue}: stop ${i + 1}'s lightness`);
				assert.equal(c, own[i][1], `${p.name} at ${hue}: stop ${i + 1}'s chroma`);
				// all three of the accent's family
				assert.ok(apart(h, hue) <= 40, `${p.name} at ${hue}: stop ${i + 1} at hue ${h}, ${apart(h, hue)}° off`);
			});
			// not one flat colour: the hues still step as the look's do
			assert.ok(new Set(sweep.map((s) => lch(s)[2])).size >= 2, `${p.name} at ${hue}: ${sweep}`);
		}
	// on Dusk, Purple turns every stop purple, its warm coral and its sky blue gone
	for (const [, , h] of skySweep(PALETTES.dusk, hueAccent(purple)).map(lch)) assert.ok(h >= 270 && h <= 350, `Dusk with Purple: a stop at hue ${h}`);
	// a custom colour: another hue, other colours
	assert.notDeepEqual(skySweep(PALETTES.dusk, hueAccent(100)), skySweep(PALETTES.dusk, hueAccent(140)));
});

/** Which of `n` equal slices round the rings an angle (a `saturnAt` ring's `theta`) falls in. */
const slice = (theta: number, n: number) => Math.floor(((((theta / (2 * Math.PI)) % 1) + 1) % 1) * n) % n;

/** The ring dots in plain view in a frame for a planet `R` dots across: in front, clear of the planet's disc and the
 * shadow on them, `from` to `to` planet radii out and not in a gap, with the angle each sits at round the rings. */
function openRing(m: { w: number; h: number; cx: number; cy: number }, R: number, from: number, to: number) {
	const dots: { i: number; theta: number }[] = [];
	for (let y = 0; y < m.h; y++)
		for (let x = 0; x < m.w; x++) {
			const hit = saturnAt((x + 0.5 - m.cx) / R, -(y + 0.5 - m.cy) / R);
			if (hit.front !== 'ring' || hit.planet || !hit.ring || hit.ring.shadow) continue;
			if (hit.ring.r > from && hit.ring.r < to && ringDensity(hit.ring.r) > 0.2) dots.push({ i: y * m.w + x, theta: hit.ring.theta });
		}
	return dots;
}

test('the disk spins: its edge goes round several dots a second, the near side left to right', () => {
	// It turned, but its clumps were faint and its edge crept a dot or two a second: it read as standing still. Take
	// what each ring dot shows less its average over a whole turn, gather that into slices round the rings, and see how
	// far round the pattern has gone a few seconds on.
	const R = 48;
	const m = saturnModel(R, C);
	const dots = openRing(m, R, 1.6, 2.2);
	const out = new Uint8ClampedArray(m.w * m.h * 4);
	const shade = (ms: number) => {
		m.paint(ms, out);
		return dots.map(({ i }) => (out[i * 4 + 3] ? out[i * 4] + out[i * 4 + 1] + out[i * 4 + 2] : 0));
	};
	let edge = 2.5;
	while (ringDensity(edge) === 0) edge -= 0.0005;
	const turnMs = ((2 * Math.PI * edge * R) / TURN.ringDotsPerSecond) * 1000;
	const mean = new Float64Array(dots.length);
	for (let f = 0; f < 60; f++) shade((f * turnMs) / 60).forEach((v, j) => (mean[j] += v / 60));
	const SLICES = 180;
	const profile = (ms: number) => {
		const sum = new Float64Array(SLICES);
		const count = new Float64Array(SLICES);
		shade(ms).forEach((v, j) => {
			const s = slice(dots[j].theta, SLICES);
			sum[s] += v - mean[j];
			count[s]++;
		});
		return Array.from(sum, (v, s) => (count[s] ? v / count[s] : NaN));
	};
	const start = profile(0);
	for (const secs of [2, 4]) {
		const later = profile(secs * 1000);
		let best = 0;
		let bestFit = -Infinity;
		for (let s = -45; s <= 45; s++) {
			let fit = 0;
			for (let b = 0; b < SLICES; b++) {
				const v = later[(b - s + SLICES) % SLICES];
				if (Number.isFinite(start[b]) && Number.isFinite(v)) fit += start[b] * v;
			}
			if (fit > bestFit) [best, bestFit] = [s, fit];
		}
		// the angle counts up from the right round the near side, so its going left to right carries the pattern to
		// smaller angles: it is found that many slices on
		const speed = (((best / SLICES) * 2 * Math.PI) / secs) * edge * R;
		assert.ok(best > 0, `in ${secs} s it went ${-best} slices the wrong way`);
		assert.ok(speed >= 5, `in ${secs} s the edge moved ${speed.toFixed(1)} dots a second: too slow to see`);
		const want = TURN.ringDotsPerSecond;
		assert.ok(Math.abs(speed - want) <= 0.25 * want, `in ${secs} s the edge moved ${speed.toFixed(1)} dots a second, not ${want}`);
	}
});

test('you can see it spin: spokes and clumps leave some stretches of the B ring clearly darker than others', () => {
	const R = 48;
	const m = saturnModel(R, C);
	const dots = openRing(m, R, 1.62, 1.9);
	const out = new Uint8ClampedArray(m.w * m.h * 4);
	for (const secs of [0, 15, 30]) {
		m.paint(secs * 1000, out);
		const on = new Float64Array(36);
		const all = new Float64Array(36);
		for (const { i, theta } of dots) {
			const s = slice(theta, 36);
			all[s]++;
			if (out[i * 4 + 3]) on[s]++;
		}
		const shares = Array.from(all, (n, s) => (n >= 30 ? on[s] / n : NaN)).filter(Number.isFinite);
		const lo = Math.min(...shares);
		const hi = Math.max(...shares);
		assert.ok(shares.length >= 12, `only ${shares.length} tens of degrees of the B ring in view`);
		assert.ok(lo <= 0.55 * hi, `at ${secs} s the darkest ten degrees show ${(lo * 100).toFixed(0)}% of their dots, the brightest ${(hi * 100).toFixed(0)}%`);
	}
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
	assert.equal(firstDifference(paintSaturn(40, C, 0).d, a.d), -1, 'the same time paints the same frame');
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
