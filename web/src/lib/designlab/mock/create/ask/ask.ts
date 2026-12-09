/* q22's content: the "Find what you know" question CRAM shows today (PrimingPanel → PrimingQuestion on the map's
   right side) and the slice of the course's priming map beside it. Math is KaTeX ($…$) for Markdown. */

import { NODE_H, NODE_W, type Box, type Placed } from '#lib/components/map/layout.ts';

/** The mock's module band: the map's old dashed rectangle, label only where another band crosses it. */
type Band = { module: string; box: Box; overlaps: boolean };

export { NODE_H, NODE_W };
export { edgePath } from '#lib/components/map/layout.ts';

export const COURSE_CODE = 'MATH 151';

export const ASK = {
	title: 'Find what you know',
	scope: 'The whole course · 26 units',
	more: 'About 8 more',
	unit: 'Power, exponential, product, and quotient rules',
	prompt: 'Find $\\dfrac{d}{dx}\\,\\dfrac{x}{x+1}$.',
	choices: ['$\\dfrac{1}{(x+1)^2}$', '$-\\dfrac{1}{(x+1)^2}$', '$1$', '$\\dfrac{2x+1}{(x+1)^2}$'],
	/** the choice the learner picks, 0-based */
	picked: 0,
	/** the right choice, 0-based, and why (D's feedback) */
	right: 0,
	why: 'Quotient rule: $\\dfrac{(x+1)\\cdot 1 - x \\cdot 1}{(x+1)^2} = \\dfrac{1}{(x+1)^2}$.',
	/** where the 1–10 confidence slider sits */
	sure: 7,
	plan: 'Plan: 31 h → 26 h 40 min so far',
	keysToday: '1–4 choose · G U S how sure',
	keys: '1–4 choose · Enter · then 1–0 how sure',
	reasons: ['Wrong answer', 'Unclear', 'Not in my course']
} as const;

/** The sweep's colour at `t` (0–1), as CSS: a1 → a2 → a3 mixed in oklab, the same path the slider's track takes. */
export function sweepAt(t: number): string {
	const u = Math.min(1, Math.max(0, t));
	const mix = (a: string, b: string, s: number) => `color-mix(in oklab, var(${a}) ${Math.round((1 - s) * 1000) / 10}%, var(${b}))`;
	return u <= 0.5 ? mix('--dx-a1', '--dx-a2', u * 2) : mix('--dx-a2', '--dx-a3', (u - 0.5) * 2);
}

/** A 1–10 value's place along the slider, 0–1. */
export const at10 = (v: number) => (v - 1) / 9;

/** What finding-what-you-know has said about a unit so far, drawn on this mock's map. */
export type Prime = 'known' | 'partial' | 'new' | 'unknown' | 'asking';

type AskUnit = { id: string; title: string; module: string; col: number; row: number; prime: Prime; inferred?: boolean };

/** The part of the 26-unit course the map frames around the unit being asked about. */
const UNITS: AskUnit[] = [
	{ id: 'f', title: 'Functions and their graphs', module: 'Limits', col: 0, row: 0, prime: 'known' },
	{ id: 'lim', title: 'Limits and limit laws', module: 'Limits', col: 0, row: 1, prime: 'known' },
	{ id: 'sq', title: 'The squeeze theorem', module: 'Limits', col: 0, row: 2, prime: 'known', inferred: true },
	{ id: 'rate', title: 'The derivative as a rate', module: 'Derivatives', col: 1, row: 0, prime: 'known' },
	{ id: 'cont', title: 'Continuity', module: 'Limits', col: 1, row: 1, prime: 'known', inferred: true },
	{ id: 'inf', title: 'Limits at infinity', module: 'Limits', col: 1, row: 2, prime: 'new' },
	{ id: 'fn', title: 'The derivative as a function', module: 'Derivatives', col: 2, row: 0, prime: 'partial' },
	{ id: 'tan', title: 'Tangent lines and velocity', module: 'Derivatives', col: 2, row: 1, prime: 'partial', inferred: true },
	{ id: 'asym', title: 'Asymptotes', module: 'Limits', col: 2, row: 2, prime: 'new', inferred: true },
	{ id: 'rules', title: 'Power, exponential, product, and quotient rules', module: 'Derivatives', col: 3, row: 0, prime: 'asking' },
	{ id: 'trig', title: 'Derivatives of trig functions', module: 'Derivatives', col: 3, row: 1, prime: 'unknown' },
	{ id: 'shape', title: 'Derivatives and the shape of a graph', module: 'Applications', col: 3, row: 2, prime: 'unknown' },
	{ id: 'chain', title: 'Chain rule', module: 'Derivatives', col: 4, row: 0, prime: 'unknown' },
	{ id: 'imp', title: 'Implicit differentiation', module: 'Derivatives', col: 4, row: 1, prime: 'unknown' },
	{ id: 'opt', title: 'Optimisation', module: 'Applications', col: 4, row: 2, prime: 'unknown' }
];

const EDGES: [string, string][] = [
	['f', 'rate'], ['lim', 'rate'], ['lim', 'cont'], ['lim', 'inf'], ['sq', 'inf'],
	['rate', 'fn'], ['cont', 'fn'], ['rate', 'tan'], ['inf', 'asym'],
	['fn', 'rules'], ['fn', 'trig'], ['fn', 'shape'], ['tan', 'shape'], ['asym', 'shape'],
	['rules', 'chain'], ['trig', 'chain'], ['rules', 'imp'], ['shape', 'opt']
];

/* mapGeometry.ts's pitches (layout.ts: dagre LR, ranksep 74, nodesep 26, clusters padded 34/14) */
const COL = NODE_W + 74 + 28;
const ROW = NODE_H + 26 + 48;

export const units = UNITS.map((u) => ({ ...u, x: 24 + NODE_W / 2 + u.col * COL, y: 58 + NODE_H / 2 + u.row * ROW }));
const byId = new Map(units.map((u) => [u.id, u]));
export const asking = units.find((u) => u.prime === 'asking')!;

export const edges = EDGES.map(([a, b]) => ({ key: `${a}>${b}`, a: byId.get(a)! as Placed, b: byId.get(b)! as Placed }));

export const bands: Band[] = [...new Set(UNITS.map((u) => u.module))].map((module) => {
	const mine = units.filter((u) => u.module === module);
	const x0 = Math.min(...mine.map((p) => p.x)) - NODE_W / 2 - 14;
	const y0 = Math.min(...mine.map((p) => p.y)) - NODE_H / 2 - 34;
	const x1 = Math.max(...mine.map((p) => p.x)) + NODE_W / 2 + 14;
	const y1 = Math.max(...mine.map((p) => p.y)) + NODE_H / 2 + 30;
	return { module, box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, overlaps: false };
});
for (const a of bands)
	for (const b of bands)
		if (a !== b && a.box.x < b.box.x + b.box.w && b.box.x < a.box.x + a.box.w && a.box.y < b.box.y + b.box.h && b.box.y < a.box.y + a.box.h) a.overlaps = b.overlaps = true;

/** The world's extent, for framing. */
export const world = {
	w: Math.max(...units.map((u) => u.x + NODE_W / 2)) + 40,
	h: Math.max(...units.map((u) => u.y + NODE_H / 2)) + 40
};
