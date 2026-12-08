/* MATH 151 (Engineering Mathematics I) as CRAM's builder lays it out: six modules, 26 units, prerequisite edges
   `from` → `to`. Nothing is studied yet, so only the two units without prerequisites are Ready; the rest are
   Locked. Laid out once with CRAM's own map layout (layout.ts: dagre LR, module clusters). */

import { computeLayout } from '#lib/components/map/layout.ts';
import type { CourseGraph } from '#lib/api/bindings.ts';

export type MathStatus = 'ready' | 'locked';
export type MathModule = { n: number; title: string };
export type MathUnit = { id: string; title: string; module: string; n: number; status: MathStatus };

export const MODULES: MathModule[] = [
	{ n: 1, title: 'Vectors & vector functions' },
	{ n: 2, title: 'Limits & continuity' },
	{ n: 3, title: 'Differentiation rules' },
	{ n: 4, title: 'Applications of derivatives' },
	{ n: 5, title: 'Integrals' },
	{ n: 6, title: 'Applications of integration' }
];

const READY = new Set(['v1', 'l1']);
const RAW: [id: string, module: number, title: string][] = [
	['v1', 1, 'Vectors in the plane, dot product, projections'],
	['v2', 1, 'Vector and parametric equations of lines in the plane'],
	['v3', 1, 'Vector functions, velocity and acceleration'],
	['l1', 2, 'Computing limits and the Squeeze Theorem'],
	['l2', 2, 'Limits at infinity and horizontal asymptotes'],
	['l3', 2, 'Continuity and the Intermediate Value Theorem'],
	['l4', 2, 'The derivative: definition, tangent lines, differentiability'],
	['d1', 3, 'Power, exponential, product and quotient rules'],
	['d2', 3, 'Derivatives of trigonometric functions'],
	['d3', 3, 'The chain rule'],
	['d4', 3, 'Implicit differentiation and inverse trig derivatives'],
	['d5', 3, 'Logarithmic derivatives and logarithmic differentiation'],
	['d6', 3, 'Linear approximation and differentials'],
	['d7', 3, 'Related rates'],
	['a1', 4, 'Critical numbers, extreme values, and the Closed Interval Method'],
	['a2', 4, "Rolle's Theorem and the Mean Value Theorem"],
	['a3', 4, 'Increasing/decreasing, concavity, and derivative tests'],
	['a4', 4, "Indeterminate forms and L'Hôpital's Rule"],
	['a5', 4, 'Curve sketching'],
	['a6', 4, 'Optimization problems'],
	['i1', 5, 'Riemann sums and the definite integral'],
	['i2', 5, 'Antiderivatives and initial value problems'],
	['i3', 5, 'The Fundamental Theorem of Calculus'],
	['i4', 5, 'u-Substitution'],
	['n1', 6, 'Net change: displacement vs total distance'],
	['n2', 6, 'Area between curves']
];

export const UNITS: MathUnit[] = RAW.map(([id, n, title]) => ({ id, title, n, module: MODULES[n - 1].title, status: READY.has(id) ? 'ready' : 'locked' }));

/** `from` comes before `to`. */
export const PREREQS: [from: string, to: string][] = [
	['v1', 'v2'],
	['v2', 'v3'],
	['l4', 'v3'],
	['l1', 'l2'],
	['l1', 'l3'],
	['l3', 'l4'],
	['l4', 'd1'],
	['l1', 'd2'],
	['d1', 'd2'],
	['d1', 'd3'],
	['d3', 'd4'],
	['d4', 'd5'],
	['l4', 'd6'],
	['d3', 'd7'],
	['d3', 'a1'],
	['l3', 'a1'],
	['a1', 'a2'],
	['a2', 'a3'],
	['d5', 'a4'],
	['l2', 'a4'],
	['a3', 'a5'],
	['a4', 'a5'],
	['a3', 'a6'],
	['l2', 'i1'],
	['d2', 'i2'],
	['a2', 'i2'],
	['i1', 'i3'],
	['i2', 'i3'],
	['i3', 'i4'],
	['d3', 'i4'],
	['i3', 'n1'],
	['v3', 'n1'],
	['i3', 'n2']
];

export const byId = new Map(UNITS.map((u) => [u.id, u]));
export const prereqsOf = (id: string) => PREREQS.filter(([, to]) => to === id).map(([from]) => from);
export const nextOf = (id: string) => PREREQS.filter(([from]) => from === id).map(([, to]) => to);

/** CRAM's map layout for this course (no chats yet). Only the fields computeLayout reads are filled. */
export const LAYOUT = computeLayout(
	{ units: UNITS.map((u) => ({ id: u.id, module: u.module, pos: null })), prereqs: PREREQS.map(([from, to]) => ({ from, to })), chats: [] } as unknown as CourseGraph,
	new Map()
);
