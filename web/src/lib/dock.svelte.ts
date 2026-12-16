/**
 * The agent dock's state, per course: its tabs (chats, or a view such as Find what you know), the one showing, and
 * how big it is. Sizes: `closed`; `side`, a column of `width` px beside the screen; `half`, the screen and the dock
 * side by side; `full`, the dock over the whole screen. Everything is remembered per course on this computer.
 *
 * Every screen opens things here with `ui.dock.open({ chatId })` or `ui.dock.open({ view: 'priming', size: 'full' })`;
 * the course shell renders it (Dock.svelte). On phones any open size is a full-screen layer. While the Cat tutor easter
 * egg is on, a tutor chat the learner opens shows on the cat's stage over the course (`stage`, CatStage.svelte);
 * closing the stage leaves it in the dock.
 */
import { goto } from '$app/navigation';
import { page } from '$app/state';
import type { DockViewId } from './components/dock/views.ts';
import { theme } from './dx/theme.svelte.ts';

/** The course screens that carry the dock (the course shell); from anywhere else, opening it goes to the map. */
const SHELL = /^\/c\/[^/]+(\/(plan|tutor|cram|insights|quizzes|settings|sources))?\/?$/;

export type DockSize = 'closed' | 'side' | 'half' | 'full';
export type OpenSize = Exclude<DockSize, 'closed'>;
/** A tab: a chat id, or `view:<id>` for a registered view. */
export type DockTab = string;
export type CourseDock = { tabs: DockTab[]; active: DockTab | null; size: DockSize; width: number; last: OpenSize };

export const DOCK_MIN = 320;
export const DOCK_DEFAULT = 440;
const KEY = 'cram.dock';
const SIZES: readonly DockSize[] = ['closed', 'side', 'half', 'full'];

export const viewTab = (v: DockViewId): DockTab => `view:${v}`;
/** The view a tab shows, or null for a chat. */
export const tabView = (t: DockTab): DockViewId | null => (t.startsWith('view:') ? (t.slice(5) as DockViewId) : null);

function saved(): Record<string, CourseDock> {
	try {
		const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
		if (!v || typeof v !== 'object') return {};
		const out: Record<string, CourseDock> = {};
		for (const [course, d] of Object.entries(v as Record<string, Partial<CourseDock>>)) {
			if (!d || !Array.isArray(d.tabs)) continue;
			const tabs = d.tabs.filter((t): t is string => typeof t === 'string');
			const size = SIZES.includes(d.size as DockSize) ? (d.size as DockSize) : 'side';
			const last = d.last && d.last !== ('closed' as DockSize) && SIZES.includes(d.last) ? d.last : 'side';
			out[course] = {
				tabs,
				active: typeof d.active === 'string' && tabs.includes(d.active) ? d.active : (tabs.at(-1) ?? null),
				size,
				width: typeof d.width === 'number' && Number.isFinite(d.width) ? Math.max(DOCK_MIN, d.width) : DOCK_DEFAULT,
				last
			};
		}
		return out;
	} catch {
		return {};
	}
}

export class Dock {
	courses = $state<Record<string, CourseDock>>(saved());
	/** The tab whose message box takes the cursor as soon as it shows (then cleared). */
	focusTab = $state<DockTab | null>(null);
	/** Phones: the dock is a full-screen layer, up or not; the sizes are the laptop's and stay as they were. */
	phone = $state(false);
	layer = $state(false);
	/** The chat on the Cat tutor's stage, while the egg is on; the stage shows it only for a tutor chat. */
	stage = $state<{ courseId: string; chatId: string } | null>(null);

	constructor() {
		if (typeof matchMedia === 'undefined') return;
		const mq = matchMedia('(max-width: 760px)');
		this.phone = mq.matches;
		mq.addEventListener('change', () => (this.phone = mq.matches));
	}

	/** The course's dock as it is, for reading (a course seen for the first time: at the side, no tabs yet). */
	at(courseId: string): CourseDock {
		return this.courses[courseId] ?? { tabs: [], active: null, size: 'side', width: DOCK_DEFAULT, last: 'side' };
	}

	/** The course's dock, for changing: created on first use. */
	of(courseId: string): CourseDock {
		return (this.courses[courseId] ??= this.at(courseId));
	}

	/** The chat showing in the course's dock, if a chat is showing. */
	activeChat(courseId: string): string | null {
		const a = this.courses[courseId]?.active ?? null;
		return a && !tabView(a) ? a : null;
	}

	isOpen(courseId: string): boolean {
		return this.phone ? this.layer : (this.courses[courseId]?.size ?? 'side') !== 'closed';
	}

	/**
	 * Opens the dock (at `size`, else the size it last had) on a chat or a view, adding its tab when it is new. With
	 * neither it just opens. `focus` puts the cursor in the chat's message box. The course is the one on screen
	 * unless given; from a screen without the dock (a quiz, a review, Home) it goes to the course's map first.
	 */
	open(o: { courseId?: string; chatId?: string; view?: DockViewId; size?: OpenSize; focus?: boolean } = {}) {
		const courseId = o.courseId ?? page.params.id;
		if (!courseId) return;
		const d = this.of(courseId);
		const tab = o.chatId ?? (o.view ? viewTab(o.view) : null);
		if (tab) {
			if (!d.tabs.includes(tab)) d.tabs.push(tab);
			d.active = tab;
		}
		if (o.chatId) this.#onStage(courseId, o.chatId);
		if (this.phone) this.layer = true;
		else this.resize(courseId, o.size ?? (d.size === 'closed' ? d.last : d.size));
		if (o.focus && d.active) this.focusTab = d.active;
		this.save();
		const here = page.url.pathname;
		if (!here.startsWith(`/c/${courseId}`) || !SHELL.test(here)) void goto(`/c/${courseId}`);
	}

	/** Shows a tab that is already open. */
	show(courseId: string, tab: DockTab) {
		const d = this.of(courseId);
		if (!d.tabs.includes(tab)) d.tabs.push(tab);
		d.active = tab;
		this.save();
	}

	/** The learner picked a tab (or a chat in All chats): shows it, and a tutor chat on the cat's stage while that is on. */
	pick(courseId: string, tab: DockTab) {
		this.show(courseId, tab);
		if (!tabView(tab)) this.#onStage(courseId, tab);
	}

	#onStage(courseId: string, chatId: string) {
		if (theme.cat) this.stage = { courseId, chatId };
	}

	/** Closes a tab; the one beside it shows. */
	closeTab(courseId: string, tab: DockTab) {
		const d = this.of(courseId);
		const i = d.tabs.indexOf(tab);
		if (i < 0) return;
		d.tabs.splice(i, 1);
		if (d.active === tab) d.active = d.tabs[Math.min(i, d.tabs.length - 1)] ?? null;
		this.save();
	}

	resize(courseId: string, size: DockSize) {
		const d = this.of(courseId);
		d.size = size;
		if (size !== 'closed') d.last = size;
		this.save();
	}

	/** The side column's width, after a drag. */
	setWidth(courseId: string, width: number) {
		const d = this.of(courseId);
		d.width = Math.max(DOCK_MIN, Math.round(width));
		d.size = 'side';
		d.last = 'side';
	}

	close(courseId: string) {
		if (this.phone) this.layer = false;
		else this.resize(courseId, 'closed');
	}

	/** Open it as it last was, or close it. */
	toggle(courseId: string) {
		if (this.isOpen(courseId)) this.close(courseId);
		else this.open({ courseId });
	}

	save() {
		try {
			localStorage.setItem(KEY, JSON.stringify(this.courses));
		} catch {
			// not persisted; fine for this tab
		}
	}
}
