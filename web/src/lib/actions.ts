/**
 * The study actions several screens share: learn a unit with the tutor, review a branch, set up a quiz, find what the
 * learner already knows, and the one "Begin" step for today. Failures surface as a notice with the server's words,
 * never silently.
 */
import { goto } from '$app/navigation';
import { page } from '$app/state';
import { api } from './api/client.ts';
import type { CourseStore } from './api/events.svelte.ts';
import { live, message } from './api/events.svelte.ts';
import type { ChatRole, PrimingMode, QuizKind } from './api/bindings.ts';
import { defaultQuizConfig, topoOrder } from './model.ts';
import { minutes } from './format.ts';
import { hasProgress, isOpen, primeMinutes, unproven } from './priming.ts';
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

/**
 * "Find what you know" over the whole course (no `unitIds`) or a unit and its branch, on the map. An open session is
 * resumed instead of starting a second one.
 */
export async function startPriming(store: CourseStore, unitIds: string[] = [], mode: PrimingMode | null = null): Promise<void> {
	const map = `/c/${store.id}`;
	const toMap = () => (page.url.pathname === map ? undefined : goto(map));
	if (isOpen(store.priming.value)) {
		await toMap();
		return;
	}
	try {
		const s = await api.startPriming(store.id, { unitIds, mode });
		store.primingResult = null;
		store.setPriming(s);
		ui.selected = [];
		void store.graph.load();
		await toMap();
	} catch (e) {
		ui.say(`Couldn’t start finding what you know: ${message(e)}`, { label: 'Retry', run: () => void startPriming(store, unitIds, mode) });
	}
}

/** "Skip, teach me everything": every unit stays new, and the offer goes away. */
export async function skipPriming(store: CourseStore): Promise<void> {
	try {
		const c = await api.skipPriming(store.id);
		const g = store.graph.value;
		if (g) g.course = c;
		void store.plan.load();
	} catch (e) {
		ui.say(`Couldn’t skip it: ${message(e)}`);
	}
}

/** Opens the unfinished Prove it quiz, or sets one up over the units marked Known when there isn't one. */
export async function openProveIt(store: CourseStore): Promise<void> {
	try {
		const list = store.quizzes.value ?? (store.quizzes.value = await api.quizzes(store.id));
		const quiz = list
			.filter((q) => q.config.kind === 'placement' && q.title.startsWith('Prove it') && q.status !== 'done' && q.status !== 'failed')
			.sort((a, b) => b.createdAt - a.createdAt)[0];
		if (quiz) {
			await goto(`/c/${store.id}/quiz/${quiz.id}`);
			return;
		}
	} catch (e) {
		ui.say(`Couldn’t open Prove it: ${message(e)}`);
		return;
	}
	const known = store.graph.value?.units.filter((u) => u.prior?.level === 'known' && !u.testedOut).map((u) => u.id) ?? [];
	newQuiz(store, 'placement', known);
}

export type Step = { label: string; detail: string; run: () => void };

/**
 * The one next thing to do today: finding what you know on a course that was never primed, then due reviews, then
 * Prove it, then the next unit to learn with the tutor, then a checkpoint, then practice. Reads today's plan when it
 * is loaded.
 */
export function nextStep(store: CourseStore): Step | null {
	const g = store.graph.value;
	if (!g) return null;
	const today = store.plan.value?.days[0];
	const open = today?.items.filter((i) => !i.done) ?? [];
	if (isOpen(store.priming.value)) return { label: 'Find what you know', detail: 'pick up where you left off', run: () => void startPriming(store) };
	const prime = open.find((i) => i.kind === 'prime');
	if (prime) {
		// a course under way only has the rest to find; the offer card says the same
		const units = hasProgress(g.units) ? unproven(g.units).length : g.units.length;
		const about = primeMinutes(units, live.agent.value?.available === false);
		return { label: 'Find what you know', detail: `about ${about} min`, run: () => void startPriming(store) };
	}
	const due = g.states.reduce((s, x) => s + x.cardsDue, 0);
	if (due > 0) {
		const m = today?.items.find((i) => i.kind === 'review')?.minutes;
		return { label: 'Review', detail: m ? minutes(m) : 'what’s due', run: () => reviewUnits(store.id) };
	}
	const prove = open.find((i) => i.kind === 'proveIt');
	if (prove) return { label: 'Prove it', detail: minutes(prove.minutes), run: () => void openProveIt(store) };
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
