/*
 * The unit lab's arithmetic: each goal's row (the notes part it jumps to, how well you know it) and the one step the
 * page would put first. Both read only what the app already has: the notes' `{goals …}` headings, the scored
 * objectives in Insights and the unit's level.
 */
import type { ReadinessBand, UnitLevel, WeakObjective } from '../../../../api/bindings.ts';
import { partAnchor, type Part } from '../../../../components/unit/notes.ts';
import { objectiveBand } from '../../../../exam.ts';

export type GoalRow = {
	text: string;
	/** The anchor of the first notes part that covers it; `null` when no part does (then it is not a link). */
	part: string | null;
	/** From your graded answers on this unit's goal; not started until it has been asked. */
	band: ReadinessBand;
	score: number | null;
};

export function goalRows(goals: string[], parts: Pick<Part, 'title' | 'goals'>[], scores: WeakObjective[], unitId: string): GoalRow[] {
	return goals.map((text, i) => {
		const at = parts.findIndex((p) => p.goals.includes(i + 1));
		const s = scores.find((o) => o.unitId === unitId && o.objective === text);
		return {
			text,
			part: at < 0 ? null : partAnchor(at, parts[at].title),
			band: objectiveBand(s?.score ?? null, s?.attempts ?? 0) ?? 'notStarted',
			score: s?.score ?? null
		};
	});
}

export type Next = { key: 'fix' | 'review' | 'prove' | 'learn' | 'quiz' | 'review-all'; label: string };

/**
 * The one step to take now: misses with twins ready, then cards ready to review, then Prove it when you said you
 * know it, then a lesson when none was started, then a quiz for the next level (at the top step, all its cards).
 */
export function nextStep(s: { due: number; level: UnitLevel; started: boolean; knewIt: boolean; proven: boolean }): Next {
	const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
	if (s.level.fixable) return { key: 'fix', label: `Fix ${n(s.level.fixable, 'miss', 'misses')}` };
	if (s.due) return { key: 'review', label: `Review ${n(s.due, 'card', 'cards')}` };
	if (s.knewIt && !s.proven) return { key: 'prove', label: 'Prove it' };
	if (!s.started) return { key: 'learn', label: 'Learn' };
	if (s.level.level >= 5) return { key: 'review-all', label: 'Review all its cards' };
	return { key: 'quiz', label: `Quiz me for Level ${s.level.level + 1}` };
}
