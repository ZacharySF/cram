/*
 * A learner's learning type, the pure parts: reading the server's catalog (the six dials and six named types live
 * in crates/cram-core/src/learning.rs, served by GET /api/learning/catalog; nothing here hard-codes them), the
 * nearest types and the mix of the nearest two, and the lab's arithmetic: how the dials settle as the would-you-
 * rather pairs are answered (the server's finish rule, mirrored so the preview lands where finishLab does), where
 * the six types sit around the constellation, and how editing the tutor's letter moves the dials.
 */
import type {
	DialDef,
	DialId,
	DialPole,
	Dials,
	LabPair,
	LearningCatalog,
	LearningTypeDef,
	PairAnswer,
	PairSide,
	Promise as Vow,
	TypeShare
} from './api/bindings.ts';

/** The dials in the catalog's order: the radar's axes clockwise from the top. */
export const DIAL_IDS: readonly DialId[] = ['start', 'see', 'hook', 'pace', 'push', 'prove'];
/** Where every dial starts, and the line between its two poles. */
export const MID = 50;
export const NEUTRAL: Dials = { start: MID, see: MID, hook: MID, pace: MID, push: MID, prove: MID };

export const typeOf = (catalog: LearningCatalog, id: string): LearningTypeDef | undefined => catalog.types.find((t) => t.id === id);
export const dialOf = (catalog: LearningCatalog, id: DialId): DialDef | undefined => catalog.dials.find((d) => d.id === id);

/** The pole a value leans to: 50 and up is the high one. */
export const sideOf = (v: number): 'low' | 'high' => (v >= MID ? 'high' : 'low');
export const pole = (d: DialDef, v: number): DialPole => d[sideOf(v)];

/** Squared distance between two sets of dials. */
export function distance(a: Dials, b: Dials): number {
	return DIAL_IDS.reduce((s, k) => s + (a[k] - b[k]) ** 2, 0);
}

/** The types, nearest first. */
export function nearest(dials: Dials, types: readonly LearningTypeDef[]): LearningTypeDef[] {
	return [...types].sort((a, b) => distance(dials, a.dials) - distance(dials, b.dials));
}

/**
 * The nearest two types with shares (the server's rule): the dials projected onto the line from the nearest to the
 * second nearest; the nearest keeps at least half.
 */
export function mixOf(dials: Dials, types: readonly LearningTypeDef[]): TypeShare[] {
	const [a, b] = nearest(dials, types);
	if (!a) return [];
	if (!b) return [{ typeId: a.id, share: 100 }];
	let dot = 0;
	let len = 0;
	for (const k of DIAL_IDS) {
		const ab = b.dials[k] - a.dials[k];
		dot += (dials[k] - a.dials[k]) * ab;
		len += ab * ab;
	}
	const t = len ? Math.min(1, Math.max(0, dot / len)) : 0;
	const share = Math.min(100, Math.max(50, Math.round((1 - t) * 100)));
	return [
		{ typeId: a.id, share },
		{ typeId: b.id, share: 100 - share }
	];
}

/**
 * The dial that pulls the learner from type `from` toward type `toward`: of the dials where they sit nearer
 * `toward`, the one on which the two types differ most. `null` when they sit nearer `from` on every dial.
 */
export function pullToward(dials: Dials, from: LearningTypeDef, toward: LearningTypeDef): DialId | null {
	let best: DialId | null = null;
	let gap = 0;
	for (const k of DIAL_IDS) {
		const d = Math.abs(from.dials[k] - toward.dials[k]);
		if (Math.abs(dials[k] - toward.dials[k]) < Math.abs(dials[k] - from.dials[k]) && d > gap) {
			best = k;
			gap = d;
		}
	}
	return best;
}

/**
 * A telling's figure as Markdown: kept as is when it is already a fenced block, else fenced as a mermaid drawing
 * (it starts with a mermaid diagram keyword) or a ```figure.
 */
export function figureBlock(src: string): string {
	const s = src.trim();
	if (s.startsWith('```')) return s;
	const lang = /^(graph|flowchart|sequenceDiagram|classDiagram|stateDiagram(-v2)?|erDiagram|mindmap|timeline)\b/.test(s) ? 'mermaid' : 'figure';
	return `\`\`\`${lang}\n${s}\n\`\`\``;
}

/* ---- the lab: dials settling ---- */

const TARGET: Record<PairSide, number> = { low: 0, high: 100, same: MID };
/** How far one answer pulls its dial toward its side. */
const PULL = 0.45;

/** A quick answer counts up to half again as much: 1.5 at 1.5 s or faster, 1 from 8 s. */
export function weight(ms: number): number {
	if (ms === 0) return 1;
	return 1 + 0.5 * Math.min(1, Math.max(0, (8000 - ms) / 6500));
}

/** One answer applied to an unrounded dial value. */
export const pull = (v: number, a: Pick<PairAnswer, 'side' | 'ms'>): number => v + (TARGET[a.side] - v) * PULL * weight(a.ms);

/** Rounds and clamps a dial value. */
const settle = (v: number): number => Math.min(100, Math.max(0, Math.round(v)));

/** The dials the answers so far give, in the order answered: what finishLab will store. */
export function dialsFrom(answers: readonly PairAnswer[]): Dials {
	const v: Record<DialId, number> = { ...NEUTRAL };
	for (const a of answers) v[a.dial] = pull(v[a.dial], a);
	return Object.fromEntries(DIAL_IDS.map((k) => [k, settle(v[k])])) as Dials;
}

/** One answer's effect, for "What your answers said": the dial it moved, from and to (rounded). */
export type Step = { answer: PairAnswer; pair: LabPair | undefined; from: number; to: number };

export function steps(pairs: readonly LabPair[], answers: readonly PairAnswer[]): Step[] {
	const v: Record<DialId, number> = { ...NEUTRAL };
	return answers.map((answer) => {
		const from = v[answer.dial];
		v[answer.dial] = pull(from, answer);
		return { answer, pair: pairs.find((p) => p.id === answer.pairId), from: settle(from), to: settle(v[answer.dial]) };
	});
}

/** How many of the pairs ask about a dial, and how many of those the answers cover. */
export const asks = (pairs: readonly LabPair[], dial: DialId): number => pairs.filter((p) => p.dial === dial).length;
export const answeredOf = (answers: readonly PairAnswer[], dial: DialId): number => answers.filter((a) => a.dial === dial).length;

/** "quick" under 3 s, "thought about it" past 10 s, else nothing. */
export function pace(ms: number): string {
	if (ms > 0 && ms < 3000) return 'quick';
	if (ms > 10_000) return 'thought about it';
	return '';
}

/* ---- the reveal: the constellation ---- */

/** The orbit's six seats in degrees (0 = right, clockwise): your nearest type at -60, the second beside it at -120. */
const SEATS = [-120, -60, 0, 60, 120, 180];

/**
 * Where each type sits around the constellation: every type beside the ones that teach most like it (the cycle with
 * the least distance between neighbours, among those that put your two side by side), the nearest at -60 and the
 * second at -120, so your point falls on the edge between them. Ties go to the catalog's order.
 */
export function ring(types: readonly LearningTypeDef[], mix: readonly TypeShare[]): { id: string; angle: number }[] {
	const [main, touch] = mix.map((m) => m.typeId);
	const rest = types.map((t) => t.id).filter((id) => id !== main && id !== touch);
	const byId = new Map(types.map((t) => [t.id, t.dials]));
	const gap = (a: string, b: string) => Math.sqrt(distance(byId.get(a)!, byId.get(b)!));
	if (!main || !touch) return types.map((t, i) => ({ id: t.id, angle: SEATS[i % SEATS.length] }));
	let best: string[] = [];
	let bestCost = Infinity;
	for (const order of permutations(rest)) {
		const cycle = [touch, main, ...order];
		const cost = cycle.reduce((s, id, i) => s + gap(id, cycle[(i + 1) % cycle.length]), 0);
		if (cost < bestCost - 1e-9) {
			bestCost = cost;
			best = cycle;
		}
	}
	return best.map((id, i) => ({ id, angle: SEATS[i % SEATS.length] }));
}

function permutations<T>(xs: readonly T[]): T[][] {
	if (xs.length <= 1) return [[...xs]];
	return xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p]));
}

/* ---- the letter: editing the promises moves the dials ---- */

/** How far striking a promise eases its dial back toward the middle (never past it). */
export const STRIKE_EASE = 12;
/** Where a dial lands when a promise is changed to its other pole's line. */
export const CROSS = 15;

/** What a promise can be changed to: its dial's two poles, as lines (the one already said first). */
export function alternatives(d: DialDef, v: number): { side: 'low' | 'high'; text: string }[] {
	const line = (s: 'low' | 'high') => ({ side: s, text: sentence(d[s].does) });
	const lean = sideOf(v);
	return [line(lean), line(lean === 'high' ? 'low' : 'high')];
}

/** "a worked example first" → "A worked example first." */
export function sentence(s: string): string {
	const t = s.trim();
	if (!t) return t;
	return t[0].toUpperCase() + t.slice(1) + (/[.!?]$/.test(t) ? '' : '.');
}

/**
 * The dials after the letter's edits, worked out from where they stood when the letter opened (`base`) and the
 * promises as first written: a struck promise eases its dial toward the middle, a promise changed to the other
 * pole's line moves its dial just across it. Undoing an edit undoes its move.
 */
export function letterDials(base: Dials, catalog: LearningCatalog, original: readonly Vow[], edited: readonly Vow[]): Dials {
	const out: Record<DialId, number> = { ...base };
	for (const p of edited) {
		const was = original.find((o) => o.id === p.id);
		if (!p.dial || !was) continue;
		const d = dialOf(catalog, p.dial);
		const v = out[p.dial];
		if (p.struck && !was.struck) {
			out[p.dial] = v >= MID ? Math.max(MID, v - STRIKE_EASE) : Math.min(MID, v + STRIKE_EASE);
			continue;
		}
		if (p.struck || !d || p.text === was.text) continue;
		const side = alternatives(d, base[p.dial]).find((a) => a.text === p.text)?.side;
		if (side && side !== sideOf(v)) out[p.dial] = side === 'high' ? MID + CROSS : MID - CROSS;
	}
	return out as Dials;
}

/** The dials that differ between two sets. */
export const changed = (a: Dials, b: Dials): DialId[] => DIAL_IDS.filter((k) => a[k] !== b[k]);
