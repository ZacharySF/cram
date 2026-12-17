/**
 * The textbook voice (docs/voice.md): one PDF book per course lends its way of writing (symbols, worked-example
 * layout, tone, names for rules) as a short card the tutor, the notes writer and the quiz writers follow. Turned on
 * from a book's row on Sources; the card and its switches live in Settings › Voice.
 */
import type { CourseVoice, Source } from '../../api/bindings.ts';

/** A source that can lend its voice: a PDF file on this computer (the server reads its pages' text). */
export const isBook = (s: Source): boolean => s.kind !== 'link' && s.path !== '' && s.path.toLowerCase().endsWith('.pdf');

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
	writtenAt: null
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
