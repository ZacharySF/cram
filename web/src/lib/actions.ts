/**
 * The study actions several screens share: learn a unit with the tutor, review a branch, set up a quiz, and the one
 * "Begin" step for today. Failures surface as a notice with the server's words, never silently.
 */
import { goto } from '$app/navigation';
import { api } from './api/client.ts';
import type { CourseStore } from './api/events.svelte.ts';
import { message } from './api/events.svelte.ts';
import type { ChatRole, QuizKind } from './api/bindings.ts';
import { defaultQuizConfig, topoOrder } from './model.ts';
import { minutes } from './format.ts';
import { ui } from './ui.svelte.ts';

/** Opens the latest tutor chat for a unit, or starts one (and marks the unit started). */
export async function learnWithTutor(store: CourseStore, unitId: string): Promise<void> {
	const g = store.graph.value;
	const unit = g?.units.find((u) => u.id === unitId);
	if (!g || !unit) return;
	const existing = g.chats
		.filter((c) => c.role === 'tutor' && c.parentId === null && c.unitIds.includes(unitId))
		.sort((a, b) => b.updatedAt - a.updatedAt)[0];
	if (existing) {
		ui.openChat(store.id, existing.id);
		return;
	}
	try {
		// an empty first message: the server starts teaching on its own
		const chat = await api.createChat({ courseId: store.id, role: 'tutor', unitIds: [unitId], message: '' });
		store.upsertChat(chat);
		ui.openChat(store.id, chat.id);
		if (unit.startedAt === null) void api.startUnit(unitId).catch(() => undefined);
	} catch (e) {
		ui.say(`Couldn’t start the tutor: ${message(e)}`, { label: 'Retry', run: () => void learnWithTutor(store, unitId) });
	}
}

/** A chat of any role attached to units, with an optional first message. */
export async function startChat(store: CourseStore, role: ChatRole, unitIds: string[], text: string): Promise<void> {
	try {
		const chat = await api.createChat({ courseId: store.id, role, unitIds, message: text });
		store.upsertChat(chat);
		ui.openChat(store.id, chat.id);
	} catch (e) {
		ui.say(`Couldn’t start the chat: ${message(e)}`);
		throw e;
	}
}

export function reviewUnits(courseId: string, unitIds: string[] = [], extra = false): void {
	const q = new URLSearchParams();
	if (unitIds.length) q.set('units', unitIds.join(','));
	if (extra) q.set('extra', '1');
	const s = q.toString();
	void goto(`/c/${courseId}/review${s ? `?${s}` : ''}`);
}

export function newQuiz(store: CourseStore, kind: QuizKind, unitIds: string[]): void {
	const course = store.graph.value?.course;
	if (!course) return;
	ui.quizSheet = { courseId: store.id, config: defaultQuizConfig(kind, unitIds, course) };
}

export type Step = { label: string; detail: string; run: () => void };

/**
 * The one next thing to do today: due reviews first, then the next unit to learn with the tutor, then a checkpoint,
 * then practice. Reads today's plan when it is loaded.
 */
export function nextStep(store: CourseStore): Step | null {
	const g = store.graph.value;
	if (!g) return null;
	const due = g.states.reduce((s, x) => s + x.cardsDue, 0);
	const today = store.plan.value?.days[0];
	if (due > 0) {
		const m = today?.items.find((i) => i.kind === 'review')?.minutes;
		return { label: 'Review', detail: m ? minutes(m) : 'what’s due', run: () => reviewUnits(store.id) };
	}
	const open = today?.items.filter((i) => !i.done) ?? [];
	const learn = open.find((i) => i.kind === 'learn' && i.unitId);
	const title = (id: string) => g.units.find((u) => u.id === id)?.title ?? 'the next unit';
	if (learn?.unitId) {
		const uid = learn.unitId;
		return { label: 'Learn', detail: title(uid), run: () => void learnWithTutor(store, uid) };
	}
	const statusOf = (id: string) => g.states.find((s) => s.unitId === id)?.status;
	const order = topoOrder(g.units, g.prereqs);
	if (!today) {
		const next = order.find((id) => statusOf(id) === 'learning' || statusOf(id) === 'ready');
		if (next) return { label: 'Learn', detail: title(next), run: () => void learnWithTutor(store, next) };
	}
	const check = open.find((i) => i.kind === 'checkpoint' && i.unitId);
	if (check?.unitId) {
		const uid = check.unitId;
		return { label: 'Checkpoint', detail: title(uid), run: () => newQuiz(store, 'checkpoint', [uid]) };
	}
	if (open.some((i) => i.kind === 'mock')) return { label: 'Mock exam', detail: 'the whole course', run: () => newQuiz(store, 'mock', []) };
	const fading = g.states.filter((s) => s.status === 'fading').map((s) => s.unitId);
	if (fading.length) return { label: 'Review', detail: 'fading units', run: () => reviewUnits(store.id, fading, true) };
	if (!g.units.length) return null;
	return { label: 'Practice', detail: 'your weak spots', run: () => newQuiz(store, 'practice', []) };
}
