/*
 * Tutor habits, the pure parts the web needs: a finished quiz's objectives weakest first and its weakest spots, as
 * the final mixed test promises (one question per part plus one joining them, then where you are weakest). The habits
 * themselves live in crates/cram-core/src/habits.rs (served in GET /api/learning/catalog).
 */
import type { Answer, Question } from './api/bindings.ts';

/** One objective of a quiz: the mean score of its questions (`null` while any is still being graded). */
export type ObjectiveScore = { objective: string; score: number | null; n: number };

/**
 * A quiz's objectives, weakest first (ties in quiz order), those still being graded last. A question with no answer
 * counts as nothing right; one being graded waits.
 */
export function byObjective(questions: readonly Pick<Question, 'id' | 'objective'>[], answers: ReadonlyMap<string, Pick<Answer, 'score'>>): ObjectiveScore[] {
	const m = new Map<string, { sum: number; n: number; graded: number }>();
	for (const q of questions) {
		const a = answers.get(q.id);
		const o = m.get(q.objective) ?? { sum: 0, n: 0, graded: 0 };
		o.n++;
		if (a?.score != null) {
			o.sum += a.score;
			o.graded++;
		} else if (!a) o.graded++;
		m.set(q.objective, o);
	}
	const rows = [...m.entries()].map(([objective, o]) => ({ objective, score: o.graded === o.n ? o.sum / o.graded : null, n: o.n }));
	return rows.sort((a, b) => (a.score ?? 2) - (b.score ?? 2));
}

/** The weakest spots: the worst `n` objectives below full marks, weakest first. */
export function weakest(objs: readonly ObjectiveScore[], n = 3): Set<string> {
	return new Set(
		objs
			.filter((o) => o.score !== null && o.score < 1)
			.slice(0, n)
			.map((o) => o.objective)
	);
}
