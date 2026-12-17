/**
 * A quiz's flagged questions, marked wrong or unclear by the learner while taking it (docs/architecture.md "Flagged
 * questions"). The server leaves them out of the score, the levels and readiness; here they are done without an
 * answer, and the results count them apart.
 */
import type { Question, Quiz } from './api/bindings.ts';

/** The next question after index `after` that is neither answered nor flagged, or -1. */
export function nextOpen(quiz: Quiz, after: number): number {
	const flagged = new Set(quiz.flagged ?? []);
	return quiz.questions.findIndex((q, i) => i > after && !flagged.has(q.id) && !quiz.answers.some((a) => a.questionId === q.id));
}

/** The results: the questions that count, the misses among them (unanswered, or graded below full), and how many were flagged. */
export function tally(quiz: Quiz): { counted: Question[]; misses: Question[]; flagged: number } {
	const flagged = new Set(quiz.flagged ?? []);
	const counted = quiz.questions.filter((q) => !flagged.has(q.id));
	const misses = counted.filter((q) => {
		const a = quiz.answers.find((x) => x.questionId === q.id);
		return !a || (a.score !== null && a.score < 1);
	});
	return { counted, misses, flagged: quiz.questions.length - counted.length };
}
