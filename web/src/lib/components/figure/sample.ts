/**
 * Turning figure maths into pixels: the window → pixel mapping, adaptive curve sampling (dense only where a curve
 * bends, broken where it is undefined or jumps across an asymptote like tan or 1/x), dithered-area outlines, and
 * nice axis ticks. Everything works in the figure's own CSS pixels, so a 1px stroke is a hairline.
 */

/** The data window drawn into a `w` × `h` pixel box. */
export type View = { x0: number; x1: number; y0: number; y1: number; w: number; h: number };

export const px = (v: View, x: number) => ((x - v.x0) / (v.x1 - v.x0)) * v.w;
export const py = (v: View, y: number) => ((v.y1 - y) / (v.y1 - v.y0)) * v.h;
export const dataX = (v: View, p: number) => v.x0 + (p / v.w) * (v.x1 - v.x0);

/** A curve in pixels: runs of x, y pairs, broken where it is undefined or jumps. */
export type Runs = number[][];

/** How far (px) the midpoint may sit off the chord before a segment is split. */
const TOL = 0.3;
const DEPTH = 10;
/** Evaluations one curve may spend; past it, segments stop splitting. */
const BUDGET = 6000;

/**
 * Samples y = f(x) over [a, b]. Starts every ~6px and halves a segment while its midpoint strays from the chord,
 * while one end is defined and the other not (to find the edge), up to a depth; a jump taller than the box between
 * two neighbours that close is an asymptote, so the curve breaks there.
 */
export function sampleFunction(f: (x: number) => number, a: number, b: number, v: View): Runs {
	const Y = (x: number) => py(v, f(x));
	const span = Math.abs(px(v, b) - px(v, a));
	const n = Math.max(8, Math.min(400, Math.ceil(span / 6)));
	const runs: Runs = [];
	let run: number[] = [];
	let budget = BUDGET;
	const lo = -v.h * 3;
	const hi = v.h * 4;
	const end = () => {
		if (run.length >= 4) runs.push(run);
		run = [];
	};
	const emit = (x: number, y: number) => {
		if (!Number.isFinite(y)) return end();
		run.push(px(v, x), Math.min(hi, Math.max(lo, y)));
	};
	const above = (...ys: number[]) => ys.every((y) => y < 0);
	const below = (...ys: number[]) => ys.every((y) => y > v.h);
	const refine = (xl: number, yl: number, xr: number, yr: number, depth: number) => {
		const xm = (xl + xr) / 2;
		const ym = Y(xm);
		budget--;
		const fl = Number.isFinite(yl);
		const fm = Number.isFinite(ym);
		const fr = Number.isFinite(yr);
		let split = false;
		if (depth < DEPTH && budget > 0) {
			if (fl !== fm || fm !== fr) split = true;
			// off the box on one side all along: no need to trace it closely
			else if (fl && !above(yl, ym, yr) && !below(yl, ym, yr)) split = Math.abs(ym - (yl + yr) / 2) > TOL;
		}
		if (split) {
			refine(xl, yl, xm, ym, depth + 1);
			refine(xm, ym, xr, yr, depth + 1);
			return;
		}
		// at the bottom, neighbours this close on opposite sides of the box are a pole (tan, 1/x), not a slope
		if (fl && fr && depth >= DEPTH && ((yl < 0 && yr > v.h) || (yl > v.h && yr < 0))) {
			end();
			emit(xr, yr);
			return;
		}
		emit(xm, ym);
		emit(xr, yr);
	};
	let xl = a;
	let yl = Y(a);
	emit(xl, yl);
	for (let i = 1; i <= n; i++) {
		const xr = a + ((b - a) * i) / n;
		const yr = Y(xr);
		refine(xl, yl, xr, yr, 0);
		xl = xr;
		yl = yr;
	}
	end();
	return runs;
}

/** Samples (x(t), y(t)) for t in [a, b], splitting where the midpoint strays from the chord. */
export function sampleParametric(fx: (t: number) => number, fy: (t: number) => number, a: number, b: number, v: View): Runs {
	const P = (t: number): [number, number] => [px(v, fx(t)), py(v, fy(t))];
	const runs: Runs = [];
	let run: number[] = [];
	let budget = BUDGET;
	const big = Math.max(v.w, v.h);
	const end = () => {
		if (run.length >= 4) runs.push(run);
		run = [];
	};
	const ok = (p: [number, number]) => Number.isFinite(p[0]) && Number.isFinite(p[1]);
	const emit = (p: [number, number]) => {
		if (!ok(p)) return end();
		run.push(Math.min(big * 4, Math.max(-big * 3, p[0])), Math.min(big * 4, Math.max(-big * 3, p[1])));
	};
	const refine = (tl: number, pl: [number, number], tr: number, pr: [number, number], depth: number) => {
		const tm = (tl + tr) / 2;
		const pm = P(tm);
		budget--;
		let split = false;
		if (depth < 9 && budget > 0) {
			if (ok(pl) !== ok(pm) || ok(pm) !== ok(pr)) split = true;
			else if (ok(pm)) {
				const dev = Math.hypot(pm[0] - (pl[0] + pr[0]) / 2, pm[1] - (pl[1] + pr[1]) / 2);
				split = dev > TOL;
			}
		}
		if (split) {
			refine(tl, pl, tm, pm, depth + 1);
			refine(tm, pm, tr, pr, depth + 1);
			return;
		}
		if (ok(pl) && ok(pr) && depth >= 9 && Math.hypot(pr[0] - pl[0], pr[1] - pl[1]) > big) {
			end();
			emit(pr);
			return;
		}
		emit(pm);
		emit(pr);
	};
	const n = 96;
	let tl = a;
	let pl = P(a);
	emit(pl);
	for (let i = 1; i <= n; i++) {
		const tr = a + ((b - a) * i) / n;
		const pr = P(tr);
		refine(tl, pl, tr, pr, 0);
		tl = tr;
		pl = pr;
	}
	end();
	return runs;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** An SVG path through the runs. */
export function pathOf(runs: Runs): string {
	let d = '';
	for (const run of runs) {
		for (let i = 0; i < run.length; i += 2) d += `${i ? 'L' : 'M'}${r1(run[i])} ${r1(run[i + 1])}`;
	}
	return d;
}

/**
 * The region between `top` and `bottom` over [a, b] as closed SVG subpaths, sampled every 2px; where either side is
 * undefined the region breaks.
 */
export function regionPath(top: (x: number) => number, bottom: (x: number) => number, a: number, b: number, v: View): string {
	if (a > b) [a, b] = [b, a];
	const n = Math.max(2, Math.min(1000, Math.ceil(Math.abs(px(v, b) - px(v, a)) / 2)));
	const clamp = (y: number) => Math.min(v.h * 4, Math.max(-v.h * 3, y));
	let d = '';
	let up: number[] = [];
	let down: number[] = [];
	const flush = () => {
		if (up.length >= 4) {
			for (let i = 0; i < up.length; i += 2) d += `${i ? 'L' : 'M'}${r1(up[i])} ${r1(up[i + 1])}`;
			for (let i = down.length - 2; i >= 0; i -= 2) d += `L${r1(down[i])} ${r1(down[i + 1])}`;
			d += 'Z';
		}
		up = [];
		down = [];
	};
	for (let i = 0; i <= n; i++) {
		const x = a + ((b - a) * i) / n;
		const t = top(x);
		const u = bottom(x);
		if (!Number.isFinite(t) || !Number.isFinite(u)) {
			flush();
			continue;
		}
		const X = px(v, x);
		up.push(X, clamp(py(v, t)));
		down.push(X, clamp(py(v, u)));
	}
	flush();
	return d;
}

/** Tick positions every 1, 2 or 5 × 10^k, about one per `gap` pixels. */
export function ticks(lo: number, hi: number, pixels: number, gap = 64): { step: number; values: number[] } {
	const span = hi - lo;
	if (!(span > 0) || !(pixels > 0)) return { step: 1, values: [] };
	const raw = span / Math.max(1, pixels / gap);
	const mag = Math.pow(10, Math.floor(Math.log10(raw)));
	const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
	const values: number[] = [];
	for (let k = Math.ceil(lo / step - 1e-9); k * step <= hi + step * 1e-9; k++) values.push(k * step);
	return { step, values };
}

/** A tick label: as many decimals as the step needs, never `-0`. */
export function tickLabel(v: number, step: number): string {
	const decimals = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
	const s = v.toFixed(Math.min(6, decimals));
	return /^-0(\.0*)?$/.test(s) ? s.slice(1) : s.replace('-', '−');
}
