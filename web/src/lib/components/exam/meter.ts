/**
 * The Exam prep page's meter card: readiness as one bar of a cell per unit on the exam (strong, then shaky, then not
 * started, each in road order, so it fills from the left), its counts and the ready-now percent; and memory's numbers
 * from the course's insights.
 */
import type { Insights, Readiness, ReadinessBand } from '#lib/api/bindings.ts';
import { bandCounts } from '#lib/exam.ts';
import { roadmap } from './roadmap.ts';

type UnitLike = { id: string; title: string; module: string };
export type BarCell = { unitId: string; title: string; band: ReadinessBand };

const ORDER: ReadinessBand[] = ['strong', 'shaky', 'notStarted'];

/** `ready`: whole percent, `null` with no units on the exam. */
export function readinessBar(
	units: readonly UnitLike[],
	r: Readiness
): { cells: BarCell[]; counts: Record<ReadinessBand, number>; ready: number | null } {
	const bands = new Map(r.units.map((u) => [u.unitId, u.band]));
	const onRoad: BarCell[] = roadmap(units, bands, null, new Set(bands.keys())).stops.flatMap((s) =>
		s.kind === 'unit' ? [{ unitId: s.unitId, title: s.title, band: s.state }] : []
	);
	return {
		cells: ORDER.flatMap((b) => onRoad.filter((c) => c.band === b)),
		counts: bandCounts(r.units),
		ready: r.unitsTotal ? Math.round(r.ready * 100) : null
	};
}

/** Recall today (0–1), reviews due this week and about how many a day, how often a sure answer is right (0–1); `null` until known. */
export function memory(v: Insights): { recall: number | null; reviews: number; perDay: number; sureRight: number | null } {
	const sure = v.calibration.find((b) => b.confidence === 'sure');
	return {
		recall: v.forecast[0]?.recall ?? null,
		reviews: v.dueWeek,
		perDay: Math.ceil(v.dueWeek / 7),
		sureRight: sure && sure.total ? sure.correct / sure.total : null
	};
}
