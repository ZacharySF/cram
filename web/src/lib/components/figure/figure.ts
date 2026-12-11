/**
 * A ```figure block from JSON to things to draw. `load` reads and checks the spec (the same rules the server checks
 * tool calls with, crates/cram-core/src/figure.rs, so a figure that passed there draws here) and compiles every
 * expression; `fit` picks the window once, at the sliders' starting values; `draw` turns the figure into pixel
 * primitives for the current slider values, cheap enough to run on every slider frame.
 */

import type { Figure, FigureColor, FigureEnds, FigureExpr, FigureSlider } from '#lib/api/bindings.ts';
import { parse, ExprError, FUNCTIONS, CONSTANTS, type Compiled } from './expr.ts';
import { dataX, pathOf, px, py, regionPath, sampleFunction, sampleParametric, type View } from './sample.ts';

/** A value of the sliders: an expression's variables after `x` / `t`. */
type Num = (s: ArrayLike<number>) => number;
/** A curve: x (or t) then the sliders. */
type Curve = (x: number, s: ArrayLike<number>) => number;
type P = [Num, Num];

export type Shape =
	| { type: 'function'; f: Curve; domain: [Num, Num] | null; dots: { x: Num; open: boolean }[] }
	| { type: 'parametric'; x: Curve; y: Curve; t: [Num, Num] }
	| { type: 'point'; at: P; open: boolean }
	| { type: 'vline'; x: Num }
	| { type: 'hline'; y: Num }
	| { type: 'vector'; to: P; from: P | null }
	| { type: 'segment'; from: P; to: P }
	| { type: 'line'; through: [P, P] }
	| { type: 'polygon'; points: P[] }
	| { type: 'circle'; center: P; r: Num }
	| { type: 'area'; top: Curve; bottom: Curve | null; from: Num; to: Num }
	| { type: 'tangent'; f: Curve; at: Num }
	| { type: 'secant'; f: Curve; at: [Num, Num] }
	| { type: 'text'; at: P; text: string }
	| { type: 'angle'; at: P; from: P; to: P };

/** `alt`: the item in words, for the figure's accessible description. */
export type Item = { shape: Shape; label: string; color: FigureColor; dashed: boolean; alt: string };
export type Mark = { at: Num; open: boolean; label: string; color: FigureColor };
export type Interval = { from: Num | null; to: Num | null; ends: FigureEnds; label: string; color: FigureColor };
export type Slider = { name: string; label: string; min: number; max: number; step: number; value: number };

export type Model = {
	kind: 'plot' | 'numberline';
	title: string;
	caption: string;
	x: [Num, Num] | null;
	y: [Num, Num] | null;
	grid: boolean;
	axes: boolean;
	aspect: number | null;
	items: Item[];
	points: Mark[];
	intervals: Interval[];
	sliders: Slider[];
	/** has vectors, circles, polygons or angles: drawn with equal scales */
	geometry: boolean;
};

/** in turn for items without a colour: a1 and a3 first, the most apart in every palette */
const SWEEP: FigureColor[] = ['a1', 'a3', 'a2', 'accent'];
const COLORS: FigureColor[] = ['a1', 'a2', 'a3', 'accent', 'ink', 'muted'];
const TYPES: Record<string, string[]> = {
	function: ['fn', 'domain', 'open', 'closed'],
	parametric: ['x', 'y', 't'],
	point: ['at', 'open'],
	vline: ['x'],
	hline: ['y'],
	vector: ['to', 'from'],
	segment: ['from', 'to'],
	line: ['through'],
	polygon: ['points'],
	circle: ['center', 'r'],
	area: ['under', 'between', 'from', 'to'],
	tangent: ['fn', 'at'],
	secant: ['fn', 'at'],
	text: ['at', 'text'],
	angle: ['at', 'from', 'to']
};
const COMMON = ['type', 'label', 'color', 'dashed'];
const TOP = ['kind', 'title', 'caption', 'x', 'y', 'grid', 'axes', 'aspect', 'items', 'points', 'intervals', 'sliders'];

const fail = (msg: string): never => {
	throw new Error(msg);
};

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

function known(o: Obj, fields: string[], what: string) {
	for (const k of Object.keys(o)) if (!fields.includes(k)) fail(`unknown field \`${k}\`; ${what} takes ${fields.filter((f) => f !== 'type').join(', ')}`);
}

/**
 * Where a dot at `x` sits on a curve: its value there, or, where it is undefined (a hole like (x^2-4)/(x-2) at 2, a
 * domain end), its limit from inside [lo, hi]. `null` at a pole or a jump: no one place for the dot. The server's
 * `dot_y` does the same.
 */
export function dotY(f: (x: number) => number, x: number, [lo, hi]: [number, number]): number | null {
	const y = f(x);
	if (Number.isFinite(y)) return y;
	const near = (a: number, b: number) => Math.abs(a - b) <= 1e-3 * Math.max(Math.abs(a), 1);
	const h = 1e-6 * Math.max(Math.abs(x), 1);
	// a one-sided limit: two steps in, settled on one value
	const side = (d: number) => {
		if (!(x + 2 * d >= lo && x + 2 * d <= hi)) return null;
		const a = f(x + d);
		const b = f(x + 2 * d);
		return Number.isFinite(a) && Number.isFinite(b) && near(a, b) ? a : null;
	};
	const l = side(-h);
	const r = side(h);
	if (l !== null && r !== null) return near(l, r) ? (l + r) / 2 : null;
	return l ?? r;
}

/** Expressions over the sliders (and `x` or `t` for curves). */
class Scope {
	readonly names: string[];
	readonly vals: number[];
	constructor(names: string[], vals: number[]) {
		this.names = names;
		this.vals = vals;
	}

	compile(field: string, src: string, vars: string[]): Compiled {
		try {
			return parse(src, [...vars, ...this.names]);
		} catch (e) {
			if (e instanceof ExprError) fail(`\`${field}\` = "${src}": ${e.message}`);
			throw e;
		}
	}

	/** A coordinate: a number or an expression of the sliders, finite at their starting values. */
	num(field: string, v: unknown): Num {
		let f: Num;
		if (typeof v === 'number') {
			const n = v;
			f = () => n;
		} else if (typeof v === 'string') f = this.compile(field, v, []);
		else return fail(`\`${field}\` must be a number or an expression`);
		const at = f(this.vals);
		if (!Number.isFinite(at)) fail(`\`${field}\` = ${JSON.stringify(v)} is not a finite number`);
		return f;
	}

	point(field: string, v: unknown): P {
		if (!Array.isArray(v) || v.length !== 2) return fail(`\`${field}\` must be a point [x, y]`);
		return [this.num(`${field}[0]`, v[0]), this.num(`${field}[1]`, v[1])];
	}

	curve(field: string, v: unknown, x: string): Curve {
		if (typeof v !== 'string') return fail(`\`${field}\` must be an expression in ${x}, like "x^2"`);
		const f = this.compile(field, v, [x]);
		const buf = new Float64Array(this.names.length + 1);
		return (xv, s) => {
			buf[0] = xv;
			for (let i = 0; i < s.length; i++) buf[i + 1] = s[i];
			return f(buf);
		};
	}

	range(field: string, v: unknown): [Num, Num] {
		const [a, b] = this.point(field, v);
		if (!(a(this.vals) < b(this.vals))) fail(`\`${field}\` must be [min, max] with min < max`);
		return [a, b];
	}
}

function str(v: unknown, field: string): string {
	if (v === undefined || v === null) return '';
	if (typeof v !== 'string') fail(`\`${field}\` must be text`);
	return v as string;
}

function color(v: unknown, fallback: FigureColor): FigureColor {
	if (v === undefined || v === null) return fallback;
	if (!COLORS.includes(v as FigureColor)) fail(`\`color\` must be one of ${COLORS.join(', ')}, not ${JSON.stringify(v)}`);
	return v as FigureColor;
}

function sliders(v: unknown): Slider[] {
	if (v === undefined || v === null) return [];
	if (!Array.isArray(v)) return fail('`sliders` must be a list');
	if (v.length > 6) fail('at most 6 sliders');
	const out: Slider[] = [];
	v.forEach((raw: unknown, i) => {
		if (!isObj(raw)) fail(`slider ${i + 1} must be an object {name, min, max}`);
		const s = raw as FigureSlider;
		const at = `slider ${i + 1} \`${String(s.name)}\``;
		known(raw as Obj, ['name', 'min', 'max', 'step', 'value', 'label'], 'a slider');
		if (typeof s.name !== 'string' || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(s.name)) fail(`${at}: a name is letters, digits and _ starting with a letter (like h, c, a1)`);
		if ([...FUNCTIONS, ...CONSTANTS, 'x', 't'].includes(s.name)) fail(`${at}: \`${s.name}\` is taken (functions, pi, e, x and t); pick another name`);
		if (out.some((o) => o.name === s.name)) fail(`${at}: two sliders are called \`${s.name}\``);
		if (!(typeof s.min === 'number' && typeof s.max === 'number' && s.min < s.max)) fail(`${at}: needs min < max`);
		const step = s.step ?? (s.max - s.min) / 100;
		if (!(step > 0)) fail(`${at}: \`step\` must be positive`);
		const value = s.value ?? s.min;
		if (!(value >= s.min && value <= s.max)) fail(`${at}: \`value\` ${value} is outside [${s.min}, ${s.max}]`);
		out.push({ name: s.name, label: str(s.label, 'label') || `$${s.name}$`, min: s.min, max: s.max, step, value });
	});
	return out;
}

function item(raw: unknown, scope: Scope, next: () => FigureColor): Item {
	if (!isObj(raw)) return fail('an item is an object like {"type": "function", "fn": "x^2"}');
	const type = raw.type;
	if (typeof type !== 'string') return fail(`every item needs a \`type\`: one of ${Object.keys(TYPES).join(', ')}`);
	const fields = TYPES[type];
	if (!fields) return fail(`unknown type \`${type}\`; types are ${Object.keys(TYPES).join(', ')}`);
	known(raw, [...fields, ...COMMON], `\`${type}\``);
	const optional = ['domain', 'open', 'closed', 'from', 'under', 'between'];
	for (const f of fields) if (raw[f] === undefined && !optional.includes(f)) fail(`missing field \`${f}\``);
	if (type === 'segment' && raw.from === undefined) fail('missing field `from`');
	if (type === 'area' && raw.from === undefined) fail('missing field `from`');
	if (type === 'angle' && raw.from === undefined) fail('missing field `from`');
	let shape: Shape;
	const c = raw;
	switch (type) {
		case 'function': {
			const f = scope.curve('fn', c.fn, 'x');
			const domain = c.domain == null ? null : scope.range('domain', c.domain);
			// a dot may sit off the window, but not off the curve's own domain
			const bounds: [number, number] = domain ? [domain[0](scope.vals), domain[1](scope.vals)] : [-Infinity, Infinity];
			const dots: { x: Num; open: boolean }[] = [];
			for (const name of ['open', 'closed'] as const) {
				const list = c[name];
				if (list == null) continue;
				if (!Array.isArray(list)) fail(`\`${name}\` must be a list of x values, like [3]`);
				(list as unknown[]).forEach((raw, i) => {
					const field = `${name}[${i}]`;
					const x = scope.num(field, raw);
					const xv = x(scope.vals);
					if (!(xv >= bounds[0] && xv <= bounds[1])) fail(`\`${field}\` x = ${xv} is outside the domain [${bounds[0]}, ${bounds[1]}]`);
					if (dotY((u) => f(u, scope.vals), xv, bounds) === null)
						fail(`\`${field}\` x = ${xv}: \`fn\` = "${c.fn}" has no value there, and no limit to put a dot at`);
					dots.push({ x, open: name === 'open' });
				});
			}
			shape = { type, f, domain, dots };
			break;
		}
		case 'parametric':
			shape = { type, x: scope.curve('x', c.x, 't'), y: scope.curve('y', c.y, 't'), t: scope.range('t', c.t) };
			break;
		case 'point':
			if (c.open != null && typeof c.open !== 'boolean') fail('`open` is true or false');
			shape = { type, at: scope.point('at', c.at), open: c.open === true };
			break;
		case 'vline':
			shape = { type, x: scope.num('x', c.x) };
			break;
		case 'hline':
			shape = { type, y: scope.num('y', c.y) };
			break;
		case 'vector':
			shape = { type, to: scope.point('to', c.to), from: c.from == null ? null : scope.point('from', c.from) };
			break;
		case 'segment':
			shape = { type, from: scope.point('from', c.from), to: scope.point('to', c.to) };
			break;
		case 'line': {
			if (!Array.isArray(c.through) || c.through.length !== 2) return fail('`through` must be two points [[x1, y1], [x2, y2]]');
			shape = { type, through: [scope.point('through[0]', c.through[0]), scope.point('through[1]', c.through[1])] };
			break;
		}
		case 'polygon': {
			if (!Array.isArray(c.points) || c.points.length < 3 || c.points.length > 200) return fail('`points` needs 3 to 200 points');
			shape = { type, points: c.points.map((p: unknown, i: number) => scope.point(`points[${i}]`, p)) };
			break;
		}
		case 'circle': {
			const r = scope.num('r', c.r);
			if (!(r(scope.vals) > 0)) fail('`r` must be positive');
			shape = { type, center: scope.point('center', c.center), r };
			break;
		}
		case 'area': {
			const from = scope.num('from', c.from);
			const to = scope.num('to', c.to);
			if (c.under != null && c.between == null) shape = { type, top: scope.curve('under', c.under, 'x'), bottom: null, from, to };
			else if (c.under == null && Array.isArray(c.between) && c.between.length === 2)
				shape = { type, top: scope.curve('between[0]', c.between[0], 'x'), bottom: scope.curve('between[1]', c.between[1], 'x'), from, to };
			else return fail('give exactly one of `under` (a function) or `between` ([top, bottom])');
			break;
		}
		case 'tangent':
			shape = { type, f: scope.curve('fn', c.fn, 'x'), at: scope.num('at', c.at) };
			break;
		case 'secant': {
			if (!Array.isArray(c.at) || c.at.length !== 2) return fail('`at` must be two x values [a, b]');
			shape = { type, f: scope.curve('fn', c.fn, 'x'), at: [scope.num('at[0]', c.at[0]), scope.num('at[1]', c.at[1])] };
			break;
		}
		case 'text':
			shape = { type, at: scope.point('at', c.at), text: str(c.text, 'text') };
			break;
		default:
			shape = { type: 'angle', at: scope.point('at', c.at), from: scope.point('from', c.from), to: scope.point('to', c.to) };
	}
	const inkish = shape.type === 'point' || shape.type === 'text';
	const quiet = shape.type === 'angle' || shape.type === 'vline' || shape.type === 'hline';
	const fallback: FigureColor = inkish ? 'ink' : quiet ? 'muted' : next();
	const label = str(c.label, 'label');
	const what =
		typeof c.fn === 'string'
			? `${type} y = ${c.fn}`
			: typeof c.under === 'string'
				? `area under y = ${c.under}`
				: type === 'vline'
					? `line x = ${c.x}`
					: type === 'hline'
						? `line y = ${c.y}`
						: type;
	const alt = label ? `${what}, ${label.replace(/\$/g, '')}` : what;
	return { shape, label, color: color(c.color, fallback), dashed: c.dashed === true, alt };
}

/** Reads a ```figure block's JSON. Throws an `Error` whose message says what is wrong and where. */
export function load(src: string): Model {
	let raw: unknown;
	try {
		raw = JSON.parse(src);
	} catch (e) {
		return fail(`not valid JSON: ${(e as Error).message}`);
	}
	if (!isObj(raw)) return fail('a figure is one JSON object, like {"items": [{"type": "function", "fn": "x^2"}]}');
	const spec = raw as Figure & Obj;
	known(spec, TOP, 'a figure');
	const kind = spec.kind ?? 'plot';
	if (kind !== 'plot' && kind !== 'numberline') fail('`kind` is "plot" or "numberline"');
	const sl = sliders(spec.sliders);
	const scope = new Scope(
		sl.map((s) => s.name),
		sl.map((s) => s.value)
	);
	let turn = 0;
	const next = () => SWEEP[turn++ % SWEEP.length];
	const items: Item[] = [];
	const rawItems = spec.items ?? [];
	if (!Array.isArray(rawItems)) fail('`items` must be a list');
	if (rawItems.length > 60) fail('at most 60 items');
	rawItems.forEach((r: unknown, i: number) => {
		try {
			items.push(item(r, scope, next));
		} catch (e) {
			const t = isObj(r) && typeof r.type === 'string' ? ` \`${r.type}\`` : '';
			fail(`item ${i + 1}${t}: ${(e as Error).message}`);
		}
	});
	const list = (v: unknown, what: string): unknown[] => {
		if (v == null) return [];
		if (!Array.isArray(v)) return fail(`\`${what}\` must be a list`);
		return v;
	};
	const points: Mark[] = list(spec.points, 'points').map((p, i) => {
		if (!isObj(p)) return fail(`point ${i + 1} must be an object {at}`);
		known(p, ['at', 'open', 'label', 'color'], 'a point');
		return { at: scope.num(`point ${i + 1} at`, p.at), open: p.open === true, label: str(p.label, 'label'), color: color(p.color, 'ink') };
	});
	const intervals: Interval[] = list(spec.intervals, 'intervals').map((p, i) => {
		if (!isObj(p)) return fail(`interval ${i + 1} must be an object {from, to, ends}`);
		known(p, ['from', 'to', 'ends', 'label', 'color'], 'an interval');
		const ends = (p.ends ?? '[]') as FigureEnds;
		if (!['[]', '[)', '(]', '()'].includes(ends)) fail(`interval ${i + 1}: \`ends\` is one of "[]", "[)", "(]", "()"`);
		return {
			from: p.from == null ? null : scope.num(`interval ${i + 1} from`, p.from),
			to: p.to == null ? null : scope.num(`interval ${i + 1} to`, p.to),
			ends,
			label: str(p.label, 'label'),
			color: color(p.color, next())
		};
	});
	if (kind === 'numberline') {
		if (items.length) fail('a number line draws `points` and `intervals`, not `items`');
		if (!points.length && !intervals.length) fail('a number line needs `points` or `intervals`');
	} else {
		if (points.length || intervals.length) fail('`points` and `intervals` belong to a number line ("kind": "numberline")');
		if (!items.length) fail('a figure needs at least one item in `items`');
	}
	const aspect = spec.aspect ?? null;
	if (aspect !== null && !(typeof aspect === 'number' && aspect >= 0.2 && aspect <= 5)) fail('`aspect` (width over height) must be between 0.2 and 5');
	return {
		kind,
		title: str(spec.title, 'title'),
		caption: str(spec.caption, 'caption'),
		x: spec.x == null ? null : scope.range('x', spec.x as FigureExpr[]),
		y: spec.y == null ? null : scope.range('y', spec.y as FigureExpr[]),
		grid: spec.grid === true,
		axes: spec.axes !== false,
		aspect,
		items,
		points,
		intervals,
		sliders: sl,
		geometry: items.some((it) => ['vector', 'circle', 'polygon', 'angle'].includes(it.shape.type))
	};
}

// ───────────────────────────── the window ─────────────────────────────

export type Frame = { x0: number; x1: number; y0: number; y1: number; aspect: number };

/** Every point an item pins down, for fitting the window. */
function anchors(it: Item, s: ArrayLike<number>): [number, number][] {
	const sh = it.shape;
	const p = (q: P): [number, number] => [q[0](s), q[1](s)];
	switch (sh.type) {
		case 'point':
		case 'text':
			return [p(sh.at)];
		case 'vline':
			return [[sh.x(s), NaN]];
		case 'hline':
			return [[NaN, sh.y(s)]];
		case 'vector':
			return [p(sh.to), sh.from ? p(sh.from) : [0, 0]];
		case 'segment':
			return [p(sh.from), p(sh.to)];
		case 'line':
			return [p(sh.through[0]), p(sh.through[1])];
		case 'polygon':
			return sh.points.map(p);
		case 'angle':
			return [p(sh.at), p(sh.from), p(sh.to)];
		case 'circle': {
			const [cx, cy] = p(sh.center);
			const r = sh.r(s);
			return [
				[cx - r, cy - r],
				[cx + r, cy + r]
			];
		}
		case 'tangent':
			return [[sh.at(s), sh.f(sh.at(s), s)]];
		case 'secant':
			return sh.at.map((a) => [a(s), sh.f(a(s), s)] as [number, number]);
		case 'area':
			return [
				[sh.from(s), 0],
				[sh.to(s), 0]
			];
		case 'function':
			return sh.domain ? [[sh.domain[0](s), NaN] as [number, number], [sh.domain[1](s), NaN]] : [];
		case 'parametric': {
			const out: [number, number][] = [];
			const [a, b] = [sh.t[0](s), sh.t[1](s)];
			for (let i = 0; i <= 64; i++) {
				const t = a + ((b - a) * i) / 64;
				out.push([sh.x(t, s), sh.y(t, s)]);
			}
			return out;
		}
	}
}

/** [lo, hi] padded, reaching to 0 when 0 is near, never empty. */
function span(vals: number[], fallback: [number, number]): [number, number] {
	const v = vals.filter(Number.isFinite);
	if (!v.length) return fallback;
	let lo = Math.min(...v);
	let hi = Math.max(...v);
	const w = hi - lo;
	if (lo > 0 && lo <= Math.max(w, 1) * 0.6) lo = 0;
	if (hi < 0 && -hi <= Math.max(w, 1) * 0.6) hi = 0;
	if (hi - lo < 1e-9) {
		lo -= 1;
		hi += 1;
	}
	const pad = (hi - lo) * 0.08;
	return [lo - pad, hi + pad];
}

/** The window: given ranges as they are, the rest fitted to the items at the sliders' starting values. */
export function fit(m: Model): Frame {
	const s = m.sliders.map((x) => x.value);
	if (m.kind === 'numberline') {
		const xs = [...m.points.map((p) => p.at(s)), ...m.intervals.flatMap((iv) => [iv.from?.(s), iv.to?.(s)].filter((v): v is number => v !== undefined))];
		const [x0, x1] = m.x ? [m.x[0](s), m.x[1](s)] : span(xs, [-5, 5]);
		return { x0, x1, y0: -1, y1: 1, aspect: 6 };
	}
	const pts = m.items.flatMap((it) => anchors(it, s));
	let [x0, x1] = m.x ? [m.x[0](s), m.x[1](s)] : span(pts.map((p) => p[0]), [-5, 5]);
	// only whole curves and lines across: the usual window, widened to any line's place
	if (!m.x && m.items.every((it) => (it.shape.type === 'function' && !it.shape.domain) || it.shape.type === 'vline' || it.shape.type === 'hline')) {
		const xs = pts.map((p) => p[0]).filter(Number.isFinite);
		[x0, x1] = [Math.min(-5, ...xs.map((x) => x - 1)), Math.max(5, ...xs.map((x) => x + 1))];
	}
	let y0: number;
	let y1: number;
	if (m.y) [y0, y1] = [m.y[0](s), m.y[1](s)];
	else {
		// curves count by their middle 90% so an asymptote doesn't flatten everything else
		const ys = pts.map((p) => p[1]);
		const curve: number[] = [];
		for (const it of m.items) {
			const sh = it.shape;
			const f = sh.type === 'function' || sh.type === 'tangent' ? sh.f : sh.type === 'area' ? sh.top : null;
			if (!f || sh.type === 'tangent') continue;
			const [a, b] = sh.type === 'function' && sh.domain ? [sh.domain[0](s), sh.domain[1](s)] : sh.type === 'area' ? [sh.from(s), sh.to(s)] : [x0, x1];
			for (let i = 0; i <= 200; i++) curve.push(f(a + ((b - a) * i) / 200, s));
			if (sh.type === 'area' && sh.bottom) for (let i = 0; i <= 200; i++) curve.push(sh.bottom(a + ((b - a) * i) / 200, s));
		}
		const fin = curve.filter(Number.isFinite).sort((p, q) => p - q);
		if (fin.length) ys.push(fin[Math.floor(fin.length * 0.05)], fin[Math.ceil(fin.length * 0.95) - 1]);
		[y0, y1] = span(ys, [-5, 5]);
	}
	let aspect = m.aspect ?? (m.geometry ? (x1 - x0) / (y1 - y0) : 1.6);
	if (m.geometry && m.aspect === null) {
		// equal scales: a circle is round and a right angle looks right; the shorter side grows to fit
		aspect = Math.min(2, Math.max(0.8, aspect));
		const xs = x1 - x0;
		const ysp = y1 - y0;
		if (xs / ysp < aspect) {
			const grow = (ysp * aspect - xs) / 2;
			x0 -= grow;
			x1 += grow;
		} else {
			const grow = (xs / aspect - ysp) / 2;
			y0 -= grow;
			y1 += grow;
		}
	}
	return { x0, x1, y0, y1, aspect };
}

// ───────────────────────────── drawing ─────────────────────────────

/** Where a label sits against its point: -1 left/above, 0 centred, 1 right/below. */
export type Label = { x: number; y: number; ax: -1 | 0 | 1; ay: -1 | 0 | 1; text: string; color: FigureColor };
export type Prim =
	| { k: 'stroke'; d: string; color: FigureColor; dashed: boolean; width?: number }
	| { k: 'solid'; d: string; color: FigureColor }
	| { k: 'dither'; d: string; color: FigureColor }
	| { k: 'dot'; x: number; y: number; color: FigureColor; open: boolean };
export type Drawing = { prims: Prim[]; labels: Label[] };

const f2 = (n: number) => Math.round(n * 10) / 10;
/** a dot's radius, px */
export const DOT = 3.5;

/** An arrowhead at (x2, y2) pointing away from (x1, y1), and the shaft stopping at its base. */
function arrow(x1: number, y1: number, x2: number, y2: number, size = 9): { shaft: string; head: string } {
	const len = Math.hypot(x2 - x1, y2 - y1);
	if (len < 0.5) return { shaft: '', head: '' };
	const ux = (x2 - x1) / len;
	const uy = (y2 - y1) / len;
	const s = Math.min(size, len * 0.6);
	const bx = x2 - ux * s;
	const by = y2 - uy * s;
	const w = s * 0.42;
	return {
		shaft: `M${f2(x1)} ${f2(y1)}L${f2(bx + ux * 1)} ${f2(by + uy * 1)}`,
		head: `M${f2(x2)} ${f2(y2)}L${f2(bx - uy * w)} ${f2(by + ux * w)}L${f2(bx + uy * w)} ${f2(by - ux * w)}Z`
	};
}

/** The visible stretch of the line through two pixel points, clipped to the box (with a margin). */
function clipLine(ax: number, ay: number, bx: number, by: number, v: View): string {
	const dx = bx - ax;
	const dy = by - ay;
	const m = 4;
	let t0 = -Infinity;
	let t1 = Infinity;
	const edge = (p: number, q: number) => {
		if (Math.abs(p) < 1e-12) return q >= 0;
		const r = q / p;
		if (p < 0) t0 = Math.max(t0, r);
		else t1 = Math.min(t1, r);
		return true;
	};
	if (!(edge(-dx, ax + m) && edge(dx, v.w + m - ax) && edge(-dy, ay + m) && edge(dy, v.h + m - ay)) || t0 > t1) return '';
	return `M${f2(ax + t0 * dx)} ${f2(ay + t0 * dy)}L${f2(ax + t1 * dx)} ${f2(ay + t1 * dy)}`;
}

/** Keeps a label's anchor inside the box. */
const inside = (x: number, y: number, v: View): [number, number] => [Math.min(v.w - 6, Math.max(6, x)), Math.min(v.h - 6, Math.max(6, y))];

/** A label a little off its point; `ax`, `ay` say which side of the anchor the label's box sits on. */
function near(x: number, y: number, text: string, color: FigureColor, v: View, ax: -1 | 0 | 1 = 1, ay: -1 | 0 | 1 = -1): Label {
	const [cx, cy] = inside(x, y, v);
	return { x: cx, y: cy, ax, ay, text, color };
}

/** About the room a label takes, px: KaTeX lays it out later, so this goes by its visible characters (a fraction stands taller). */
function labelBox(l: Label) {
	const w = Math.min(160, 8 + 7 * l.text.replace(/\\[a-zA-Z]+|[$\\{}^_]/g, '').length);
	const h = l.text.includes('\\frac') ? 30 : 20;
	return { x: l.ax === 1 ? l.x : l.ax === -1 ? l.x - w : l.x - w / 2, y: l.ay === 1 ? l.y : l.ay === -1 ? l.y - h : l.y - h / 2, w, h };
}

/** What to draw for the current slider values `s`, in the pixel box `v`. */
export function draw(m: Model, v: View, s: ArrayLike<number>): Drawing {
	const prims: Prim[] = [];
	const labels: Label[] = [];
	const X = (x: number) => px(v, x);
	const Y = (y: number) => py(v, y);
	const P = (q: P): [number, number] => [X(q[0](s)), Y(q[1](s))];
	const ok = (...n: number[]) => n.every(Number.isFinite);
	/** a curve at the current sliders */
	const at = (f: Curve) => (x: number) => f(x, s);
	const fills: Prim[] = [];
	/** dots go on top of every line, so a hollow one stays hollow */
	const dots: Prim[] = [];
	/** every function, undefined off its domain: what a label should not sit on */
	const curves = m.items.flatMap((it) => {
		const sh = it.shape;
		if (sh.type !== 'function') return [];
		const lo = sh.domain ? sh.domain[0](s) : -Infinity;
		const hi = sh.domain ? sh.domain[1](s) : Infinity;
		return [(x: number) => (x >= lo && x <= hi ? sh.f(x, s) : NaN)];
	});
	/** the straight lines across the box, px: the axes and every vline and hline */
	const across = { x: [] as number[], y: [] as number[] };
	if (m.axes && v.x0 < 0 && v.x1 > 0) across.x.push(X(0));
	if (m.axes && v.y0 < 0 && v.y1 > 0) across.y.push(Y(0));
	for (const it of m.items) {
		if (it.shape.type === 'vline') across.x.push(X(it.shape.x(s)));
		if (it.shape.type === 'hline') across.y.push(Y(it.shape.y(s)));
	}
	/**
	 * A label's spot is free when it fits the box and nothing else is in it: no other label, line across or dot, and no
	 * curve (sampled every 3px, and counted when it jumps clean over the spot between two samples).
	 */
	const free = (l: Label) => {
		const b = labelBox(l);
		const [top, bottom] = [b.y, b.y + b.h];
		if (b.x < 0 || b.x + b.w > v.w || top < 0 || bottom > v.h) return false;
		if (across.x.some((x) => x > b.x && x < b.x + b.w) || across.y.some((y) => y > top && y < bottom)) return false;
		for (const o of labels) {
			const c = labelBox(o);
			if (b.x < c.x + c.w && c.x < b.x + b.w && top < c.y + c.h && c.y < bottom) return false;
		}
		for (const d of dots)
			if (d.k === 'dot' && d.x > b.x - DOT && d.x < b.x + b.w + DOT && d.y > top - DOT && d.y < bottom + DOT) return false;
		const n = Math.ceil(b.w / 3);
		for (const c of curves) {
			let prev = NaN;
			for (let i = 0; i <= n; i++) {
				const y = Y(c(dataX(v, b.x + (b.w * i) / n)));
				if (y >= top && y <= bottom) return false;
				if ((prev < top && y > bottom) || (prev > bottom && y < top)) return false;
				prev = y;
			}
		}
		return true;
	};
	/** labels that look for a free spot, once everything else is drawn: each the first free spot, else the first */
	const placing: Label[][] = [];
	for (const it of m.items) {
		const { shape: sh, color, dashed, label } = it;
		switch (sh.type) {
			case 'function': {
				const lo = sh.domain ? sh.domain[0](s) : -Infinity;
				const hi = sh.domain ? sh.domain[1](s) : Infinity;
				for (const d of sh.dots) {
					const x = d.x(s);
					const y = x >= lo && x <= hi ? dotY(at(sh.f), x, [lo, hi]) : null;
					if (y !== null && ok(X(x), Y(y))) dots.push({ k: 'dot', x: X(x), y: Y(y), color, open: d.open });
				}
				const [a, b] = [Math.max(v.x0, lo), Math.min(v.x1, hi)];
				if (!(a < b)) break;
				const runs = sampleFunction(at(sh.f), a, b, v);
				prims.push({ k: 'stroke', d: pathOf(runs), color, dashed, width: 1.75 });
				if (label) {
					// toward the right end of the visible stretch that sits furthest right: above it, to the left or right
					const spots: Label[] = [];
					const pts: [number, number][] = [];
					for (const r of runs) for (let i = 0; i < r.length; i += 2) if (r[i + 1] >= 26 && r[i + 1] <= v.h - 4 && r[i] <= v.w * 0.92) pts.push([r[i], r[i + 1]]);
					pts.sort((p, q) => q[0] - p[0]);
					let last = Infinity;
					for (const [x, y] of pts) {
						if (last - x < 8) continue;
						last = x;
						spots.push(near(x, y - 4, label, color, v, -1, -1), near(x, y - 4, label, color, v, 1, -1));
					}
					if (spots.length) placing.push(spots);
				}
				break;
			}
			case 'parametric': {
				const runs = sampleParametric(at(sh.x), at(sh.y), sh.t[0](s), sh.t[1](s), v);
				prims.push({ k: 'stroke', d: pathOf(runs), color, dashed, width: 1.75 });
				const last = runs.at(-1);
				if (label && last) labels.push(near(last[last.length - 2], last[last.length - 1], label, color, v));
				break;
			}
			case 'point': {
				const [x, y] = P(sh.at);
				if (!ok(x, y)) break;
				dots.push({ k: 'dot', x, y, color, open: sh.open });
				if (label) labels.push(near(x + 6, y - 6, label, color, v));
				break;
			}
			case 'vline': {
				const x = X(sh.x(s));
				if (!ok(x)) break;
				prims.push({ k: 'stroke', d: `M${f2(x)} 0V${f2(v.h)}`, color, dashed, width: 1.25 });
				if (label)
					placing.push([
						near(x + 3, 4, label, color, v, 1, 1),
						near(x - 3, 4, label, color, v, -1, 1),
						near(x + 3, v.h - 4, label, color, v, 1, -1),
						near(x - 3, v.h - 4, label, color, v, -1, -1)
					]);
				break;
			}
			case 'hline': {
				const y = Y(sh.y(s));
				if (!ok(y)) break;
				prims.push({ k: 'stroke', d: `M0 ${f2(y)}H${f2(v.w)}`, color, dashed, width: 1.25 });
				// along the line from its right end, above it then below
				if (label)
					placing.push(
						[1, 0.75, 0.5, 0.25, 0].flatMap((t) => {
							const x = 4 + t * (v.w - 8);
							const ax = t >= 0.5 ? -1 : 1;
							return [near(x, y - 3, label, color, v, ax, -1), near(x, y + 3, label, color, v, ax, 1)];
						})
					);
				break;
			}
			case 'vector': {
				const [x1, y1] = sh.from ? P(sh.from) : [X(0), Y(0)];
				const [x2, y2] = P(sh.to);
				if (!ok(x1, y1, x2, y2)) break;
				const { shaft, head } = arrow(x1, y1, x2, y2);
				if (shaft) prims.push({ k: 'stroke', d: shaft, color, dashed, width: 1.75 }, { k: 'solid', d: head, color });
				if (label) {
					// beside the middle, on the side away from the origin of the plot's attention (left of travel)
					const len = Math.hypot(x2 - x1, y2 - y1) || 1;
					const nx = (y2 - y1) / len;
					const ny = -(x2 - x1) / len;
					const lx = (x1 + x2) / 2 + nx * 10;
					const ly = (y1 + y2) / 2 + ny * 10;
					labels.push(near(lx, ly, label, color, v, nx > 0.3 ? 1 : nx < -0.3 ? -1 : 0, ny > 0.3 ? 1 : ny < -0.3 ? -1 : 0));
				}
				break;
			}
			case 'segment': {
				const [x1, y1] = P(sh.from);
				const [x2, y2] = P(sh.to);
				if (!ok(x1, y1, x2, y2)) break;
				prims.push({ k: 'stroke', d: `M${f2(x1)} ${f2(y1)}L${f2(x2)} ${f2(y2)}`, color, dashed, width: 1.5 });
				if (label) labels.push(near((x1 + x2) / 2, (y1 + y2) / 2 - 6, label, color, v, 0, -1));
				break;
			}
			case 'line': {
				const [ax, ay] = P(sh.through[0]);
				const [bx, by] = P(sh.through[1]);
				if (!ok(ax, ay, bx, by) || (ax === bx && ay === by)) break;
				const d = clipLine(ax, ay, bx, by, v);
				if (d) prims.push({ k: 'stroke', d, color, dashed, width: 1.25 });
				if (label) labels.push(near(bx + 6, by - 6, label, color, v));
				break;
			}
			case 'polygon': {
				const pts = sh.points.map(P);
				if (!pts.every(([x, y]) => ok(x, y))) break;
				const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f2(x)} ${f2(y)}`).join('') + 'Z';
				fills.push({ k: 'dither', d, color });
				prims.push({ k: 'stroke', d, color, dashed, width: 1.5 });
				if (label) {
					const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length;
					const cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
					labels.push(near(cx, cy, label, color, v, 0, 0));
				}
				break;
			}
			case 'circle': {
				const [cx, cy] = P(sh.center);
				const r = sh.r(s);
				const rx = Math.abs(X(r) - X(0));
				const ry = Math.abs(Y(r) - Y(0));
				if (!ok(cx, cy, rx, ry) || r <= 0) break;
				prims.push({ k: 'stroke', d: `M${f2(cx - rx)} ${f2(cy)}a${f2(rx)} ${f2(ry)} 0 1 0 ${f2(2 * rx)} 0a${f2(rx)} ${f2(ry)} 0 1 0 ${f2(-2 * rx)} 0Z`, color, dashed, width: 1.5 });
				if (label) labels.push(near(cx + rx * 0.72 + 4, cy - ry * 0.72 - 4, label, color, v));
				break;
			}
			case 'area': {
				const a = sh.from(s);
				const b = sh.to(s);
				const lo = Math.max(v.x0, Math.min(a, b));
				const hi = Math.min(v.x1, Math.max(a, b));
				if (!(lo < hi)) break;
				const top = at(sh.top);
				const bottom = sh.bottom ? at(sh.bottom) : () => 0;
				const d = regionPath(top, bottom, lo, hi, v);
				if (d) fills.push({ k: 'dither', d, color });
				// the ends of the region, as hairlines
				for (const x of [lo, hi]) {
					const t = top(x);
					const u = bottom(x);
					if (ok(t, u)) prims.push({ k: 'stroke', d: `M${f2(X(x))} ${f2(Y(t))}L${f2(X(x))} ${f2(Y(u))}`, color, dashed: false, width: 1 });
				}
				if (label) {
					const mid = (lo + hi) / 2;
					const t = top(mid);
					const u = bottom(mid);
					if (ok(t, u)) labels.push(near(X(mid), (Y(t) + Y(u)) / 2, label, color, v, 0, 0));
				}
				break;
			}
			case 'tangent': {
				const a = sh.at(s);
				const y = sh.f(a, s);
				const h = 1e-5 * Math.max(1, Math.abs(a));
				const slope = (sh.f(a + h, s) - sh.f(a - h, s)) / (2 * h);
				if (!ok(y, slope)) break;
				const d = clipLine(X(a), Y(y), X(a + 1), Y(y + slope), v);
				if (d) prims.push({ k: 'stroke', d, color, dashed, width: 1.25 });
				prims.push({ k: 'dot', x: X(a), y: Y(y), color, open: false });
				if (label) {
					// along the line, a little to the right of the point, on the side above it
					const step = (v.x1 - v.x0) * 0.16;
					const [lx, ly] = [X(a + step), Y(y + slope * step)];
					labels.push(near(lx, ly + (slope > 0 ? 8 : -8), label, color, v, 1, slope > 0 ? 1 : -1));
				}
				break;
			}
			case 'secant': {
				const [a, b] = [sh.at[0](s), sh.at[1](s)];
				const [ya, yb] = [sh.f(a, s), sh.f(b, s)];
				if (!ok(ya, yb)) break;
				if (Math.abs(b - a) > 1e-12) {
					const d = clipLine(X(a), Y(ya), X(b), Y(yb), v);
					if (d) prims.push({ k: 'stroke', d, color, dashed, width: 1.25 });
				}
				prims.push({ k: 'dot', x: X(a), y: Y(ya), color, open: false }, { k: 'dot', x: X(b), y: Y(yb), color, open: false });
				if (label) labels.push(near(X(b) + 6, Y(yb) + 6, label, color, v, 1, 1));
				break;
			}
			case 'text': {
				const [x, y] = P(sh.at);
				if (ok(x, y) && sh.text) labels.push(near(x, y, sh.text, color, v, 0, 0));
				break;
			}
			case 'angle': {
				const [vx, vy] = P(sh.at);
				const [ax, ay] = P(sh.from);
				const [bx, by] = P(sh.to);
				if (!ok(vx, vy, ax, ay, bx, by)) break;
				const t1 = Math.atan2(ay - vy, ax - vx);
				let t2 = Math.atan2(by - vy, bx - vx);
				let sweep = t2 - t1;
				while (sweep <= -Math.PI) sweep += 2 * Math.PI;
				while (sweep > Math.PI) sweep -= 2 * Math.PI;
				t2 = t1 + sweep;
				const r = Math.min(18, Math.hypot(ax - vx, ay - vy) * 0.4, Math.hypot(bx - vx, by - vy) * 0.4);
				const pt = (t: number, rr = r): [number, number] => [vx + rr * Math.cos(t), vy + rr * Math.sin(t)];
				let d: string;
				if (Math.abs(Math.abs(sweep) - Math.PI / 2) < 0.01) {
					// a right angle: the little square
					const q = r * 0.7;
					const [p1x, p1y] = pt(t1, q);
					const [p2x, p2y] = pt(t2, q);
					d = `M${f2(p1x)} ${f2(p1y)}L${f2(p1x + p2x - vx)} ${f2(p1y + p2y - vy)}L${f2(p2x)} ${f2(p2y)}`;
				} else {
					const [p1x, p1y] = pt(t1);
					const [p2x, p2y] = pt(t2);
					d = `M${f2(p1x)} ${f2(p1y)}A${f2(r)} ${f2(r)} 0 0 ${sweep > 0 ? 1 : 0} ${f2(p2x)} ${f2(p2y)}`;
				}
				prims.push({ k: 'stroke', d, color, dashed, width: 1.25 });
				if (label) {
					const [lx, ly] = pt(t1 + sweep / 2, r + 12);
					labels.push(near(lx, ly, label, color, v, 0, 0));
				}
				break;
			}
		}
	}
	for (const spots of placing) labels.push(spots.find(free) ?? spots[0]);
	return { prims: [...fills, ...prims, ...dots], labels };
}

/** A number line: intervals as bars along the axis, their ends and the points as open or closed dots. */
export function drawLine(m: Model, v: View, s: ArrayLike<number>, axisY: number): Drawing {
	const prims: Prim[] = [];
	const labels: Label[] = [];
	const X = (x: number) => px(v, x);
	for (const iv of m.intervals) {
		const a = iv.from ? iv.from(s) : -Infinity;
		const b = iv.to ? iv.to(s) : Infinity;
		if (!(a <= b)) continue;
		// a ray runs into an arrowhead at the edge
		const xa = Number.isFinite(a) ? X(a) : 6;
		const xb = Number.isFinite(b) ? X(b) : v.w - 6;
		// an open end is a ring: the bar stops at its edge so the ring reads as empty
		const lo = Math.max(6, xa + (iv.ends[0] === '(' && Number.isFinite(a) ? DOT : 0));
		const hi = Math.min(v.w - 6, xb - (iv.ends[1] === ')' && Number.isFinite(b) ? DOT : 0));
		if (hi > lo) prims.push({ k: 'stroke', d: `M${f2(lo)} ${f2(axisY)}H${f2(hi)}`, color: iv.color, dashed: false, width: 3 });
		if (!Number.isFinite(a)) prims.push({ k: 'solid', d: arrow(14, axisY, 0, axisY, 11).head, color: iv.color });
		if (!Number.isFinite(b)) prims.push({ k: 'solid', d: arrow(v.w - 14, axisY, v.w, axisY, 11).head, color: iv.color });
		if (Number.isFinite(a)) prims.push({ k: 'dot', x: xa, y: axisY, color: iv.color, open: iv.ends[0] === '(' });
		if (Number.isFinite(b)) prims.push({ k: 'dot', x: xb, y: axisY, color: iv.color, open: iv.ends[1] === ')' });
		if (iv.label) {
			const mid = (Math.max(0, lo) + Math.min(v.w, hi)) / 2;
			labels.push(near(mid, axisY - 10, iv.label, iv.color, v, 0, -1));
		}
	}
	for (const p of m.points) {
		const x = X(p.at(s));
		if (!Number.isFinite(x)) continue;
		prims.push({ k: 'dot', x, y: axisY, color: p.color, open: p.open });
		if (p.label) labels.push(near(x, axisY - 10, p.label, p.color, v, 0, -1));
	}
	return { prims, labels };
}

/** The curves the pointer reads off: every function, as (x) → y at the current sliders. */
export function readable(m: Model): { f: Curve; color: FigureColor }[] {
	return m.items.flatMap((it) => (it.shape.type === 'function' ? [{ f: it.shape.f, color: it.color }] : []));
}
