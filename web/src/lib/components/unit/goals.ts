/*
 * The unit page's arithmetic: each goal's row (the notes part it jumps to, how well you know it) and the one step the
 * page puts first. Both read only what the app already has: the notes' `{goals …}` headings, the scored objectives in
 * Insights and the unit's level.
 */
import type { ReadinessBand, UnitLevel, WeakObjective } from '../../api/bindings.ts';
import { partAnchor, type Part } from './notes.ts';
import { objectiveBand } from '../../exam.ts';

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

/** "1 strong · 2 shaky · 3 new": how many goals are in each band, leaving out the empty ones. */
export function goalCounts(rows: Pick<GoalRow, 'band'>[]): string {
	const n = (b: ReadinessBand) => rows.filter((r) => r.band === b).length;
	return (
		[
			[n('strong'), 'strong'],
			[n('shaky'), 'shaky'],
			[n('notStarted'), 'new']
		] as const
	)
		.filter(([k]) => k > 0)
		.map(([k, word]) => `${k} ${word}`)
		.join(' · ');
}

export type Next = { key: 'fix' | 'review' | 'prove' | 'learn' | 'quiz' | 'review-all' | 'practice'; label: string };

/**
 * The one step to take now: misses with twins ready, then cards ready to review, then Prove it when you said you
 * know it, then a lesson when none was started, then a quiz for the next level (at the top step, all its cards, or a
 * practice quiz with flashcards off). `cards` is false with flashcards off: then no step is a card review.
 */
export function nextStep(s: { due: number; level: Pick<UnitLevel, 'level' | 'fixable'>; started: boolean; knewIt: boolean; proven: boolean; cards: boolean }): Next {
	const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
	if (s.level.fixable) return { key: 'fix', label: `Fix ${n(s.level.fixable, 'miss', 'misses')}` };
	if (s.cards && s.due) return { key: 'review', label: `Review ${n(s.due, 'card', 'cards')}` };
	if (s.knewIt && !s.proven) return { key: 'prove', label: 'Prove it' };
	if (!s.started) return { key: 'learn', label: 'Learn' };
	if (s.level.level >= 5) return s.cards ? { key: 'review-all', label: 'Review all its cards' } : { key: 'practice', label: 'Practice quiz' };
	return { key: 'quiz', label: `Quiz me for Level ${s.level.level + 1}` };
}
