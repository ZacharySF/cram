/**
 * App-wide UI state that crosses screens: the command palette, sheets (new course, new quiz, new chat, share,
 * import), the agent dock, the map selection and the one transient notice. Screens open sheets by setting these; the
 * shells render them.
 */
import type { ChatRole, QuizConfig } from './api/bindings.ts';

export type Notice = { text: string; action?: { label: string; run: () => void }; key: number };

const DOCK_KEY = 'cram.dock';

function savedDock(): { width: number; open: boolean } {
	try {
		const v: unknown = JSON.parse(localStorage.getItem(DOCK_KEY) ?? 'null');
		if (v && typeof v === 'object' && 'width' in v && 'open' in v && typeof v.width === 'number' && typeof v.open === 'boolean') return { width: v.width, open: v.open };
	} catch {
		// fall through to the defaults
	}
	return { width: 420, open: true };
}

class Ui {
	palette = $state(false);
	newCourse = $state(false);
	/** The New quiz sheet, prefilled. */
	quizSheet = $state<{ courseId: string; config: QuizConfig } | null>(null);
	/** The New chat sheet, attached to these units. */
	newChat = $state<{ courseId: string; unitIds: string[]; role: ChatRole } | null>(null);
	/** Begin's "How long do you have right now?", for this course. */
	howLong = $state<string | null>(null);
	/** The Share sheet, for this course. */
	share = $state<string | null>(null);
	/** The Import sheet; `file` when a `.cram` was dropped or picked before it opened. */
	importing = $state<{ file: File | null } | null>(null);
	/** Dock: wide-screen column width and whether it shows; on phones it is a full-screen layer. */
	dockOpen = $state(true);
	dockWidth = $state(420);
	/** Phone: the dock layer is up. */
	dockLayer = $state(false);
	/** Which chat the dock shows, per course. */
	chatFor = $state<Record<string, string | null>>({});
	/** Units selected on the map (Shift-click). */
	selected = $state<string[]>([]);
	notice = $state<Notice | null>(null);
	/** Set by the dock to focus its composer (`/`). */
	focusComposer = $state(0);
	/** Courses whose "Find what you know" card was closed with Not now; an import or an update brings it back. */
	offerClosed = $state<Record<string, boolean>>({});

	constructor() {
		const d = savedDock();
		this.dockWidth = Math.min(720, Math.max(300, d.width));
		this.dockOpen = d.open;
	}

	saveDock() {
		try {
			localStorage.setItem(DOCK_KEY, JSON.stringify({ width: this.dockWidth, open: this.dockOpen }));
		} catch {
			// not persisted; fine for this tab
		}
	}

	/** Opens the Import sheet, previewing `file` right away when one was dropped or picked. */
	openImport(file: File | null = null) {
		this.importing = { file };
	}

	say(text: string, action?: Notice['action']) {
		this.notice = { text, action, key: Date.now() };
	}

	/** Shows a chat in the dock (opening the dock, and the phone layer). */
	openChat(courseId: string, chatId: string) {
		this.chatFor[courseId] = chatId;
		this.dockOpen = true;
		this.dockLayer = true;
		this.saveDock();
	}
}

export const ui = new Ui();
