/**
 * App-wide UI state that crosses screens: the command palette, sheets (new course, quick cram, new quiz, new chat,
 * share, import), the Tutor section's open chats, the map selection and the one transient notice. Screens open sheets
 * by setting these; the shells render them.
 */
import { goto } from '$app/navigation';
import { page } from '$app/state';
import type { ChatRole, QuizConfig } from './api/bindings.ts';

export type Notice = { text: string; action?: { label: string; run: () => void }; key: number };

/** One half of the Tutor section: its chat tabs and the one showing. */
export type TutorPane = { tabs: string[]; active: string | null };

const TUTOR_KEY = 'cram.tutor';

function savedTutor(): Record<string, TutorPane[]> {
	try {
		const v: unknown = JSON.parse(localStorage.getItem(TUTOR_KEY) ?? 'null');
		if (!v || typeof v !== 'object') return {};
		const out: Record<string, TutorPane[]> = {};
		for (const [course, panes] of Object.entries(v)) {
			if (!Array.isArray(panes)) continue;
			const ok = panes
				.filter((p): p is TutorPane => p && Array.isArray(p.tabs) && p.tabs.every((t: unknown) => typeof t === 'string') && (p.active === null || typeof p.active === 'string'))
				.slice(0, 2);
			if (ok.length) out[course] = ok;
		}
		return out;
	} catch {
		return {};
	}
}

class Ui {
	palette = $state(false);
	newCourse = $state(false);
	/** The Quick cram sheet: one topic straight into a tutor chat. */
	quickCram = $state(false);
	/** The New quiz sheet, prefilled. */
	quizSheet = $state<{ courseId: string; config: QuizConfig } | null>(null);
	/** The New chat sheet, attached to these units. */
	newChat = $state<{ courseId: string; unitIds: string[]; role: ChatRole } | null>(null);
	/** Begin's "How long do you have right now?", for this course. */
	howLong = $state<string | null>(null);
	/** The What's next chooser, for this course. */
	whatsNext = $state<string | null>(null);
	/** The Share sheet, for this course. */
	share = $state<string | null>(null);
	/** The Import sheet; `file` when a `.cram` was dropped or picked before it opened. */
	importing = $state<{ file: File | null } | null>(null);
	/** The Tutor section per course: one pane, or two side by side after "New chat from this". */
	tutor = $state<Record<string, TutorPane[]>>({});
	/** Per course, the pane that last took a chat or the learner's focus: new chats from the Map land there. */
	tutorFocus = $state<Record<string, number>>({});
	/** Units selected on the map (Shift-click). */
	selected = $state<string[]>([]);
	notice = $state<Notice | null>(null);
	/** Bumped to focus the Tutor's composer (`/`). */
	focusComposer = $state(0);
	/** Courses whose "Find what you know" card was closed with Not now; an import or an update brings it back. */
	offerClosed = $state<Record<string, boolean>>({});

	constructor() {
		this.tutor = savedTutor();
	}

	/** The chat showing in each course's first Tutor pane. */
	get chatFor(): Record<string, string | null> {
		return Object.fromEntries(Object.entries(this.tutor).map(([c, panes]) => [c, panes[0]?.active ?? null]));
	}

	/** The chat showing in the course's focused Tutor pane. */
	activeChat(courseId: string): string | null {
		const panes = this.tutor[courseId];
		return panes?.[this.tutorFocus[courseId] ?? 0]?.active ?? panes?.[0]?.active ?? null;
	}

	/** Opens the Import sheet, previewing `file` right away when one was dropped or picked. */
	openImport(file: File | null = null) {
		this.importing = { file };
	}

	say(text: string, action?: Notice['action']) {
		this.notice = { text, action, key: Date.now() };
	}

	#panes(courseId: string): TutorPane[] {
		return (this.tutor[courseId] ??= [{ tabs: [], active: null }]);
	}

	#save() {
		try {
			localStorage.setItem(TUTOR_KEY, JSON.stringify(this.tutor));
		} catch {
			// not persisted; fine for this tab
		}
	}

	/**
	 * Makes a chat the one showing in the Tutor without going there: activates its tab wherever it is open, or adds
	 * it to the focused pane (or `pane`).
	 */
	showChat(courseId: string, chatId: string, pane?: number) {
		const panes = this.#panes(courseId);
		const at = pane ?? panes.findIndex((p) => p.tabs.includes(chatId));
		const i = at >= 0 && at < panes.length ? at : Math.min(this.tutorFocus[courseId] ?? 0, panes.length - 1);
		const p = panes[i];
		if (!p.tabs.includes(chatId)) p.tabs.push(chatId);
		p.active = chatId;
		this.tutorFocus[courseId] = i;
		this.#save();
	}

	/** Shows a chat in the Tutor section, going there from any screen of the course. */
	openChat(courseId: string, chatId: string) {
		this.showChat(courseId, chatId);
		this.goTutor(courseId);
	}

	/** Goes to the course's Tutor section unless it is already showing. */
	goTutor(courseId: string) {
		const to = `/c/${courseId}/tutor`;
		if (page.url.pathname !== to) void goto(to);
	}

	/** Opens a chat beside pane `from`: splits the Tutor in two, or uses the other half when it already is. */
	splitChat(courseId: string, chatId: string, from: number) {
		const panes = this.#panes(courseId);
		if (panes.length < 2) panes.push({ tabs: [], active: null });
		for (const p of panes) p.tabs = p.tabs.filter((t) => t !== chatId);
		for (const p of panes) if (p.active === chatId) p.active = p.tabs.at(-1) ?? null;
		this.showChat(courseId, chatId, from === 0 ? 1 : 0);
	}

	/** Closes a tab; a half left empty closes, and the Tutor is whole again. */
	closeTab(courseId: string, pane: number, chatId: string) {
		const panes = this.#panes(courseId);
		const p = panes[pane];
		if (!p) return;
		const i = p.tabs.indexOf(chatId);
		if (i < 0) return;
		p.tabs.splice(i, 1);
		if (p.active === chatId) p.active = p.tabs[Math.min(i, p.tabs.length - 1)] ?? null;
		if (panes.length > 1 && !p.tabs.length) this.closeSplit(courseId, pane);
		else this.#save();
	}

	/** Back to one pane: the closed half's tabs join the remaining one, whose chat keeps showing. */
	closeSplit(courseId: string, close = 1) {
		const panes = this.#panes(courseId);
		if (panes.length < 2) return;
		const [gone] = panes.splice(close, 1);
		const keep = panes[0];
		for (const t of gone.tabs) if (!keep.tabs.includes(t)) keep.tabs.push(t);
		keep.active ??= gone.active;
		this.tutorFocus[courseId] = 0;
		this.#save();
	}
}

export const ui = new Ui();
