/**
 * App-wide UI state that crosses screens: the command palette, sheets (new course, quick cram, new quiz, new chat,
 * share, import), the agent dock (`ui.dock`, see dock.svelte.ts), the map selection and the one transient notice.
 * Screens open sheets by setting these; the shells render them.
 */
import type { ChatRole, QuizConfig } from './api/bindings.ts';
import { Dock } from './dock.svelte.ts';

export type Notice = { text: string; action?: { label: string; run: () => void }; key: number };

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
	/** The agent dock on the right of every course screen: its tabs and size, per course. */
	dock = new Dock();
	/** Units selected on the map (Shift-click). */
	selected = $state<string[]>([]);
	notice = $state<Notice | null>(null);
	/** Courses whose "Find what you know" card was closed with Not now; an import or an update brings it back. */
	offerClosed = $state<Record<string, boolean>>({});

	/** Opens the Import sheet, previewing `file` right away when one was dropped or picked. */
	openImport(file: File | null = null) {
		this.importing = { file };
	}

	say(text: string, action?: Notice['action']) {
		this.notice = { text, action, key: Date.now() };
	}
}

export const ui = new Ui();
