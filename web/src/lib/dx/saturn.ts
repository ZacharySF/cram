/**
 * Saturn in the night sky (Sky.svelte), kept pure so it can be tested: where it sits, what a sight line through each
 * dot meets (the planet, its rings, which is nearer, what lies in shadow), and the frames of its slow turn, all in the
 * sky's dither. saturn.worker.ts paints the frames off the main thread.
 *
 * The model, in planet radii: an oblate planet (`SATURN.oblate`) whose rings lie in its equator, tilted toward us by
 * `SATURN.tilt` so we see their lit north face, and turned up to the right by `SATURN.roll`. Seen from the viewer the
 * near half of the rings crosses in front of the planet and the far half goes behind it. The sun shines from
 * `SATURN.light` (the left, a little above and in front), so the planet has a terminator on its right, throws its
 * shadow onto the far rings behind it, and the rings throw theirs onto its southern face.
 *
 * It turns without anything being redrawn: the frames of one loop are painted once, as a sheet, and the compositor
 * steps through them. Each latitude row of the surface and each ringlet is cut into cells about one dot long, a whole
 * number of them repeating every `1/SPIN` of a turn (`1/ringSpin` for the rings), which carry its colours and
 * clumps: the loop turns the planet that far, its middle one dot a step, and comes back to where it began. The
 * planet's dither thresholds turn with it too, so its dots slide across the face a dot at a time instead of
 * reshuffling every step; the rings' hold still on screen, and their clumps drift through them, a few dots a step.
 */
import { SKY_SEED, type Rgb, type SkyColours } from './sky.ts';

export const SATURN = {
	/** how far the rings open toward us, in radians */
	tilt: 0.42,
	/** how far their long axis turns up to the right, in radians */
	roll: 0.3,
	/** the polar radius, in equatorial radii */
	oblate: 0.9,
	/** toward the sun, on screen: x right, y up, z toward the viewer */
	light: [-0.78, 0.32, 0.54] as const
};

/** The planet's surface repeats every 1/SPIN of a turn; one loop turns it that far. */
const SPIN = 6;
/** How long each frame of the turn shows, in ms. */
const STEP_MS = 650;
/** The rings' inner and outer edges, in planet radii. */
const RING_IN = 1.24;
const RING_OUT = 2.27;

const sB = Math.sin(SATURN.tilt);
const cB = Math.cos(SATURN.tilt);
const sR = Math.sin(SATURN.roll);
const cR = Math.cos(SATURN.roll);
const c2 = SATURN.oblate * SATURN.oblate;

/** A screen direction (x right, y up, z toward the viewer) in the planet's own axes: along the rings' long axis, the
 * other way in the ring plane (toward the viewer), and up its pole. */
function toBody(x: number, y: number, z: number): [number, number, number] {
	const u = x * cR + y * sR;
	const v = -x * sR + y * cR;
	return [u, -v * sB + z * cB, v * cB + z * sB];
}
const SUN = (() => {
	const [x, y, z] = toBody(...SATURN.light);
	const n = Math.hypot(x, y, z);
	return [x / n, y / n, z / n] as const;
})();
const EYE = toBody(0, 0, 1);

/**
 * A dither threshold or noise value at (`x`, `y`), 0 ≤ t < 1, hashed per point (white noise) and well mixed both
 * ways: the sky's `dust` is mixed less along its second coordinate, which shows as streaks in a dense dither.
 */
function grain(x: number, y: number, seed: number) {
	let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y + 0x3c6ef372, 0x165667b1) ^ seed;
	h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
	h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
	return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a: number, b: number, v: number) => {
	const t = clamp01((v - a) / (b - a));
	return t * t * (3 - 2 * t);
};
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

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

/** The fine ringlets across the rings: smooth noise in radius, about 0.5. */
function ringlets(r: number) {
	return 0.6 * noise(r * 18, 0.5, 1 << 20, 0x51a7) + 0.4 * noise(r * 47, 0.5, 1 << 20, 0x51a8);
}

/**
 * How much of the sky the rings block at `r` planet radii from the centre (0 nothing, 1 all): the faint C ring
 * inside, the bright B ring, the Cassini division between it and the A ring with its thin Encke gap near the outer
 * edge, and fine ringlets throughout. Nothing inside or outside.
 */
export function ringDensity(r: number): number {
	if (r < RING_IN || r > RING_OUT) return 0;
	const fine = ringlets(r) - 0.5;
	if (r < 1.52) return 0.12 + 0.12 * smooth(RING_IN, 1.52, r) + 0.14 * fine;
	if (r < 1.95) return clamp01(0.66 + 0.3 * smooth(1.56, 1.66, r) - 0.08 * smooth(1.9, 1.95, r) + 0.2 * fine);
	if (r < 2.03) return 0.02;
	if (r > 2.2 && r < 2.222) return 0.03;
	return clamp01(0.58 - 0.12 * smooth(2.12, 2.2, r) + 0.1 * smooth(2.23, 2.25, r) + 0.18 * fine);
}

/** What one sight line meets: the planet (its parametric latitude and longitude, how lit, how near), the rings
 * (radius, angle around, how near, in the planet's shadow or not), and which shows in front. */
export type SaturnHit = {
	planet: { lat: number; lon: number; light: number; z: number } | null;
	ring: { r: number; theta: number; z: number; shadow: boolean } | null;
	front: 'planet' | 'ring' | null;
};

/** What the sight line through (`X`, `Y`) meets, in planet radii from Saturn's centre on screen (y up). */
export function saturnAt(X: number, Y: number): SaturnHit {
	const u = X * cR + Y * sR;
	const v = -X * sR + Y * cR;
	let planet: SaturnHit['planet'] = null;
	// the planet: where the line (u, v, z) first meets the spheroid, z toward the viewer
	const A = cB * cB + (sB * sB) / c2;
	const B = 2 * v * sB * cB * (1 / c2 - 1);
	const C = u * u + v * v * sB * sB + (v * v * cB * cB) / c2 - 1;
	const disc = B * B - 4 * A * C;
	if (disc >= 0) {
		const z = (-B + Math.sqrt(disc)) / (2 * A);
		const bx = u;
		const by = -v * sB + z * cB;
		const bz = v * cB + z * sB;
		let nx = bx;
		let ny = by;
		let nz = bz / c2;
		const nl = Math.hypot(nx, ny, nz);
		nx /= nl;
		ny /= nl;
		nz /= nl;
		const sun = nx * SUN[0] + ny * SUN[1] + nz * SUN[2];
		const eye = Math.max(0, nx * EYE[0] + ny * EYE[1] + nz * EYE[2]);
		let light = sun <= 0 ? 0 : sun ** 0.6 * (0.78 + 0.22 * eye);
		// the rings' shadow, where they stand between this point and the sun
		if (light > 0 && bz * SUN[2] < 0) {
			const s = -bz / SUN[2];
			light *= 1 - 0.85 * ringDensity(Math.hypot(bx + s * SUN[0], by + s * SUN[1]));
		}
		planet = { lat: Math.asin(Math.max(-1, Math.min(1, bz / SATURN.oblate))), lon: Math.atan2(by, bx), light, z };
	}
	let ring: SaturnHit['ring'] = null;
	const ry = -v / sB;
	const r = Math.hypot(u, ry);
	if (r >= RING_IN && r <= RING_OUT) {
		// in the planet's shadow when the line from this bit of ring toward the sun runs into the planet
		const a = SUN[0] * SUN[0] + SUN[1] * SUN[1] + (SUN[2] * SUN[2]) / c2;
		const b = 2 * (u * SUN[0] + ry * SUN[1]);
		const cc = u * u + ry * ry - 1;
		const shadow = b < 0 && b * b - 4 * a * cc >= 0;
		ring = { r, theta: Math.atan2(ry, u), z: (-v * cB) / sB, shadow };
	}
	const front = planet && ring ? (ring.z > planet.z ? 'ring' : 'planet') : planet ? 'planet' : ring ? 'ring' : null;
	return { planet, ring, front };
}

/** How far Saturn reaches from its centre, across (`w`) and up (`h`), for a planet `r` across: the rings' tilted
 * ellipse or the planet, whichever is bigger. */
export function saturnExtent(r: number): { w: number; h: number } {
	const a = RING_OUT * r;
	const b = RING_OUT * r * sB;
	return {
		w: Math.sqrt(a * a * cR * cR + b * b * sR * sR),
		h: Math.max(Math.sqrt(a * a * sR * sR + b * b * cR * cR), r)
	};
}

/** Where Saturn sits in a `W` × `H` window, in CSS px: its centre (`x`, `y`) up in the right of the sky, where pages
 * are emptiest, and the planet's radius `r`, a little more than a twentieth of the window's short side. */
export function saturnPlace(W: number, H: number): { x: number; y: number; r: number } {
	const r = Math.max(16, Math.min(72, 0.057 * Math.min(W, H)));
	const e = saturnExtent(r);
	const x = Math.max(W / 2 + e.w, Math.min(0.81 * W, W - e.w - 0.04 * W));
	const y = Math.min(H / 2, Math.max(0.27 * H, e.h + 0.05 * H));
	return { x, y, r };
}

/** One loop of the turn for a planet `R` dots across: its `frames`, `ms` each. The planet's middle moves about a dot
 * a frame. */
export function saturnLoop(R: number): { frames: number; ms: number } {
	return { frames: Math.max(24, Math.min(96, Math.round((2 * Math.PI * R) / SPIN))), ms: STEP_MS };
}

/** A row of cells around the planet or the rings: where its cells start in the tables, how many go once round, and
 * how many before they repeat. */
type Row = { at: number; around: number; period: number };

/**
 * Everything about a planet `R` dots across that holds still while it turns, worked out once: the frame (`w` × `h`
 * dots, the centre at (`cx`, `cy`)), what each dot sees, and the surface and ring cells with their colours,
 * strengths and dither thresholds. `paint` puts frame `f` of the loop into `out` at (`ox`, `oy`), `stride` dots wide.
 */
function model(R: number, c: SkyColours, seed: number) {
	const e = saturnExtent(R);
	const w = 2 * Math.ceil(e.w) + 4;
	const h = 2 * Math.ceil(e.h) + 4;
	const cx = w / 2;
	const cy = h / 2;
	const { frames } = saturnLoop(R);
	const ringSpin = Math.max(1, Math.round((2 * Math.PI * RING_OUT * R) / frames));

	// the surface: rows of latitude about a dot apart, each cut into cells about a dot long
	const nLat = Math.max(8, Math.round(Math.PI * R));
	const lat: Row[] = [];
	let cells = 0;
	for (let i = 0; i < nLat; i++) {
		const b = ((i + 0.5) / nLat - 0.5) * Math.PI;
		const period = Math.max(1, Math.round((2 * Math.PI * R * Math.cos(b)) / SPIN));
		lat.push({ at: cells, around: period * SPIN, period });
		cells += period;
	}
	const pCol = new Float32Array(cells * 3);
	const pAlb = new Float32Array(cells);
	const zone = mix(c.ink, c.accent, 0.4);
	const belt = mix(c.ink, c.chat, 0.7);
	const pole = mix(c.ink, c.chat, 0.82);
	const warm = mix(c.ink, c.accent, 0.6);
	for (let i = 0; i < nLat; i++) {
		const b = ((i + 0.5) / nLat - 0.5) * Math.PI;
		const row = lat[i];
		for (let a = 0; a < row.period; a++) {
			// x: how far round one repeat (0 to 1), for noise that wraps round with the planet
			const x = (a + 0.5) / row.period;
			// bands with wavy edges: latitude pushed about by noise that turns with the planet
			const bb = b + 0.05 * (noise(x * 5, b * 9, 5, seed + 1) - 0.5) + 0.022 * (noise(x * 13, b * 26, 13, seed + 2) - 0.5);
			// belts and zones in turn, about a dozen pole to pole, their widths varied by noise
			const prof = 0.5 + 0.36 * Math.sin(bb * 10.5 + 0.6) + 0.3 * (noise(bb * 6 + 40, 0.5, 1 << 20, seed + 3) - 0.5);
			const z = smooth(0.38, 0.62, prof);
			const eq = Math.exp(-((bb / 0.14) ** 2));
			let col = mix(belt, zone, Math.max(z, eq));
			let alb = 0.68 + 0.27 * z + 0.08 * eq;
			// warm tints scattered through the belts, and small pale storms in them that show it turning
			col = mix(col, warm, 0.5 * smooth(0.55, 0.8, noise(x * 9, bb * 14, 9, seed + 4)) * (1 - z));
			const storm = smooth(0.74, 0.86, noise(x * 17, bb * 40, 17, seed + 5)) * (1 - z) * (1 - smooth(0.9, 1.1, Math.abs(bb)));
			col = mix(col, c.ink, 0.7 * storm);
			alb += 0.35 * storm;
			// the north pole: a darker cap in the chat colour, its hexagon one repeat round, drawn by a brighter edge
			const rho = Math.PI / 2 - b;
			if (rho < 0.55) {
				const hex = 0.2 / Math.cos(((x - 0.5) * 2 * Math.PI) / SPIN);
				const capT = 1 - smooth(0.32, 0.55, rho);
				col = mix(col, pole, capT);
				alb = alb * (1 - capT) + 0.55 * capT;
				if (rho < hex) alb = 0.42;
				if (Math.abs(rho - hex) < 0.03) alb = 0.85;
			}
			const p = row.at + a;
			pCol[p * 3] = col[0];
			pCol[p * 3 + 1] = col[1];
			pCol[p * 3 + 2] = col[2];
			pAlb[p] = Math.min(1, alb);
		}
	}

	// the rings: ringlets a dot apart, each cut into cells about a dot long, repeating `ringSpin` times round
	const nRing = Math.ceil((RING_OUT - RING_IN) * R);
	const ring: (Row & { r: number; turns: number; col: Rgb })[] = [];
	cells = 0;
	const cRing = mix(c.ink, c.chat, 0.45);
	const bRing = mix(c.ink, c.accent, 0.12);
	const aRing = mix(c.ink, c.chat, 0.2);
	for (let i = 0; i < nRing; i++) {
		const r = RING_IN + (i + 0.5) / R;
		const period = Math.max(1, Math.round((2 * Math.PI * r * R) / ringSpin));
		// the inner rings go round faster, as Kepler has it: twice in a loop to the outer rings' once
		ring.push({ at: cells, around: period * ringSpin, period, r, turns: r < 1.52 ? 2 : 1, col: r < 1.52 ? cRing : r < 1.95 ? bRing : aRing });
		cells += period;
	}
	const rTex = new Float32Array(cells);
	for (let i = 0; i < nRing; i++) {
		const row = ring[i];
		const bRegion = row.r >= 1.52 && row.r < 1.95 ? 1 : 0;
		for (let a = 0; a < row.period; a++) {
			const x = (a + 0.5) / row.period;
			// clumps of particles drawn out along the orbit, and in the B ring a few dim spokes
			const clump = 0.6 * noise(x * 6, row.r * R * 0.4, 6, seed + 7) + 0.4 * noise(x * 14, row.r * R * 0.7, 14, seed + 8);
			const spoke = bRegion * smooth(0.66, 0.82, noise(x * 3, row.r * 3, 3, seed + 9));
			rTex[row.at + a] = (0.88 + 0.3 * (clump - 0.5)) * (1 - 0.35 * spoke);
		}
	}

	// what each dot of the frame sees, once
	const n = w * h;
	const kind = new Uint8Array(n); // bit 1 planet, 2 ring, 4 ring in front
	// each dot's row of cells, and where along it the dot looks before any turn (in cells, from angle 0)
	const pRow = new Int32Array(n);
	const pLon = new Float64Array(n);
	const pAt = new Float64Array(n);
	const pLight = new Float32Array(n);
	const rRow = new Int32Array(n);
	const rAt = new Float64Array(n);
	const rLight = new Float32Array(n);
	const TAU = 2 * Math.PI;
	const along = (t: number, around: number) => {
		const f = t / TAU;
		return (f - Math.floor(f)) * around;
	};
	for (let y = 0; y < h; y++)
		for (let x = 0; x < w; x++) {
			const i = y * w + x;
			const hit = saturnAt((x + 0.5 - cx) / R, -(y + 0.5 - cy) / R);
			if (hit.planet) {
				kind[i] |= 1;
				pRow[i] = Math.min(nLat - 1, Math.floor((hit.planet.lat / Math.PI + 0.5) * nLat));
				pLon[i] = hit.planet.lon;
				pAt[i] = along(hit.planet.lon, lat[pRow[i]].around);
				pLight[i] = hit.planet.light;
			}
			if (hit.ring) {
				const ri = Math.min(nRing - 1, Math.floor((hit.ring.r - RING_IN) * R));
				kind[i] |= 2;
				if (hit.front === 'ring') kind[i] |= 4;
				rRow[i] = ri;
				rAt[i] = along(hit.ring.theta, ring[ri].around);
				// how much ring there is, lit all over its north face but for the planet's shadow
				rLight[i] = (hit.ring.shadow ? 0.04 : 1) * ringDensity(hit.ring.r);
			}
		}
	// The planet's dither thresholds go round with it along the frame's rows of dots, not its rows of latitude: the bands
	// are tilted on screen, so a row of dots crosses a latitude every few dots, and thresholds kept per latitude would
	// reshuffle there every step. Along a row of dots, cut round at the latitude its middle shows, they slide.
	const dRow: Row[] = [];
	const dAt = new Float64Array(n);
	cells = 0;
	for (let y = 0; y < h; y++) {
		let first = -1;
		let last = -1;
		for (let x = 0; x < w; x++)
			if (kind[y * w + x] & 1) {
				if (first < 0) first = x;
				last = x;
			}
		const mid = saturnAt((Math.round((first + last) / 2) + 0.5 - cx) / R, -(y + 0.5 - cy) / R).planet;
		const period = mid ? Math.max(1, Math.round((2 * Math.PI * R * Math.cos(mid.lat)) / SPIN)) : 1;
		dRow.push({ at: cells, around: period * SPIN, period });
		cells += period;
		for (let x = first; x >= 0 && x <= last; x++) dAt[y * w + x] = along(pLon[y * w + x], period * SPIN);
	}
	const dThr = new Float32Array(cells);
	for (let y = 0; y < h; y++) for (let a = 0; a < dRow[y].period; a++) dThr[dRow[y].at + a] = grain(a, y, seed + 6);

	// frame f turns the planet f / frames of a repeat, so each row's cells move on f · period / frames of a cell (the
	// middle about one dot); the last frame leads exactly back to the first
	const paint = (f: number, out: Uint8ClampedArray, stride: number, ox: number, oy: number) => {
		for (let y = 0; y < h; y++)
			for (let x = 0; x < w; x++) {
				const i = y * w + x;
				const k = kind[i];
				if (!k) continue;
				const o = ((oy + y) * stride + ox + x) * 4;
				let col: Rgb | null = null;
				let s = 0;
				let veil = 0;
				if (k & 2 && (k & 4 || !(k & 1))) {
					const row = ring[rRow[i]];
					const p = row.at + (Math.floor(rAt[i] + (f * row.period * row.turns) / frames) % row.period);
					const val = rLight[i] * rTex[p];
					veil = rLight[i];
					// a touch denser than the value, so the bright rings read as bands, not sparkle
					if (val ** 0.8 > grain(x, y, seed + 10)) {
						col = row.col;
						s = 0.4 + 0.6 * Math.min(1, val);
					}
				}
				if (!col && k & 1) {
					const row = lat[pRow[i]];
					const p = row.at + (Math.floor(pAt[i] + (f * row.period) / frames) % row.period);
					const dots = dRow[y];
					const q = dots.at + (Math.floor(dAt[i] + (f * dots.period) / frames) % dots.period);
					// seen through the near rings, the planet is a little dimmer; a glimmer of light off the rings shows its
					// night side as a few faint dots
					const val = pAlb[p] * (pLight[i] + 0.035) * (1 - 0.45 * veil);
					if (val ** 0.75 > dThr[q]) {
						col = [pCol[p * 3], pCol[p * 3 + 1], pCol[p * 3 + 2]];
						s = 0.35 + 0.65 * Math.min(1, val);
					}
				}
				if (col) {
					out[o] = c.ground[0] + (col[0] - c.ground[0]) * s;
					out[o + 1] = c.ground[1] + (col[1] - c.ground[1]) * s;
					out[o + 2] = c.ground[2] + (col[2] - c.ground[2]) * s;
					out[o + 3] = 255;
				} else if (k & 1) {
					// the planet's dark side hides the stars behind it
					out[o] = c.ground[0];
					out[o + 1] = c.ground[1];
					out[o + 2] = c.ground[2];
					out[o + 3] = 255;
				}
			}
	};
	return { w, h, cx, cy, frames, paint };
}

/** Frame `frame` of Saturn's turn for a planet `R` dots across, on its own: see-through but for Saturn. */
export function paintSaturn(R: number, c: SkyColours, frame: number, seed = SKY_SEED): { w: number; h: number; cx: number; cy: number; d: Uint8ClampedArray<ArrayBuffer> } {
	const m = model(R, c, seed);
	const d = new Uint8ClampedArray(m.w * m.h * 4);
	m.paint(frame, d, m.w, 0, 0);
	return { w: m.w, h: m.h, cx: m.cx, cy: m.cy, d };
}

/** A sheet of Saturn's frames, `w` × `h` dots: `frames` of them, `cols` across and `rows` down, each `fw` × `fh` dots
 * with Saturn's centre at (`cx`, `cy`), shown `ms` apiece. */
export type SaturnSheet = { w: number; h: number; fw: number; fh: number; cx: number; cy: number; cols: number; rows: number; frames: number; ms: number };

/** What saturn.worker.ts paints: a planet `R` dots across in the colours `c`, held `still` or turning. `place` (where
 * the sky puts Saturn, its centre in CSS px, and the dots it was painted for) comes back with the sheet. */
export type SaturnJob = { R: number; c: SkyColours; still: boolean; place: { x: number; y: number; k: number; ratio: number } };

/** Every frame of Saturn's turn (or only the first, held `still`) for a planet `R` dots across, on one sheet. */
export function saturnSheet(R: number, c: SkyColours, still: boolean, seed = SKY_SEED): SaturnSheet & { d: Uint8ClampedArray<ArrayBuffer> } {
	const m = model(R, c, seed);
	const frames = still ? 1 : m.frames;
	const cols = Math.max(1, Math.min(frames, Math.round(Math.sqrt((frames * m.h) / m.w))));
	const rows = Math.ceil(frames / cols);
	const w = cols * m.w;
	const h = rows * m.h;
	const d = new Uint8ClampedArray(w * h * 4);
	for (let f = 0; f < frames; f++) m.paint(f, d, w, (f % cols) * m.w, Math.floor(f / cols) * m.h);
	return { w, h, fw: m.w, fh: m.h, cx: m.cx, cy: m.cy, cols, rows, frames, ms: STEP_MS, d };
}
