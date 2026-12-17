// The Quizzes page: quizzes grouped by kind, with short titles and meta lines.
import type { Quiz, QuizKind } from '#lib/api/bindings.ts';
import { shortDate } from '#lib/format.ts';

/** Group order: what he takes most first. */
export const KIND_ORDER: readonly QuizKind[] = ['practice', 'checkpoint', 'mock', 'placement', 'pretest'];

export type QuizGroup = { kind: QuizKind; quizzes: Quiz[] };

/** Quizzes by kind in `KIND_ORDER`, newest first in each; kinds with none are left out. */
export function groupQuizzes(quizzes: readonly Quiz[]): QuizGroup[] {
	const rank = (k: QuizKind) => {
		const i = KIND_ORDER.indexOf(k);
		return i < 0 ? KIND_ORDER.length : i;
	};
	const groups = new Map<QuizKind, Quiz[]>();
	for (const q of quizzes) {
		const list = groups.get(q.config.kind);
		if (list) list.push(q);
		else groups.set(q.config.kind, [q]);
	}
	return [...groups]
		.sort(([a], [b]) => rank(a) - rank(b))
		.map(([kind, list]) => ({ kind, quizzes: list.sort((a, b) => b.createdAt - a.createdAt) }));
}

/** "Practice: Limits" under the Practice heading reads "Limits". */
export function shortTitle(title: string, label: string): string {
	if (!title.toLowerCase().startsWith(label.toLowerCase())) return title;
	const rest = title.slice(label.length).replace(/^\s*[:—–-]\s*/, '');
	return rest && rest.length < title.length - label.length ? rest : title;
}

/** "Limits + 2 more · 8 questions · Dec 16"; the units only when the title doesn't already name them. */
export function shortMeta(m: { units: readonly string[]; title: string; count: number; auto: boolean; at: number }): string {
	const parts: string[] = [];
	const [first] = m.units;
	if (first && !m.title.includes(first)) parts.push(m.units.length > 1 ? `${first} + ${m.units.length - 1} more` : first);
	parts.push(m.auto ? 'Auto' : `${m.count} question${m.count === 1 ? '' : 's'}`);
	parts.push(shortDate(m.at));
	return parts.join(' · ');
}

/**
 * A quiz's name on the list. Titles are stored when the quiz is made, from the unit names of the time; a generated
 * "Kind: units" title is rebuilt from the units' current titles. Whole-course quizzes and quizzes with a name of
 * their own ("Prove it") keep theirs.
 */
export function quizName(title: string, label: string, units: readonly string[]): string {
	const [first] = units;
	if (!first || !title.toLowerCase().startsWith(label.toLowerCase())) return shortTitle(title, label);
	return units.length > 1 ? `${first} + ${units.length - 1} more` : first;
}
