/**
 * What's next: the units the learner can take up now (every prerequisite learned), in the order the planner would
 * take them, each with why it's worth it; then the ones one prerequisite away, with what's missing.
 */
import type { CourseGraph, Plan, Unit } from './api/bindings.ts';
import { topoOrder } from './model.ts';

export type NextUnit = {
	unit: Unit;
	/** Short reasons: "Must cover", "Unlocks 3", "Important on the exam", "4 cards due", "Started". */
	why: string[];
	/** The planner's pick: first in its order. */
	top: boolean;
};
export type SoonUnit = { unit: Unit; missing: Unit };
export type Roadmap = { now: NextUnit[]; soon: SoonUnit[]; due: number; left: number };

/** Mastered, tested out, or (by its state) mastered or fading: it no longer blocks what builds on it. */
export function learned(g: CourseGraph, u: Unit): boolean {
	if (u.masteredAt !== null || u.testedOut) return true;
	const s = g.states.find((x) => x.unitId === u.id)?.status;
	return s === 'mastered' || s === 'fading';
}

/** The planner's learning order: its coverage list (crunch and time aware), then today's and later Learn items, then the map's order. */
function planOrder(g: CourseGraph, plan: Plan | null | undefined): string[] {
	const out: string[] = [];
	const add = (id: string | null | undefined) => {
		if (id && !out.includes(id)) out.push(id);
	};
	for (const c of plan?.units ?? []) if (c.depth !== null) add(c.unitId);
	for (const d of plan?.days ?? []) for (const i of d.items) if (!i.done && (i.kind === 'learn' || i.kind === 'onceOver')) add(i.unitId);
	for (const id of topoOrder(g.units, g.prereqs)) add(id);
	return out;
}

export function roadmap(g: CourseGraph, plan: Plan | null | undefined): Roadmap {
	const byId = new Map(g.units.map((u) => [u.id, u]));
	const open = g.units.filter((u) => u.flag !== 'excluded' && !learned(g, u));
	const order = planOrder(g, plan);
	const sorted = [...open].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
	const now: NextUnit[] = [];
	const soon: SoonUnit[] = [];
	for (const u of sorted) {
		const missing = g.prereqs
			.filter((p) => p.to === u.id)
			.map((p) => byId.get(p.from))
			.filter((p): p is Unit => !!p && !learned(g, p));
		if (missing.length === 0) {
			const s = g.states.find((x) => x.unitId === u.id);
			const unlocks = g.prereqs.filter((p) => p.from === u.id && byId.has(p.to) && !learned(g, byId.get(p.to)!)).length;
			const why: string[] = [];
			if (u.flag === 'pinned') why.push('Must cover');
			if (s?.status === 'learning') why.push('Started');
			if (unlocks) why.push(`Unlocks ${unlocks}`);
			if (u.weight >= 3) why.push('Important on the exam');
			if (s?.cardsDue) why.push(`${s.cardsDue} ${s.cardsDue === 1 ? 'card' : 'cards'} due`);
			now.push({ unit: u, why, top: now.length === 0 });
		} else if (missing.length === 1) soon.push({ unit: u, missing: missing[0] });
	}
	return { now, soon, due: g.states.reduce((n, s) => n + s.cardsDue, 0), left: open.length };
}
