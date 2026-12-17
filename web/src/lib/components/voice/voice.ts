/**
 * The textbook voice (docs/voice.md): one PDF book per course lends its way of writing (symbols, worked-example
 * layout, tone, names for rules) as a short card the tutor, the notes writer and the quiz writers follow. Turned on
 * from a book's row on Sources; the card and its switches live in Settings › Voice.
 */
import type { CourseVoice, Source } from '../../api/bindings.ts';

/**
 * Whether a source's row offers Voice: a book the server says can lend its voice (a PDF of 100 pages or more that
 * isn't a syllabus or a past exam), and always the voice's own book, so its state shows and it can be turned off.
 */
export const offersVoice = (v: CourseVoice | undefined, s: Source): boolean => !!v && (v.books.includes(s.id) || v.sourceId === s.id);

/** A course with Voice off, as the server says it. */
export const noVoice = (courseId: string): CourseVoice => ({
	courseId,
	sourceId: null,
	sourceName: '',
	status: 'off',
	card: '',
	error: '',
	read: '',
	tutor: true,
	notes: true,
	quizzes: true,
	startedAt: null,
	writtenAt: null,
	books: []
});

/** What a book's Voice chip does: turn Voice on, replace another book's card (asked first), turn it off, or wait. */
export type ChipAction = 'start' | 'replace' | 'off' | 'wait';

/** The chip's action on `s` while the course's card is `v` (`undefined` before it loads). */
export function chipAction(v: CourseVoice | undefined, s: Source): ChipAction {
	if (!v?.sourceId) return 'start';
	if (v.sourceId === s.id) return 'off';
	// one writer per course: another book's card is being written
	return v.status === 'writing' ? 'wait' : 'replace';
}

/** An edit of the card can be saved: it changes it, leaves something, and no rewrite is running to overwrite it. */
export const canSave = (v: CourseVoice, draft: string): boolean => v.status !== 'writing' && draft.trim() !== '' && draft.trim() !== v.card.trim();
