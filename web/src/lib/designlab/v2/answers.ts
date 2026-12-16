/*
 * The design lab's answers, as plain functions: picking, progress, the next open question, which sections show, and
 * which copy of the answers wins on load. Every function returns a new value and never changes what it was given.
 */
import type { LabAnswer, LabResponses } from '../../api/bindings.ts';
import type { LabSection } from './types.ts';

export type Answers = LabResponses['answers'];
export type Progress = { answered: number; total: number };

/** Where a question's answer is stored. */
export const answerKey = (sectionId: string, questionId: string) => `${sectionId}/${questionId}`;

export const emptyResponses = (): LabResponses => ({ updatedAt: 0, done: false, answers: {} });

const blank = (): LabAnswer => ({ picked: [], note: '', more: false, at: 0 });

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

/** Any response counts: a pick, "show me more", or a note. */
export const isAnswered = (a: LabAnswer | undefined) => !!a && (a.picked.length > 0 || a.more || a.note.trim() !== '');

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
