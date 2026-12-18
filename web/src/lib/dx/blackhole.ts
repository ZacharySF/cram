/**
 * A small black hole in the night sky (Sky.svelte), drawn like Saturn (saturn.ts) and kept pure so it can be tested:
 * where it sits, what a sight line through each dot meets as the hole bends it, and how its disk looks at any moment
 * of its turn, all in the sky's dither and the look's colours. blackhole.worker.ts paints it off the main thread.
 *
 * The model, in the hole's own units (its mass, M = 1): a Schwarzschild hole whose sight lines are traced as light
 * bends round it. A ray that passes within `B_C` (3√3) of the centre falls in, so the hole shows as a disc that dark,
 * its shadow, `B_C` across in the sky; rays that just miss it wind round before they leave, a thin bright photon ring
 * hugging the shadow. A thin accretion disk from `DISK.inner` (the innermost stable orbit, 6) to `DISK.outer` lies
 * nearly edge-on, open toward us by `DISK.tilt`, turned up to the right by `DISK.roll`. Its near half crosses in front
 * of the shadow as a thin band; its far half, behind the hole, is bent up over the shadow into a broad halo and, by
 * rays that pass under the hole, into a thinner arc beneath it, as in the film Interstellar.
 *
 * Each ray is traced once per model: the orbit equation of light, u'' + u = 3u² (u the inverse radius), along the
 * plane the ray turns in, from the viewer in, noting where it first and second crosses the disk's plane and whether it
 * falls in. Where the disk is crossed, the gas there is on a circular orbit, its side coming toward us (the left,
 * `DISK.toward`) brighter and hotter (Doppler beaming) and all of it dimmed by climbing out of the hole's pull. The hot
 * inner edge leans to the ink, the disk's body to the look's sweep, its cooler outer parts and the side going away to
 * the end of the sweep.
 *
 * The disk turns (`SWIRL`), its inner orbits faster, as Kepler has it. As on Saturn's rings, each orbit is cut into
 * cells about a dot long carrying its clumps and streaks, repeating `SPIN` times round, and a dot shows the blend of
 * the two cells it lies between; the dither holds still on screen, so as the clumps drift by a few dots change at a
 * time, steadily, and nothing blinks.
 */
import { saturnPlace } from './saturn.ts';
import { SKY_SEED, type LookColours, type Rgb } from './sky.ts';

/** The radius of the shadow, in M: rays closer to the centre than this fall in. */
const B_C = 3 * Math.sqrt(3);

const DISK = {
	/** how far it opens toward us, in radians */
	tilt: 0.2,
	/** how far its long axis turns up to the right, in radians */
	roll: 0.07,
	/** its inner and outer edges, in M */
	inner: 6,
	outer: 15,
	/** the side of it coming toward us */
	toward: 'left' as const
};

/** How fast the disk turns: its inner edge moves `dotsPerSecond`, the rest slower as the orbits widen. */
export const SWIRL = { dotsPerSecond: 7 } as const;

/** Each orbit's clumps repeat every 1/SPIN of the way round. */
const SPIN = 7;

/** How far it reaches from its centre across (`w`) and up (`h`), in shadow radii, traced once and rounded up a little
 * (blackhole.test.ts checks every painted dot lies inside). */
const REACH = { w: 3.16, h: 2.06 };

const sT = Math.sin(DISK.tilt);
const cT = Math.cos(DISK.tilt);
const sR = Math.sin(DISK.roll);
const cR = Math.cos(DISK.roll);

/** A dither threshold or noise value at (`x`, `y`), 0 ≤ t < 1, hashed per point and well mixed both ways (Saturn's). */
function grain(x: number, y: number, seed: number) {
	let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y + 0x3c6ef372, 0x165667b1) ^ seed;
	h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
	h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
	return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth value noise around 0.5 at (`x`, `y`) in lattice units, repeating every `period` along x. */
function noise(x: number, y: number, period: number, seed: number) {
	const xi = Math.floor(x);
	const yi = Math.floor(y);
	const u = x - xi;
	const v = y - yi;
	const su = u * u * (3 - 2 * u);
	const sv = v * v * (3 - 2 * v);
	const x0 = ((xi % period) + period) % period;
	const x1 = (x0 + 1) % period;
	const a = grain(x0, yi, seed);
	const b = grain(x1, yi, seed);
	const c = grain(x0, yi + 1, seed);
	const e = grain(x1, yi + 1, seed);
	return a + (b - a) * su + (c - a) * sv + (a - b - c + e) * su * sv;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a: number, b: number, v: number) => {
	const t = clamp01((v - a) / (b - a));
	return t * t * (3 - 2 * t);
};
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Where a sight line crosses the disk: the radius, the angle round it, and the light's shift `g` (above 1 bluer and
 * brighter, below 1 redder and dimmer) from the gas's motion and the hole's pull. */
type DiskHit = { r: number; theta: number; g: number };

/** What one sight line meets: whether it falls into the hole, the first place it crosses the disk (null if it misses
 * it), and whether it skims the photon sphere on its way out, winding round the hole. */
type HoleHit = { falls: boolean; disk: DiskHit | null; ring: boolean };

/** The orbit equation of light, u'' = 3u² − u, one fourth-order Runge-Kutta step of `h` from (u, u'). */
function step(u: number, w: number, h: number): [number, number] {
	const k1u = w;
	const k1w = 3 * u * u - u;
	let uu = u + (h / 2) * k1u;
	const k2u = w + (h / 2) * k1w;
	const k2w = 3 * uu * uu - uu;
	uu = u + (h / 2) * k2u;
	const k3u = w + (h / 2) * k2w;
	const k3w = 3 * uu * uu - uu;
	uu = u + h * k3u;
	const k4u = w + h * k3w;
	const k4w = 3 * uu * uu - uu;
	return [u + (h / 6) * (k1u + 2 * k2u + 2 * k3u + k4u), w + (h / 6) * (k1w + 2 * k2w + 2 * k3w + k4w)];
}

/** The step the rays are traced in, in radians round the hole. */
const H = 0.02;

/** What the sight line through (`X`, `Y`) meets, in M from the hole's centre on screen (y up). */
function blackHoleAt(X: number, Y: number): HoleHit {
	// in the disk's own tilt: a along its long axis, v across it on screen
	const a = X * cR + Y * sR;
	const v = -X * sR + Y * cR;
	const b = Math.hypot(a, v);
	if (b === 0) return { falls: true, disk: null, ring: false };
	const ea = a / b;
	const ev = v / b;
	// the ray turns in the plane of the line of sight o and the screen direction e; at an angle psi round from o
	// it is at r (cos psi o + sin psi e), and crosses the disk where that is square to the disk's axis
	// n = (0, cos tilt, sin tilt), every half turn from psi0
	let psi0 = Math.atan2(-sT, ev * cT);
	if (psi0 <= 0) psi0 += Math.PI;
	let u = 0;
	let w = 1 / b;
	let psi = 0;
	let cross = psi0;
	let disk: DiskHit | null = null;
	let crossings = 0;
	while (psi < 4 * Math.PI) {
		while (!disk && crossings < 2 && cross <= psi + H) {
			const [cu, cw] = step(u, w, cross - psi);
			crossings++;
			if (cu > 0) {
				const r = 1 / cu;
				if (r >= DISK.inner && r <= DISK.outer) disk = hitAt(r, cw, cross, ea, ev);
			}
			cross += Math.PI;
		}
		[u, w] = step(u, w, H);
		psi += H;
		if (u > 0.5) return { falls: true, disk, ring: false };
		if (u < 0) return { falls: false, disk, ring: false };
	}
	return { falls: false, disk, ring: true };
}

/** The disk where a ray crosses it at `r`, its u' `w`, `psi` round the hole in the plane of (`ea`, `ev`) on screen. */
function hitAt(r: number, w: number, psi: number, ea: number, ev: number): DiskHit {
	const s = Math.sin(psi);
	const c = Math.cos(psi);
	// where: in screen axes (a, v, z toward the viewer), then on the disk, along its long axis and toward the viewer
	const pa = r * s * ea;
	const pv = r * s * ev;
	const pz = r * c;
	const theta = Math.atan2(-pv * sT + pz * cT, pa);
	// the way the light leaves toward us, against the way the ray was traced: r' = -w r²
	const dr = -w * r * r;
	let ka = -(dr * s * ea + r * c * ea);
	let kv = -(dr * s * ev + r * c * ev);
	let kz = -(dr * c - r * s);
	const kl = Math.hypot(ka, kv, kz);
	ka /= kl;
	kv /= kl;
	kz /= kl;
	// the gas goes round so that its left side comes toward us: along sin(theta) d1 − cos(theta) d2
	const st = Math.sin(theta);
	const ct = Math.cos(theta);
	const along = st * ka - ct * (-kv * sT + kz * cT);
	// its speed as a still observer there sees it, and the shift of its light on its way to us
	const speed = Math.sqrt(1 / (r - 2));
	const g = (Math.sqrt(1 - 2 / r) * Math.sqrt(1 - speed * speed)) / (1 - speed * along);
	return { r, theta, g };
}

/** How far the black hole reaches from its centre, across (`w`) and up (`h`), for a shadow `r` across. */
export function blackHoleExtent(r: number): { w: number; h: number } {
	return { w: REACH.w * r, h: REACH.h * r };
}

/** Where the black hole sits in a `W` × `H` window, in CSS px: its centre (`x`, `y`) up in the far left of the sky,
 * across from Saturn, in the margin the pages' columns leave in a wide window, and its shadow's radius `r`, about a
 * fifth of Saturn's planet's; none in a window too small for it to stay out of the page's way. */
export function blackHolePlace(W: number, H: number): { x: number; y: number; r: number } | null {
	if (Math.min(W, H) < 600) return null;
	const r = 0.22 * saturnPlace(W, H).r;
	const e = blackHoleExtent(r);
	return { x: Math.max(e.w + 0.02 * W, 0.07 * W), y: Math.max(e.h + 0.04 * H, 0.2 * H), r };
}

/** The black hole's frame as blackhole.worker.ts paints it: `w` × `h` dots, its centre at (`cx`, `cy`). */
export type BlackHoleFrame = { w: number; h: number; cx: number; cy: number };

/** The black hole worked out for a size and colours: its frame, and `paint`, which puts it as it is `ms` into its
 * turn into `out` (`w` × `h` dots, see-through where it isn't, left as it was there). */
export type BlackHoleModel = BlackHoleFrame & { paint: (ms: number, out: Uint8ClampedArray) => void };

/**
 * Everything about a black hole whose shadow is `Rs` dots across that holds still while its disk turns, worked out
 * once: the frame, what each dot sees, and the disk's cells with their clumps and dither thresholds. `paint` puts it
 * as it is `ms` into its turn into `out`, `w` × `h` dots.
 */
export function blackHoleModel(Rs: number, c: LookColours, seed = SKY_SEED): BlackHoleModel {
	const e = blackHoleExtent(Rs);
	const w = 2 * Math.ceil(e.w) + 4;
	const h = 2 * Math.ceil(e.h) + 4;
	const cx = w / 2;
	const cy = h / 2;
	// dots per M
	const s = Rs / B_C;

	// the disk's orbits a dot apart, each cut into cells about a dot long, repeating `SPIN` times round
	const nRing = Math.max(1, Math.ceil((DISK.outer - DISK.inner) * s));
	const ring: { at: number; around: number; period: number; r: number; turn: number }[] = [];
	let cells = 0;
	const TAU = 2 * Math.PI;
	// how far round the inner edge turns each ms, in radians, and each orbit as Kepler has it, slower further out
	const innerTurn = SWIRL.dotsPerSecond / (DISK.inner * s) / 1000;
	for (let i = 0; i < nRing; i++) {
		const r = DISK.inner + (i + 0.5) / s;
		const period = Math.max(1, Math.round((TAU * r * s) / SPIN));
		ring.push({ at: cells, around: period * SPIN, period, r, turn: innerTurn * (DISK.inner / r) ** 1.5 });
		cells += period;
	}
	const tex = new Float32Array(cells);
	for (const row of ring)
		for (let a = 0; a < row.period; a++) {
			const x = (a + 0.5) / row.period;
			// clumps of gas drawn out into streaks along the orbit
			const clump = 0.6 * noise(x * 4, row.r * s * 0.45, 4, seed + 21) + 0.4 * noise(x * 11, row.r * s * 0.9, 11, seed + 22);
			tex[row.at + a] = 0.7 + 0.9 * (clump - 0.5);
		}
	const TEX_MAX = 1.15;
	// the photon ring carries the inner edge's clumps only faintly, so it reads as a ring all the way round
	const RING_TEX = 0.6;

	// the sweep from hot to cool: the ink, a1, a2, a3
	const [a1, a2, a3] = c.sweep;
	const heatColour = (q: number): Rgb =>
		q > 1.05 ? mix(a1, c.ink, smooth(1.05, 1.35, q)) : q > 0.72 ? mix(a2, a1, smooth(0.72, 1.05, q)) : mix(a3, a2, smooth(0.42, 0.72, q));

	// what each dot sees, once
	const n = w * h;
	const kind = new Uint8Array(n); // 1 falls in (opaque), 2 disk, 4 photon ring
	const row = new Int32Array(n);
	const at = new Float64Array(n);
	const glow = new Float32Array(n);
	const colour = new Float32Array(n * 3);
	const along = (t: number, around: number) => {
		const f = t / TAU;
		return (f - Math.floor(f)) * around;
	};
	for (let y = 0; y < h; y++)
		for (let x = 0; x < w; x++) {
			const i = y * w + x;
			const X = (x + 0.5 - cx) / s;
			const Y = -(y + 0.5 - cy) / s;
			const hit = blackHoleAt(X, Y);
			if (hit.falls) kind[i] |= 1;
			let col: Rgb | null = null;
			if (hit.disk) {
				const { r, theta, g } = hit.disk;
				const ri = Math.min(nRing - 1, Math.floor((r - DISK.inner) * s));
				// the gas shines most just outside the inner edge, less further out, fading at the outer edge
				const shine = smooth(DISK.inner, DISK.inner + 0.6, r) * (DISK.inner / r) ** 1.4 * smooth(DISK.outer, DISK.outer - 3, r);
				kind[i] |= 2;
				row[i] = ri;
				at[i] = along(theta, ring[ri].around);
				// beamed as g^2.5, the whole softened by a square root so the side going away still shows, if thinly
				glow[i] = Math.min(1.2, 1.45 * Math.sqrt(shine * g ** 2.5));
				col = heatColour(g * (DISK.inner / r) ** 0.5);
			} else {
				// the photon ring: just outside the shadow, a dot or so wide, the light of the inner disk wound round
				const d = Math.hypot(X, Y) * s;
				if (hit.ring || (d >= Rs - 0.15 && d < Rs + 1.2 && !hit.falls)) {
					const phi = Math.atan2(Y, X);
					kind[i] |= 4;
					row[i] = 0;
					at[i] = along(phi, ring[0].around);
					// brighter on the side coming toward us
					const g = 1 - 0.22 * Math.cos(phi);
					glow[i] = 1.2 * g;
					col = heatColour(1.05 * g);
				}
			}
			if (col) {
				colour[i * 3] = col[0];
				colour[i * 3 + 1] = col[1];
				colour[i * 3 + 2] = col[2];
			}
		}

	// The dither holds still on screen, one threshold per dot, and the disk turns beneath it, blended between its
	// cells: a dot changes only where the value under it crosses its threshold. A dot shows where value^0.8 beats its
	// threshold, a touch denser than the value: worked out once the other way round.
	const thr = new Float32Array(n);
	for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) thr[y * w + x] = grain(x, y, seed + 23) ** (1 / 0.8);
	// the dots that can change as it turns, and the rest (the shadow, the dim gas, the empty sky round it)
	const live: number[] = [];
	const fixed: number[] = [];
	for (let i = 0; i < n; i++) {
		if (!kind[i]) continue;
		(kind[i] & 6 && glow[i] * (kind[i] & 4 ? RING_TEX + (1 - RING_TEX) * TEX_MAX : TEX_MAX) > thr[i] ? live : fixed).push(i);
	}
	const shift = new Float64Array(nRing);

	const paint = (ms: number, out: Uint8ClampedArray) => {
		for (const i of fixed) {
			const o = i * 4;
			out[o] = c.ground[0];
			out[o + 1] = c.ground[1];
			out[o + 2] = c.ground[2];
			// the shadow hides the stars behind it; the dim gas lets them through
			out[o + 3] = kind[i] & 1 ? 255 : 0;
		}
		for (let r = 0; r < nRing; r++) shift[r] = (ms * ring[r].turn * ring[r].around) / TAU;
		for (const i of live) {
			const o = i * 4;
			const rr = ring[row[i]];
			const p = at[i] + shift[row[i]];
			const a = Math.floor(p);
			const t = p - a;
			const clumps = tex[rr.at + (a % rr.period)] * (1 - t) + tex[rr.at + ((a + 1) % rr.period)] * t;
			const val = glow[i] * (kind[i] & 4 ? RING_TEX + (1 - RING_TEX) * clumps : clumps);
			if (val > thr[i]) {
				const k = 0.4 + 0.6 * Math.min(1, val);
				out[o] = c.ground[0] + (colour[i * 3] - c.ground[0]) * k;
				out[o + 1] = c.ground[1] + (colour[i * 3 + 1] - c.ground[1]) * k;
				out[o + 2] = c.ground[2] + (colour[i * 3 + 2] - c.ground[2]) * k;
				out[o + 3] = 255;
			} else {
				out[o] = c.ground[0];
				out[o + 1] = c.ground[1];
				out[o + 2] = c.ground[2];
				out[o + 3] = kind[i] & 1 ? 255 : 0;
			}
		}
	};
	return { w, h, cx, cy, paint };
}

/** The black hole `ms` into its turn for a shadow `Rs` dots across, on its own: see-through but for the hole. */
export function paintBlackHole(Rs: number, c: LookColours, ms: number, seed = SKY_SEED): BlackHoleFrame & { d: Uint8ClampedArray<ArrayBuffer> } {
	const m = blackHoleModel(Rs, c, seed);
	const d = new Uint8ClampedArray(m.w * m.h * 4);
	m.paint(ms, d);
	return { w: m.w, h: m.h, cx: m.cx, cy: m.cy, d };
}

/** What blackhole.worker.ts paints: a shadow `Rs` dots across in the colours `c`, held `still` or turning, at
 * `TURN.fps` like Saturn. `place` (its centre in CSS px, and the dots it was painted for) comes back with the frame. */
export type BlackHoleJob = { Rs: number; c: LookColours; still: boolean; place: { x: number; y: number; k: number; ratio: number } };
