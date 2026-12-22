/**
 * The hole lab's mocks, kept pure: a patch of the real sky round the black hole as it sits in his 1568 × 958 window
 * (sky.ts paints the band and both drifting depths of stars, blackhole.ts places the hole), with the hole's glow drawn
 * one of several ways so it reads as part of the sky rather than stuck on top of it. Mock.svelte shows it.
 *
 * Every treatment but Today draws the disk from the ray traces in trace.ts (the same physics as the real hole), then
 * changes how its light meets the sky:
 * - `lensed`: the hole bends the starlight behind it, so the band's dust and the drifting stars sweep into arcs round
 *   the shadow, brightened where they are stretched most; the disk is only a dim thread in the middle of that light.
 * - `haze`: the disk's colours bleed out into a faint haze in the band's own dither, fading to nothing with no edge,
 *   and the disk thins at its rim to the sky's own density.
 * - `behind`: the disk fainter and see-through, the band's dust and stars laid in front of it, and the drifting stars
 *   dimming the gas round them as they pass.
 * - `lane`: a dark lane of dust, part of the Milky Way's rift, crosses in front of the glow and hides part of it, its
 *   edge lit faintly by the disk behind.
 * - `grain`: the disk drawn in the stars' own dots: single points that never touch, in the stars' colours and
 *   brightness, denser toward the hole like a cluster.
 */
import { DRIFT, SKY_SEED, driftLoop, dust, paintBand, paintStars, type Rgb, type SkyColours } from '#lib/dx/sky.ts';
import { grain, noise } from '#lib/dx/saturn.ts';
import { blackHoleExtent, blackHoleModel, skyPlaces, SWIRL } from '#lib/dx/blackhole.ts';
import { B_C, DISK, bendAt, traceRay } from './trace.ts';

/** His window, in dots (one CSS px each at his screen scale): the sky is painted for it and the hole sized for it. */
export const WINDOW = { W: 1568, H: 958 } as const;
/** Where the hole sits in it: down in the bottom left, in the Milky Way, where his screenshot of the course map shows
 * it (it lands somewhere new on each page load, but this is where he asked about it). */
const SPOT = { x: 144, y: 805 } as const;
/** The patch shown at 1:1, and the part of it shown magnified `k` times. */
export const VIEW = { w: 300, h: 400 } as const;
export const ZOOM = { w: 290, h: 133, k: 3 } as const;

/** The sky's colours and the look's sweep (a1, a2, a3), which the hole is drawn in. */
export type Look = SkyColours & { sweep: readonly [Rgb, Rgb, Rgb] };

export type Treatment = 'today' | 'lensed' | 'haze' | 'behind' | 'lane' | 'grain';

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a: number, b: number, v: number) => {
	const t = clamp01((v - a) / (b - a));
	return t * t * (3 - 2 * t);
};
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const TAU = 2 * Math.PI;

/**
 * Where starlight seen `b` M from the hole's centre comes from, in M along the same line (below 0: from the far side
 * of the hole): bent by `bend`, with the sky's distance set so a star straight behind shows as a ring `thetaE` across
 * (the Einstein ring). The bending fades out smoothly from half of `reach` to `reach`, so the patch it warps has no
 * edge, and beyond it the sky is as it is.
 */
export function lensSource(b: number, bend: number, thetaE: number, reach: number): number {
	if (b >= reach) return b;
	const D = (thetaE * thetaE) / 4;
	return b - D * Math.min(bend, 4 * Math.PI) * (1 - smooth(reach / 2, reach, b));
}

/**
 * The haze round the hole at (`dx`, `dy`) dots from its centre (y down), as a dither density: densest at the centre,
 * an ellipse wider than the disk and turned with it by `roll`, thinning smoothly to nothing, so it has no edge.
 */
export function hazeDensity(dx: number, dy: number, ext: { w: number; h: number }, roll: number): number {
	const u = dx * Math.cos(roll) - dy * Math.sin(roll);
	const v = dx * Math.sin(roll) + dy * Math.cos(roll);
	return HAZE_PEAK * Math.exp(-((u / (1.5 * ext.w)) ** 2) - (v / (2.1 * ext.h)) ** 2);
}
const HAZE_PEAK = 0.3;

/**
 * How much of the disk's light still shows at `r` M (between `inner` and `outer`): all of it but over the outer `rim`
 * share, where it thins smoothly to `floor`, the sky's own dither density, so its edge dissolves into the stars.
 */
export function rimThin(r: number, inner: number, outer: number, rim: number, floor: number): number {
	if (rim <= 0) return 1;
	return 1 - (1 - floor) * smooth(outer - rim * (outer - inner), outer, r);
}

/** A star site: a dot whose hash is the lowest of the nine round it, about one dot in nine, and never two touching,
 * so what is drawn only on sites is single points like the stars. */
export function isSite(x: number, y: number, seed: number): boolean {
	const h = grain(x, y, seed);
	for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if ((i || j) && grain(x + i, y + j, seed) <= h) return false;
	return true;
}

/** A dark lane of dust: through (`x`, `y`) at `angle` (radians, y down), about `width` dots across. */
export type Lane = { x: number; y: number; angle: number; width: number };

/** How much of what is behind the lane it hides at (`x`, `y`), 0 to 1: a long strip whose edges wander a little and
 * whose dust is clumped, on past the hole across the sky. */
export function laneCover(x: number, y: number, lane: Lane, seed: number): number {
	const ca = Math.cos(lane.angle);
	const sa = Math.sin(lane.angle);
	const along = (x - lane.x) * ca + (y - lane.y) * sa;
	const across = -(x - lane.x) * sa + (y - lane.y) * ca;
	const off = 0.15 * lane.width * (2 * noise(along / 45, 0.5, 1 << 20, seed) - 1);
	const half = 0.5 * lane.width * (0.85 + 0.3 * noise(along / 30, 2.5, 1 << 20, seed + 1));
	const edge = 1 - smooth(0.5 * half, half, Math.abs(across - off));
	if (!edge) return 0;
	return edge * (0.6 + 0.4 * noise(along / 12, across / 6, 1 << 20, seed + 2));
}

/** The far, still sky and the two drifting depths of stars over the patch, and where the hole sits in it. */
export type Scene = {
	/** the patch's top left in the window */
	x0: number;
	y0: number;
	/** the hole's centre in the patch and its shadow's radius, in dots */
	hole: { x: number; y: number; Rs: number };
	/** the part magnified, its top left in the patch */
	zoom: { x: number; y: number };
	/** the band and the faint stars, opaque */
	far: Uint8ClampedArray;
	/** each drifting depth: a see-through strip `sw` wide, repeating every `period`, sliding `speed` dots a second */
	strips: { d: Uint8ClampedArray; sw: number; period: number; speed: number }[];
};

/** The patch of sky round the hole in his window, in the look's colours. */
export function sceneFor(c: SkyColours): Scene {
	const { W, H } = WINDOW;
	// the hole's size as the sky gives it in this window, wherever a page load lands it
	let landed = skyPlaces(W, H, SKY_SEED).hole;
	for (let seed = SKY_SEED + 1; !landed; seed++) landed = skyPlaces(W, H, seed).hole;
	const place = { ...SPOT, r: landed.r };
	const x0 = Math.max(0, Math.min(W - VIEW.w, Math.round(place.x - 0.5 * VIEW.w)));
	const y0 = Math.max(0, Math.min(H - VIEW.h, Math.round(place.y - 0.6 * VIEW.h)));
	const band = paintBand(W, H, c);
	const far = new Uint8ClampedArray(VIEW.w * VIEW.h * 4);
	for (let y = 0; y < VIEW.h; y++) far.set(band.subarray(((y0 + y) * W + x0) * 4, ((y0 + y) * W + x0 + VIEW.w) * 4), y * VIEW.w * 4);
	const { period } = driftLoop(W, 1, 1, 1);
	const extra = x0 + VIEW.w;
	const sw = period + extra;
	const strips = ([1, 2] as const).map((depth) => {
		const all = paintStars(period, extra, y0 + VIEW.h, depth, c, SKY_SEED, true);
		return { d: all.slice(y0 * sw * 4), sw, period, speed: DRIFT[depth] };
	});
	const hx = place.x - x0;
	const hy = place.y - y0;
	const zoom = {
		x: Math.max(0, Math.min(VIEW.w - ZOOM.w, Math.round(hx - ZOOM.w / 2))),
		y: Math.max(0, Math.min(VIEW.h - ZOOM.h, Math.round(hy - ZOOM.h / 2)))
	};
	return { x0, y0, hole: { x: hx, y: hy, Rs: place.r }, zoom, far, strips };
}

/** Lays `col` at strength `a` (0 to 1) over the opaque dot at `o`. */
function lay(out: Uint8ClampedArray, o: number, r: number, g: number, b: number, a: number) {
	out[o] += (r - out[o]) * a;
	out[o + 1] += (g - out[o + 1]) * a;
	out[o + 2] += (b - out[o + 2]) * a;
}

/** Each drifting depth's slide `ms` into the drift, in dots. */
function shifts(s: Scene, ms: number): number[] {
	return s.strips.map((st) => Math.floor((ms / 1000) * st.speed) % st.period);
}

/** Lays drifting depth `k`, slid `shift` dots, over the patch. */
function layStrip(s: Scene, k: number, shift: number, out: Uint8ClampedArray) {
	const st = s.strips[k];
	for (let y = 0; y < VIEW.h; y++)
		for (let x = 0; x < VIEW.w; x++) {
			const p = (y * st.sw + s.x0 + x + shift) * 4;
			const a = st.d[p + 3];
			if (a) lay(out, (y * VIEW.w + x) * 4, st.d[p], st.d[p + 1], st.d[p + 2], a / 255);
		}
}

/** Whether drifting depth `k`, slid `shift`, has a star dot within `R` dots of (`x`, `y`) in the patch. */
function starNear(s: Scene, k: number, shift: number, x: number, y: number, R: number): boolean {
	const st = s.strips[k];
	for (let j = -R; j <= R; j++) {
		const yy = y + j;
		if (yy < 0 || yy >= VIEW.h) continue;
		for (let i = -R; i <= R; i++) {
			const xx = x + i;
			if (xx < 0 || xx >= VIEW.w) continue;
			if (st.d[(yy * st.sw + s.x0 + xx + shift) * 4 + 3] > 40) return true;
		}
	}
	return false;
}

/** What one dot of the hole's frame sees, traced once per size and shared by every treatment. */
type Trace = {
	w: number;
	h: number;
	/** the frame's top left in the patch */
	left: number;
	top: number;
	/** dots per M */
	s: number;
	/** 1 falls in, 2 disk, 4 photon ring */
	kind: Uint8Array;
	r: Float32Array;
	theta: Float32Array;
	g: Float32Array;
	/** the angle round the centre on screen, for the photon ring's colour */
	ang: Float32Array;
};

const traces = new Map<string, Trace>();

function traceFor(hx: number, hy: number, Rs: number): Trace {
	const key = `${hx}|${hy}|${Rs}`;
	const hit = traces.get(key);
	if (hit) return hit;
	const e = blackHoleExtent(Rs);
	const w = 2 * Math.ceil(e.w) + 4;
	const h = 2 * Math.ceil(e.h) + 4;
	const cx = w / 2;
	const cy = h / 2;
	const s = Rs / B_C;
	const n = w * h;
	const t: Trace = {
		w,
		h,
		left: Math.round(hx - cx),
		top: Math.round(hy - cy),
		s,
		kind: new Uint8Array(n),
		r: new Float32Array(n),
		theta: new Float32Array(n),
		g: new Float32Array(n),
		ang: new Float32Array(n)
	};
	const ringWidth = Math.max(1.2, 0.07 * Rs);
	for (let y = 0; y < h; y++)
		for (let x = 0; x < w; x++) {
			const i = y * w + x;
			const X = (x + 0.5 - cx) / s;
			const Y = -(y + 0.5 - cy) / s;
			const ray = traceRay(X, Y);
			if (ray.falls) t.kind[i] |= 1;
			t.ang[i] = Math.atan2(Y, X);
			if (!ray.falls && Math.hypot(X, Y) * s < Rs + ringWidth && (!ray.disk || ray.disk.behind)) t.kind[i] |= 4;
			else if (ray.disk) {
				t.kind[i] |= 2;
				t.r[i] = ray.disk.r;
				t.theta[i] = ray.disk.theta;
				t.g[i] = ray.disk.g;
			}
		}
	traces.set(key, t);
	return t;
}

/** The disk's light at `r` M before beaming, as blackhole.ts has it: brightest just outside the inner edge, dimming
 * outward through ringlets and a narrow gap. */
function diskGlow(r: number, seed: number): number {
	const edge = smooth(DISK.inner, DISK.inner + 0.35, r) * (1 + 0.35 * Math.exp(-(((r - 6.7) / 0.7) ** 2)));
	const fall = (DISK.inner / r) ** 0.55;
	const rim = 1 - smooth(DISK.outer - 3, DISK.outer, r);
	const ringlets = 1 + 0.5 * (0.6 * noise(r * 2.2, 0.5, 1 << 20, seed + 31) + 0.4 * noise(r * 5.5, 0.5, 1 << 20, seed + 32) - 0.5);
	const gap = 1 - 0.55 * Math.exp(-(((r - 12.6) / 0.4) ** 2));
	return edge * fall * rim * ringlets * gap;
}

/** How a treatment draws the disk itself. */
type Style = {
	/** the share of each colour sunk toward the ground, and how much of the light (dither density) gets through */
	fade: number;
	light: number;
	/** how opaque a lit dot of gas is over the sky */
	alpha: number;
	/** the share of the outer disk that thins to the sky's density (rimThin) */
	rim: number;
	/** the photon ring's dither density (1 solid) and opacity */
	ring: number;
	ringAlpha: number;
	/** drawn only on star sites, in the stars' colours and brightness */
	stars: boolean;
};

/** The dither density of the band's dust round the hole, which a thinned rim fades to. */
const SKY_DENSITY = 0.12;

/** The hole's disk and shadow as one layer the size of its frame, see-through where it isn't, painted `ms` into its
 * turn by `paint`. */
type Layer = { t: Trace; d: Uint8ClampedArray; paint: (ms: number) => void };

function holeLayer(t: Trace, c: Look, style: Style, seed = SKY_SEED): Layer {
	const { w, h, s } = t;
	const n = w * h;
	const [a1, a2, a3] = c.sweep;
	const heatColour = (q: number): Rgb => (q > 0.85 ? mix(a1, c.ink, smooth(0.85, 1.15, q)) : mix(a2, a1, smooth(0.5, 0.85, q)));
	const far = (col: Rgb) => mix(col, c.ground, style.fade);
	const ink = far(c.ink);
	const tints = [c.ink, c.accent, c.chat];

	// the orbits a dot apart, each cut into cells about a dot long, repeating 6 times round, as on the real hole
	const SPIN = 6;
	const nRing = Math.max(1, Math.ceil((DISK.outer - DISK.inner) * s));
	const ring: { at: number; around: number; period: number; turn: number }[] = [];
	let cells = 0;
	const innerTurn = SWIRL.dotsPerSecond / (DISK.inner * s) / 1000;
	for (let i = 0; i < nRing; i++) {
		const r = DISK.inner + (i + 0.5) / s;
		const period = Math.max(1, Math.round((TAU * r * s) / SPIN));
		ring.push({ at: cells, around: period * SPIN, period, turn: innerTurn * (DISK.inner / r) ** 1.5 });
		cells += period;
	}
	const tex = new Float32Array(cells);
	const tint = new Uint8Array(cells);
	for (let ri = 0; ri < nRing; ri++) {
		const row = ring[ri];
		const y = (DISK.inner + (ri + 0.5) / s) * s;
		for (let a = 0; a < row.period; a++) {
			const x = (a + 0.5) / row.period;
			const streak = 0.6 * noise(x * 5, y * 0.45, 5, seed + 21) + 0.4 * noise(x * 13, y * 0.9, 13, seed + 22);
			const hot = smooth(0.62, 0.82, noise(x * 8, y * 0.3, 8, seed + 23));
			tex[row.at + a] = 0.8 + 0.55 * (streak - 0.5) + 0.35 * hot;
			// the stars' own mix of tints: half ink, the rest the main and chat colours
			const roll = grain(row.at + a, 3, seed + 26);
			tint[row.at + a] = roll < 0.5 ? 0 : roll < 0.8 ? 1 : 2;
		}
	}

	const row = new Int32Array(n);
	const at = new Float64Array(n);
	const glow = new Float32Array(n);
	const colour = new Float32Array(n * 3);
	const site = new Uint8Array(n);
	for (let i = 0; i < n; i++) {
		const k = t.kind[i];
		let col: Rgb | null = null;
		if (k & 4) col = far(mix(a1, c.ink, 0.6 - 0.25 * Math.cos(t.ang[i])));
		else if (k & 2) {
			const r = t.r[i];
			const ri = Math.min(nRing - 1, Math.floor((r - DISK.inner) * s));
			row[i] = ri;
			const f = t.theta[i] / TAU;
			at[i] = (f - Math.floor(f)) * ring[ri].around;
			glow[i] = style.light * Math.min(1.8, 2 * diskGlow(r, seed) * t.g[i] ** 1.6) * rimThin(r, DISK.inner, DISK.outer, style.rim, SKY_DENSITY / style.light);
			col = far(mix(heatColour((DISK.inner / r) ** 0.7 * t.g[i] ** 0.4), a3, 0.55 * smooth(DISK.outer - 4, DISK.outer, r)));
		}
		if (col) colour.set(col, i * 3);
		const x = t.left + (i % w);
		const y = t.top + Math.floor(i / w);
		site[i] = style.stars && isSite(x, y, seed + 27) ? 1 : 0;
	}
	const thr = new Float32Array(n);
	for (let i = 0; i < n; i++) thr[i] = grain(i % w, Math.floor(i / w), seed + 24) ** (1 / 0.8);

	const d = new Uint8ClampedArray(n * 4);
	const shift = new Float64Array(nRing);
	const put = (o: number, col: ArrayLike<number>, a: number) => {
		d[o] = col[0];
		d[o + 1] = col[1];
		d[o + 2] = col[2];
		d[o + 3] = a * 255;
	};
	const paint = (ms: number) => {
		for (let ri = 0; ri < nRing; ri++) shift[ri] = (ms * ring[ri].turn * ring[ri].around) / TAU;
		const v = [0, 0, 0];
		for (let i = 0; i < n; i++) {
			const o = i * 4;
			const k = t.kind[i];
			// the shadow hides the stars behind it
			const bare = () => (k & 1 ? put(o, c.ground, 1) : (d[o + 3] = 0));
			if (k & 4) {
				// in the stars' grain the thin ring is dotted, every other dot or so
				if (style.stars ? thr[i] < 0.45 * style.ring : style.ring > thr[i]) put(o, colour.subarray(i * 3, i * 3 + 3), style.ringAlpha);
				else bare();
				continue;
			}
			if (!(k & 2)) {
				bare();
				continue;
			}
			const rr = ring[row[i]];
			const p = at[i] + shift[row[i]];
			const a = Math.floor(p);
			const f = p - a;
			const cell = rr.at + (a % rr.period);
			const val = glow[i] * (tex[cell] * (1 - f) + tex[rr.at + ((a + 1) % rr.period)] * f);
			if (style.stars) {
				// a point of light like a star: its tint, as bright as the gas there
				if (site[i] && val * 3 > thr[i]) put(o, tints[tint[cell]], Math.min(1, 0.45 + 0.6 * val));
				else bare();
				continue;
			}
			if (val <= thr[i]) {
				bare();
				continue;
			}
			// fainter gas a dimmer shade, the hottest clumps whiter
			const kk = 0.6 + 0.4 * Math.min(1, val);
			const white = 0.5 * clamp01(val - 0.8);
			for (let ch = 0; ch < 3; ch++) {
				const cc = colour[i * 3 + ch] + (ink[ch] - colour[i * 3 + ch]) * white;
				v[ch] = c.ground[ch] + (cc - c.ground[ch]) * kk;
			}
			put(o, v, style.alpha);
		}
	};
	return { t, d, paint };
}

/** Lays the hole's layer over the patch; `hide(x, y, i)` gives the share of a dot's opacity to take away. */
function layLayer(L: Layer, out: Uint8ClampedArray, hide?: (x: number, y: number, i: number) => number) {
	const { t, d } = L;
	for (let y = 0; y < t.h; y++) {
		const py = t.top + y;
		if (py < 0 || py >= VIEW.h) continue;
		for (let x = 0; x < t.w; x++) {
			const px = t.left + x;
			if (px < 0 || px >= VIEW.w) continue;
			const i = y * t.w + x;
			let a = d[i * 4 + 3] / 255;
			if (!a) continue;
			if (hide) a *= 1 - hide(px, py, i);
			if (a > 0) lay(out, (py * VIEW.w + px) * 4, d[i * 4], d[i * 4 + 1], d[i * 4 + 2], a);
		}
	}
}

/** A treatment worked out for a look: `render` puts the patch as it is `ms` into the drift and the swirl into `out`
 * (`VIEW.w` × `VIEW.h` dots, opaque). */
export type Mock = { scene: Scene; render: (ms: number, out: Uint8ClampedArray) => void };

const scenes = new Map<string, Scene>();

/** The patch drawn the `kind` way in the colours `c`; `strength` scales the haze's density and how strongly its dots
 * show. */
export function mockFor(kind: Treatment, c: Look, strength = 1): Mock {
	const key = JSON.stringify(c);
	let scene = scenes.get(key);
	if (!scene) scenes.set(key, (scene = sceneFor(c)));
	const s = scene;
	const { hole } = s;
	const lc = { ground: c.ground, ink: c.ink, sweep: c.sweep };

	if (kind === 'today') {
		// the real hole, as the sky draws it today: over the far sky, under both drifting depths
		const m = blackHoleModel(hole.Rs, lc);
		const d = new Uint8ClampedArray(m.w * m.h * 4);
		const left = Math.round(hole.x - m.cx);
		const top = Math.round(hole.y - m.cy);
		return {
			scene: s,
			render(ms, out) {
				out.set(s.far);
				m.paint(ms, d);
				for (let y = 0; y < m.h; y++)
					for (let x = 0; x < m.w; x++) {
						const px = left + x;
						const py = top + y;
						const p = (y * m.w + x) * 4;
						if (px < 0 || py < 0 || px >= VIEW.w || py >= VIEW.h || !d[p + 3]) continue;
						lay(out, (py * VIEW.w + px) * 4, d[p], d[p + 1], d[p + 2], d[p + 3] / 255);
					}
				const sh = shifts(s, ms);
				layStrip(s, 0, sh[0], out);
				layStrip(s, 1, sh[1], out);
			}
		};
	}

	const t = traceFor(hole.x, hole.y, hole.Rs);
	const ext = blackHoleExtent(hole.Rs);

	if (kind === 'lensed') return lensed(s, t, c);

	if (kind === 'haze') {
		const L = holeLayer(t, c, { fade: 0.3, light: 0.62, alpha: 0.85, rim: 0.65, ring: 0.85, ringAlpha: 0.85, stars: false }, SKY_SEED);
		// the haze's dots: every dot of the patch it reaches, its density, and where it is round the hole
		const spots: { o: number; dens: number; turn: number; rho: number; thr: number; col: Rgb }[] = [];
		const [a1, a2, a3] = c.sweep;
		for (let y = 0; y < VIEW.h; y++)
			for (let x = 0; x < VIEW.w; x++) {
				const dx = x + 0.5 - hole.x;
				const dy = y + 0.5 - hole.y;
				const dens = hazeDensity(dx, dy, ext, DISK.roll);
				if (dens < 0.004) continue;
				// the disk's colour, cooling outward: a1 near it, a2, then a3 at the far wisps, all sunk toward the ground
				const q = Math.hypot(dx / (1.5 * ext.w), dy / (2.1 * ext.h));
				const col = mix(q < 0.6 ? mix(a1, a2, smooth(0.15, 0.6, q)) : mix(a2, a3, smooth(0.6, 1.4, q)), c.ground, 0.25);
				spots.push({ o: (y * VIEW.w + x) * 4, dens, turn: Math.atan2(dy, dx) / TAU, rho: Math.hypot(dx / ext.w, dy / ext.h), thr: dust(s.x0 + x, s.y0 + y, SKY_SEED + 40), col });
			}
		return {
			scene: s,
			render(ms, out) {
				out.set(s.far);
				// the wisps turn with the disk, slowly: a full turn every four minutes
				const spin = (ms / 240_000) * 14;
				for (const p of spots) {
					const wisp = noise(p.turn * 14 + spin, p.rho * 2.2, 14, SKY_SEED + 41);
					if (strength * p.dens * (0.4 + 1.2 * wisp) > p.thr) lay(out, p.o, p.col[0], p.col[1], p.col[2], Math.min(0.6, 0.36 * Math.sqrt(strength)));
				}
				L.paint(ms);
				layLayer(L, out);
				const sh = shifts(s, ms);
				layStrip(s, 0, sh[0], out);
				layStrip(s, 1, sh[1], out);
			}
		};
	}

	if (kind === 'behind') {
		const L = holeLayer(t, c, { fade: 0.45, light: 0.66, alpha: 0.72, rim: 0.3, ring: 0.75, ringAlpha: 0.75, stars: false }, SKY_SEED);
		return {
			scene: s,
			render(ms, out) {
				out.set(s.far);
				L.paint(ms);
				const sh = shifts(s, ms);
				// the drifting stars dim the gas round them as they pass in front
				layLayer(L, out, (x, y) => (starNear(s, 1, sh[1], x, y, 2) ? 0.75 : starNear(s, 0, sh[0], x, y, 1) ? 0.5 : 0));
				// and the band's dust and faint stars lie in front of it too
				for (let y = Math.max(0, t.top); y < Math.min(VIEW.h, t.top + t.h); y++)
					for (let x = Math.max(0, t.left); x < Math.min(VIEW.w, t.left + t.w); x++) {
						const o = (y * VIEW.w + x) * 4;
						const f = s.far;
						if (Math.abs(f[o] - c.ground[0]) + Math.abs(f[o + 1] - c.ground[1]) + Math.abs(f[o + 2] - c.ground[2]) > 12) lay(out, o, f[o], f[o + 1], f[o + 2], 0.85);
					}
				layStrip(s, 0, sh[0], out);
				layStrip(s, 1, sh[1], out);
			}
		};
	}

	if (kind === 'lane') {
		const L = holeLayer(t, c, { fade: 0.3, light: 0.72, alpha: 1, rim: 0.2, ring: 1, ringAlpha: 1, stars: false }, SKY_SEED);
		// the lane runs along the Milky Way, low left to high right, across the top of the glow
		const angle = Math.atan2(-0.9 * WINDOW.H, WINDOW.W);
		const lane: Lane = { x: hole.x - 0.1 * ext.w, y: hole.y - 0.62 * ext.h, angle, width: 0.75 * ext.h };
		const cover = new Float32Array(VIEW.w * VIEW.h);
		const lit = new Float32Array(VIEW.w * VIEW.h);
		const thr = new Float32Array(VIEW.w * VIEW.h);
		for (let y = 0; y < VIEW.h; y++)
			for (let x = 0; x < VIEW.w; x++) {
				const i = y * VIEW.w + x;
				const cv = laneCover(x, y, lane, SKY_SEED + 50);
				cover[i] = cv;
				thr[i] = dust(s.x0 + x, s.y0 + y, SKY_SEED + 51);
				// the lane's edge facing the hole catches its light, faintly, near it
				const near = Math.exp(-(((x - hole.x) / (1.6 * ext.w)) ** 2) - ((y - hole.y) / (1.6 * ext.h)) ** 2);
				lit[i] = cv > 0.02 && cv < 0.5 ? 0.3 * near * (1 - Math.abs(cv - 0.25) / 0.25) : 0;
			}
		// the lane hides the far sky behind it as well: the band's dust thins out under it
		const far = new Uint8ClampedArray(s.far);
		for (let i = 0; i < cover.length; i++) if (cover[i] * 1.15 > thr[i]) far.set([c.ground[0], c.ground[1], c.ground[2], 255], i * 4);
		const rimCol = mix(c.sweep[0], c.ground, 0.35);
		return {
			scene: s,
			render(ms, out) {
				out.set(far);
				L.paint(ms);
				layLayer(L, out, (x, y) => {
					const cv = cover[y * VIEW.w + x];
					return cv * 1.4 > grain(x, y, SKY_SEED + 52) ? 1 : 0.35 * cv;
				});
				for (let i = 0; i < lit.length; i++) if (lit[i] > thr[i]) lay(out, i * 4, rimCol[0], rimCol[1], rimCol[2], 0.5);
				const sh = shifts(s, ms);
				layStrip(s, 0, sh[0], out);
				layStrip(s, 1, sh[1], out);
			}
		};
	}

	// grain: the stars' own dots
	const L = holeLayer(t, c, { fade: 0, light: 0.72, alpha: 1, rim: 0.4, ring: 1, ringAlpha: 0.9, stars: true }, SKY_SEED);
	return {
		scene: s,
		render(ms, out) {
			out.set(s.far);
			L.paint(ms);
			layLayer(L, out);
			const sh = shifts(s, ms);
			layStrip(s, 0, sh[0], out);
			layStrip(s, 1, sh[1], out);
		}
	};
}

/** Each sight line's bend, from just outside the shadow out to the lens's reach, every `BEND_STEP` M. */
const BEND_STEP = 0.02;
let bends: Float64Array | null = null;
const LENS = { thetaE: 2.4 * B_C, reach: 6 * B_C };

function bendTable(): Float64Array {
	if (bends) return bends;
	const n = Math.ceil((LENS.reach - B_C) / BEND_STEP) + 2;
	bends = new Float64Array(n);
	for (let i = 0; i < n; i++) bends[i] = bendAt(B_C + 0.001 + i * BEND_STEP);
	return bends;
}

function bendOf(b: number): number {
	const tab = bendTable();
	const f = (b - B_C - 0.001) / BEND_STEP;
	if (f <= 0) return tab[0];
	const i = Math.floor(f);
	if (i >= tab.length - 1) return tab[tab.length - 1];
	return tab[i] + (tab[i + 1] - tab[i]) * (f - i);
}

/**
 * Lensed starlight: the far sky and the middle depth of stars, seen through the hole's bending. Each dot within the
 * lens's reach shows the sky where its sight line comes from (`lensSource`), the brightest of what its corners see,
 * so a star stretched into an arc stays whole; where the bending stretches the sky most (round the Einstein ring)
 * its light is brightened toward white. The disk is a dim thread over it, the near stars drift in front.
 */
function lensed(s: Scene, t: Trace, c: Look): Mock {
	const { hole } = s;
	const L = holeLayer(t, c, { fade: 0.35, light: 0.5, alpha: 0.9, rim: 0.5, ring: 0.7, ringAlpha: 0.85, stars: false }, SKY_SEED);
	const sc = t.s;
	const R = LENS.reach * sc;
	// where each corner of each dot in the lens's square looks, in patch dots
	const x0 = Math.max(0, Math.floor(hole.x - R));
	const y0 = Math.max(0, Math.floor(hole.y - R));
	const x1 = Math.min(VIEW.w, Math.ceil(hole.x + R));
	const y1 = Math.min(VIEW.h, Math.ceil(hole.y + R));
	const lw = x1 - x0;
	const lh = y1 - y0;
	const look = (px: number, py: number): [number, number] | null => {
		const X = (px - hole.x) / sc;
		const Y = (py - hole.y) / sc;
		const b = Math.hypot(X, Y);
		if (b <= B_C) return null;
		const src = (lensSource(b, bendOf(b), LENS.thetaE, LENS.reach) / b) * sc;
		return [hole.x + X * src, hole.y + Y * src];
	};
	const corner = new Float32Array((lw + 1) * (lh + 1) * 2).fill(NaN);
	for (let j = 0; j <= lh; j++)
		for (let i = 0; i <= lw; i++) {
			const p = look(x0 + i, y0 + j);
			if (p) corner.set(p, (j * (lw + 1) + i) * 2);
		}
	// each dot: where its centre looks and how much the bending stretches the sky there (from its corners' quad); a dot
	// that sees a wide patch of sky (shrunk, close to the shadow) looks at its corners too and shows the brightest
	type Spot = { o: number; pts: number[]; boost: number };
	const spots: Spot[] = [];
	for (let j = 0; j < lh; j++)
		for (let i = 0; i < lw; i++) {
			const centre = look(x0 + i + 0.5, y0 + j + 0.5);
			if (!centre) continue;
			const q: number[] = [];
			for (const [di, dj] of [
				[0, 0],
				[1, 0],
				[1, 1],
				[0, 1]
			]) {
				const k = ((j + dj) * (lw + 1) + i + di) * 2;
				if (Number.isNaN(corner[k])) continue;
				q.push(corner[k], corner[k + 1]);
			}
			let area = 1;
			if (q.length === 8) {
				area = 0;
				for (let k = 0; k < 4; k++) {
					const a = k * 2;
					const b = ((k + 1) % 4) * 2;
					area += q[a] * q[b + 1] - q[b] * q[a + 1];
				}
				area = Math.abs(area) / 2;
			}
			const mu = 1 / Math.max(area, 1e-3);
			// past the lens's reach a dot sees its own sky
			if (Math.hypot(centre[0] - x0 - i - 0.5, centre[1] - y0 - j - 0.5) < 0.3) continue;
			spots.push({ o: ((y0 + j) * VIEW.w + x0 + i) * 4, pts: area > 1.5 ? [...centre, ...q] : centre, boost: Math.min(0.35, 0.08 * Math.max(0, mu - 1.5)) });
		}
	const behind = new Uint8ClampedArray(VIEW.w * VIEW.h * 4);
	const wrap = (v: number, n: number) => ((Math.floor(v) % n) + n) % n;
	return {
		scene: s,
		render(ms, out) {
			const sh = shifts(s, ms);
			behind.set(s.far);
			layStrip(s, 0, sh[0], behind);
			out.set(behind);
			for (const sp of spots) {
				let best = -1;
				let bo = 0;
				for (let k = 0; k < sp.pts.length; k += 2) {
					const o = (wrap(sp.pts[k + 1], VIEW.h) * VIEW.w + wrap(sp.pts[k], VIEW.w)) * 4;
					const lum = Math.abs(behind[o] - c.ground[0]) + Math.abs(behind[o + 1] - c.ground[1]) + Math.abs(behind[o + 2] - c.ground[2]);
					if (lum > best) {
						best = lum;
						bo = o;
					}
				}
				out[sp.o] = behind[bo];
				out[sp.o + 1] = behind[bo + 1];
				out[sp.o + 2] = behind[bo + 2];
				if (best > 12 && sp.boost) lay(out, sp.o, c.ink[0], c.ink[1], c.ink[2], sp.boost);
			}
			L.paint(ms);
			layLayer(L, out);
			layStrip(s, 1, sh[1], out);
		}
	};
}
