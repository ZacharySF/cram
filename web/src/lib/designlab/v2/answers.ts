/*
 * The design lab's answers, as plain functions: picking, comments and pins, progress, the next open question, which
 * sections show, and which copy of the answers wins on load. Every function returns a new value and never changes what
 * it was given.
 */
import type { LabAnswer, LabComment, LabResponses } from '../../api/bindings.ts';
import type { LabSection } from './types.ts';

export type Answers = LabResponses['answers'];
export type Progress = { answered: number; total: number };

/** Where a question's answer is stored. */
export const answerKey = (sectionId: string, questionId: string) => `${sectionId}/${questionId}`;

export const emptyResponses = (): LabResponses => ({ updatedAt: 0, done: false, answers: {} });

const blank = (): LabAnswer => ({ picked: [], note: '', more: false, at: 0, comments: [] });

/** Its comments; none on an answer saved before comments existed. */
export const commentsOf = (a: LabAnswer | undefined): LabComment[] => a?.comments ?? [];

/**
 * Clicks option `id`: on a single-pick question it becomes the one pick (or clears, if it was it); on a multi-pick
 * one it joins or leaves the mix. A pick turns "show me more" off.
 */
export function pick(a: LabAnswer | undefined, id: string, multi: boolean, at: number): LabAnswer {
	const was = a ?? blank();
	const on = was.picked.includes(id);
	const picked = multi ? (on ? was.picked.filter((p) => p !== id) : [...was.picked, id]) : on ? [] : [id];
	return { ...was, picked, more: picked.length ? false : was.more, at };
}

/** "None of these, show me more": turning it on drops the picks. */
export function setMore(a: LabAnswer | undefined, more: boolean, at: number): LabAnswer {
	const was = a ?? blank();
	return { ...was, more, picked: more ? [] : was.picked, at };
}

export function setNote(a: LabAnswer | undefined, note: string, at: number): LabAnswer {
	return { ...(a ?? blank()), note, at };
}

/** Any response counts: a pick, "show me more", a note, or a comment. */
export const isAnswered = (a: LabAnswer | undefined) =>
	!!a && (a.picked.length > 0 || a.more || a.note.trim() !== '' || commentsOf(a).length > 0);

/** A pin: a comment at a place on an option's preview, numbered from 1 across the question in the order dropped. */
export type Pin = { index: number; number: number; option: string; x: number; y: number; text: string };

const isPin = (c: LabComment): c is LabComment & { option: string; x: number; y: number } =>
	c.option !== null && c.x !== null && c.y !== null;

const inside = (v: number) => Math.round(Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0)) * 10000) / 10000;

/** Where a click at (`clientX`, `clientY`) landed in `box`, as fractions of it (0 to 1, four decimals). */
export function fraction(box: { left: number; top: number; width: number; height: number }, clientX: number, clientY: number) {
	return {
		x: box.width > 0 ? inside((clientX - box.left) / box.width) : 0,
		y: box.height > 0 ? inside((clientY - box.top) / box.height) : 0
	};
}

/** The question's pins (only `option`'s when given), each keeping its number among all of them. */
export function pins(a: LabAnswer | undefined, option?: string): Pin[] {
	const all: Pin[] = [];
	commentsOf(a).forEach((c, index) => {
		if (isPin(c)) all.push({ index, number: all.length + 1, option: c.option, x: c.x, y: c.y, text: c.text });
	});
	return option === undefined ? all : all.filter((p) => p.option === option);
}

/** Drops a pin saying `text` on option `option` at (`x`, `y`); empty text drops nothing. */
export function addPin(a: LabAnswer | undefined, option: string, x: number, y: number, text: string, at: number): LabAnswer {
	const was = a ?? blank();
	const t = text.trim();
	if (!t) return was;
	return { ...was, comments: [...commentsOf(was), { option, x: inside(x), y: inside(y), text: t, at }], at };
}

/** Rewrites comment `index`; empty text deletes it. */
export function editComment(a: LabAnswer | undefined, index: number, text: string, at: number): LabAnswer {
	const was = a ?? blank();
	const t = text.trim();
	if (!t) return removeComment(was, index, at);
	if (!commentsOf(was)[index]) return was;
	return { ...was, comments: commentsOf(was).map((c, i) => (i === index ? { ...c, text: t, at } : c)), at };
}

export function removeComment(a: LabAnswer | undefined, index: number, at: number): LabAnswer {
	const was = a ?? blank();
	if (!commentsOf(was)[index]) return was;
	return { ...was, comments: commentsOf(was).filter((_, i) => i !== index), at };
}

const isOnOption = (c: LabComment, option: string) => c.option === option && c.x === null && c.y === null;

/** The one-line comment on option `option` as a whole; '' when there is none. */
export const optionComment = (a: LabAnswer | undefined, option: string) =>
	commentsOf(a).find((c) => isOnOption(c, option))?.text ?? '';

/** Sets the comment on option `option` as a whole, in place of the one before; empty text clears it. */
export function setOptionComment(a: LabAnswer | undefined, option: string, text: string, at: number): LabAnswer {
	const was = a ?? blank();
	const t = text.trim();
	const list = commentsOf(was);
	const i = list.findIndex((c) => isOnOption(c, option));
	if (!t) return i < 0 ? was : removeComment(was, i, at);
	const c: LabComment = { option, x: null, y: null, text: t, at };
	return { ...was, comments: i < 0 ? [...list, c] : list.map((old, j) => (j === i ? c : old)), at };
}

/** Where (`x`, `y`) sits in words, by thirds: "near the top left", "near the middle". */
export function place(x: number, y: number) {
	const row = y < 1 / 3 ? 'top' : y > 2 / 3 ? 'bottom' : '';
	const col = x < 1 / 3 ? 'left' : x > 2 / 3 ? 'right' : '';
	return `near the ${[row, col].filter(Boolean).join(' ') || 'middle'}`;
}

/** Every comment in words for the summary: the pins by number, then the comments on whole options, then the rest. */
export function commentLines(a: LabAnswer | undefined): string[] {
	const list = commentsOf(a);
	return [
		...pins(a).map((p) => `Pin ${p.number} on ${p.option}, ${place(p.x, p.y)}: “${p.text}”`),
		...list.filter((c) => !isPin(c) && c.option !== null).map((c) => `On ${c.option}: “${c.text}”`),
		...list.filter((c) => c.option === null).map((c) => `“${c.text}”`)
	];
}

export function sectionProgress(s: LabSection, answers: Answers): Progress {
	const answered = s.questions.filter((q) => isAnswered(answers[answerKey(s.id, q.id)])).length;
	return { answered, total: s.questions.length };
}

export function progress(sections: LabSection[], answers: Answers): Progress {
	return sections.map((s) => sectionProgress(s, answers)).reduce((t, p) => ({ answered: t.answered + p.answered, total: t.total + p.total }), { answered: 0, total: 0 });
}

/**
 * The first unanswered question after `from` (a key; the top when absent or unknown), wrapping around to `from`
 * itself last; null when everything is answered.
 */
export function nextUnanswered(sections: LabSection[], answers: Answers, from?: string): string | null {
	const keys = sections.flatMap((s) => s.questions.map((q) => answerKey(s.id, q.id)));
	const at = from === undefined ? -1 : keys.indexOf(from);
	const order = [...keys.slice(at + 1), ...keys.slice(0, at + 1)];
	return order.find((k) => !isAnswered(answers[k])) ?? null;
}

/** The sections to show, by `order` then id: the `_` samples only while no real section exists. */
export function visibleSections(all: LabSection[]): LabSection[] {
	const real = all.filter((s) => !s.id.startsWith('_'));
	return [...(real.length ? real : all)].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}

/**
 * The answers to go on with, from the server's copy (null when it can't be reached) and this browser's (the mirror,
 * or what is on screen; null when there is none): each question's newer answer, and "done" from the newer copy.
 * `resave` when this browser holds something the server lacks (clicked while it was away), to send back.
 */
export function merge(server: LabResponses | null, local: LabResponses | null): { use: LabResponses; resave: boolean } {
	server = withComments(server);
	local = withComments(local);
	if (!server) return { use: local ?? emptyResponses(), resave: false };
	if (!local) return { use: server, resave: false };
	const answers = { ...server.answers };
	let resave = false;
	for (const [k, a] of Object.entries(local.answers)) {
		const there = server.answers[k];
		if (!there || a.at > there.at) {
			answers[k] = a;
			resave = true;
		}
	}
	const done = local.updatedAt > server.updatedAt ? local.done : server.done;
	resave ||= done !== server.done;
	return { use: resave ? { updatedAt: Math.max(server.updatedAt, local.updatedAt), done, answers } : server, resave };
}

/** `doc` with a comment list on every answer, for copies saved before comments existed. */
function withComments(doc: LabResponses | null): LabResponses | null {
	if (!doc) return null;
	const answers = Object.fromEntries(Object.entries(doc.answers).map(([k, a]) => [k, { ...a, comments: commentsOf(a) }]));
	return { ...doc, answers };
}
