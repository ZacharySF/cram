/**
 * The exam roadmap: every unit on the exam as a stop in course order, a checkpoint closing each chapter (the units'
 * module), each stop in its readiness band, and you on the unit the plan is on now. `solid[i]`: whether the stretch
 * from stop `i` to the next is drawn solid, which it is only when stop `i` is started (strong or shaky).
 */
import type { ReadinessBand } from '#lib/api/bindings.ts';
import { chapterTitle } from '#lib/format.ts';

type UnitLike = { id: string; title: string; module: string };
export type RoadStop =
	| { kind: 'unit'; unitId: string; title: string; chapter: string; state: ReadinessBand }
	| { kind: 'checkpoint'; unitIds: string[]; title: string; chapter: string; state: ReadinessBand };

/** A chapter is strong when every unit is, not started when none is, else shaky. */
function chapterState(states: ReadinessBand[]): ReadinessBand {
	if (states.every((s) => s === 'strong')) return 'strong';
	if (states.every((s) => s === 'notStarted')) return 'notStarted';
	return 'shaky';
}

/**
 * `current`: the unit Continue would open; when it is not on the road, the first stop not strong. `onExam`: the units
 * the exam covers (default all); a chapter left with none has no stretch of road.
 */
export function roadmap(
	units: readonly UnitLike[],
	bands: ReadonlyMap<string, ReadinessBand>,
	current: string | null,
	onExam?: ReadonlySet<string>
): { stops: RoadStop[]; you: number; solid: boolean[] } {
	const order: string[] = [];
	const byChapter = new Map<string, UnitLike[]>();
	for (const u of units) {
		if (onExam && !onExam.has(u.id)) continue;
		const ch = u.module.trim();
		let list = byChapter.get(ch);
		if (!list) {
			byChapter.set(ch, (list = []));
			order.push(ch);
		}
		list.push(u);
	}
	const stops: RoadStop[] = [];
	for (const ch of order) {
		const list = byChapter.get(ch)!;
		const states = list.map((u) => bands.get(u.id) ?? 'notStarted');
		list.forEach((u, i) => stops.push({ kind: 'unit', unitId: u.id, title: u.title, chapter: ch, state: states[i] }));
		stops.push({ kind: 'checkpoint', unitIds: list.map((u) => u.id), title: `Checkpoint: ${ch ? chapterTitle(ch) : 'Other units'}`, chapter: ch, state: chapterState(states) });
	}
	let you = current ? stops.findIndex((s) => s.kind === 'unit' && s.unitId === current) : -1;
	if (you < 0) you = stops.findIndex((s) => s.kind === 'unit' && s.state !== 'strong');
	return { stops, you, solid: stops.slice(0, -1).map((s) => s.state !== 'notStarted') };
}

/** Slot of each stop, `per` to a row: left to right, then right to left. */
export { snake as rows } from '#lib/plan.ts';
