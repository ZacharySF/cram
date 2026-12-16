/**
 * The way through the map from where you are to what is next, so a big map never leaves you wondering.
 *
 * - `here`, the unit you are on now: the one the lesson you had open last teaches while it is unfinished, else the
 *   unit under way you started most recently; `null` when nothing is under way.
 * - `next`, the unit to study next: the plan's next lesson (the unit Begin teaches), else the first unit in learning
 *   order that is being learned or ready; never `here` itself.
 * - `edges`, the prerequisites (`from>to` keys) walked from `here` to `next`: with the arrows when that way exists,
 *   else along them either way, always the fewest steps. `direct` when both exist but no edges join them, so the map
 *   draws one straight line instead.
 */
import type { Prereq, UnitStatus } from '../../api/bindings.ts';

export type RouteUnit = { id: string; status: UnitStatus; startedAt: number | null };
export type RouteInput = {
	/** Every unit on the map, in learning order. */
	units: readonly RouteUnit[];
	prereqs: readonly Prereq[];
	/** The units of the lesson the learner had open last (empty when the last thing was not a lesson). */
	last: readonly string[];
	/** The units the plan teaches next, in its order (open Learn and once-over items). */
	planned: readonly string[];
};
export type Route = { here: string | null; next: string | null; edges: string[]; direct: boolean };

export function studyRoute({ units, prereqs, last, planned }: RouteInput): Route {
	const byId = new Map(units.map((u) => [u.id, u]));
	const unfinished = (id: string) => {
		const s = byId.get(id)?.status;
		return s !== undefined && s !== 'mastered';
	};
	const underWay = units.filter((u) => u.status === 'learning').sort((a, b) => (b.startedAt ?? 0) - (a.startedAt ?? 0));
	const here = last.find(unfinished) ?? underWay[0]?.id ?? null;
	const next =
		planned.find((id) => id !== here && unfinished(id)) ?? units.find((u) => u.id !== here && (u.status === 'learning' || u.status === 'ready'))?.id ?? null;
	if (here === null || next === null) return { here, next, edges: [], direct: false };
	const edges = walk(here, next, prereqs, byId, true) ?? walk(here, next, prereqs, byId, false) ?? [];
	return { here, next, edges, direct: edges.length === 0 };
}

/** The fewest prerequisites from `a` to `b` (breadth first), with the arrows only or either way; `null` if none. */
function walk(a: string, b: string, prereqs: readonly Prereq[], units: ReadonlyMap<string, unknown>, forward: boolean): string[] | null {
	const via = new Map<string, { from: string; key: string }>([[a, { from: a, key: '' }]]);
	const queue = [a];
	for (let i = 0; i < queue.length && !via.has(b); i++) {
		const at = queue[i];
		for (const p of prereqs) {
			if (!units.has(p.from) || !units.has(p.to)) continue;
			const to = p.from === at ? p.to : !forward && p.to === at ? p.from : null;
			if (to === null || via.has(to)) continue;
			via.set(to, { from: at, key: `${p.from}>${p.to}` });
			queue.push(to);
		}
	}
	if (!via.has(b)) return null;
	const keys: string[] = [];
	for (let at = b; at !== a; at = via.get(at)!.from) keys.push(via.get(at)!.key);
	return keys.reverse();
}
