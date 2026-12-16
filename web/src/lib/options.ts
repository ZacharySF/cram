/**
 * A course's study options (Settings → How you study): with flashcards off it shows no card reviews and no place
 * for them; with the pretest off it never offers Find what you know, a pretest or a placement. The server plans and
 * counts the same way; turning an option back on brings everything back.
 */
import type { QuizKind } from './api/bindings.ts';

type Options = { settings: { flashcards?: boolean; pretest?: boolean } };

/** The options, on for a course saved before they existed. */
export function studies(course: Options): { flashcards: boolean; pretest: boolean } {
	return { flashcards: course.settings.flashcards !== false, pretest: course.settings.pretest !== false };
}

/** The course's places that are only about cards. */
const CARD_PLACES: Record<string, true> = { '/cram': true, '/review': true };

/** The course's places (sidebar, tab bar) it shows: without the card ones while flashcards are off. */
export function places<T extends { href: string }>(nav: readonly T[], course: Options): T[] {
	return studies(course).flashcards ? [...nav] : nav.filter((n) => !CARD_PLACES[n.href]);
}

/** The quiz kinds it offers: no pretest or placement while the pretest is off. */
export function quizKinds<K extends QuizKind>(kinds: readonly K[], course: Options): K[] {
	return studies(course).pretest ? [...kinds] : kinds.filter((k) => k !== 'pretest' && k !== 'placement');
}
