import { goto } from '$app/navigation';
import { page } from '$app/state';
import type { Chat, ChatMessage, CourseGraph } from '#lib/api/bindings.ts';
import { live } from '#lib/api/events.svelte.ts';
import { ui } from '#lib/ui.svelte.ts';

/**
 * Builds started from New course, for "We'll let you know": while one runs the quiet view can be left, and when
 * the builder finishes (or stops, or asks something) a notice says so from any screen. Kept in localStorage so a
 * reload goes on watching.
 */

const KEY = 'cram.building';

type Watch = { courseId: string; chatId: string; title: string };

function saved(): Watch[] {
	try {
		const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
		return Array.isArray(v) ? v.filter((w): w is Watch => !!w && typeof w.courseId === 'string' && typeof w.chatId === 'string' && typeof w.title === 'string') : [];
	} catch {
		return [];
	}
}

let watching = $state<Watch[]>(saved());

function save() {
	try {
		localStorage.setItem(KEY, JSON.stringify(watching));
	} catch {
		// not kept across a reload; this tab still watches
	}
}

/** Watches a build until it ends; its quiet view is `/c/<course>/building`. */
export function watchBuild(courseId: string, chatId: string, title: string) {
	watching = [...watching.filter((w) => w.courseId !== courseId), { courseId, chatId, title }];
	save();
}

export const buildPath = (courseId: string) => `/c/${courseId}/building`;

/** Where a build stands, from its chat (status and tool lines) and the map it is growing. */
export type BuildState = {
	phase: 'starting' | 'working' | 'ready' | 'asking' | 'error';
	/** The one status line. */
	line: string;
	/** Minutes left, a rough estimate; null when it can't be said ("almost there", or done). */
	left: number | null;
	units: number;
	cards: number;
};

/** Minutes a build takes, roughly: three to start, about one a file, half one a link, three more to find videos. */
export function estimate(files: number, links: number, videos: boolean): number {
	return Math.round(3 + files + links / 2 + (videos ? 3 : 0));
}

/**
 * The status line and time estimate. The estimate starts from the material (`estimate`) and, once cards are being
 * written, follows how fast the units fill.
 */
export function buildState(chat: Chat | undefined, graph: CourseGraph | undefined, messages: ChatMessage[], now: number): BuildState {
	const units = graph?.units.length ?? 0;
	const states = graph?.states ?? [];
	const cards = states.reduce((n, s) => n + s.cardsTotal, 0);
	const notes = messages.filter((m) => m.tool).map((m) => m.tool!);
	const asked = messages.find((m) => m.author === 'learner')?.text ?? '';
	const videos = /^Videos:/m.test(asked);
	const files = graph?.sources.filter((s) => s.kind !== 'link').length ?? 0;
	const links = graph?.sources.filter((s) => s.kind === 'link').length ?? 0;
	const status = chat?.status;
	if (status === 'error') return { phase: 'error', line: chat?.error || 'omp stopped before the map was done.', left: null, units, cards };
	if (status === 'asking') return { phase: 'asking', line: 'omp has a question for you.', left: null, units, cards };
	const ran = notes.length > 0 || units > 0 || messages.some((m) => m.author === 'agent');
	if (chat && status !== 'working' && ran) {
		return { phase: 'ready', line: units ? `Your map is ready: ${units} units, ${cards} cards.` : 'omp is done.', left: null, units, cards };
	}
	const last = notes.at(-1);
	const reads = notes.filter((n) => n.name === 'read').length;
	let line = 'omp is getting ready to read your material';
	if (last) {
		if (last.name === 'read' && units) line = `omp is laying out the map: ${units} units`;
		else if (last.name === 'read') line = files > 1 ? `omp is reading your files, ${Math.min(reads, files)} of ${files}` : `omp is reading: ${last.summary.replace(/^Read /, '')}`;
		else if (last.name === 'web_search') line = videos ? `omp is looking for videos: ${last.summary.replace(/^Searched the web for /, '')}` : last.summary;
		else if (last.name === 'add_link') line = last.summary;
		else if (last.name === 'add_cards' || last.name === 'update_card') line = `omp is writing cards: ${cards} so far`;
		else if (last.name === 'create_units' || last.name === 'update_unit' || last.name === 'link_prereqs') line = `omp is laying out the map: ${units} units`;
		else line = last.summary;
	} else if (files || links) line = `omp is reading your material`;
	const elapsed = (now - (chat?.createdAt ?? now)) / 60_000;
	let left: number | null = Math.ceil(estimate(files, links, videos) - elapsed);
	const filled = states.filter((s) => s.cardsTotal > 0).length;
	if (units && filled) {
		const firstUnit = Math.min(...(graph?.units.map((u) => u.createdAt) ?? [now]));
		const since = (now - firstUnit) / 60_000;
		left = Math.ceil((since * (units - filled)) / filled + (videos ? 1 : 0));
	}
	if (left !== null && left < 1) left = null;
	return { phase: chat ? 'working' : 'starting', line, left, units, cards };
}

/** Says so when a watched build ends while its quiet view isn't showing. */
function notify() {
	for (const w of watching) {
		const store = live.course(w.courseId);
		store.graph.ensure();
		// a course deleted (or from another server) stops being watched, quietly
		const gone = !!store.graph.error && !store.graph.value;
		const chat = store.chats.find((c) => c.id === w.chatId);
		if (!gone && (!chat || chat.status === 'working')) continue;
		watching = watching.filter((x) => x !== w);
		save();
		if (gone || !chat || page.url.pathname === buildPath(w.courseId)) continue;
		const status = chat.status;
		const toChat = status === 'asking' || status === 'error';
		const open = { label: toChat ? 'Open the chat' : 'Open the map', run: () => (toChat ? ui.dock.open({ courseId: w.courseId, chatId: w.chatId }) : void goto(`/c/${w.courseId}`)) };
		if (status === 'error') ui.say(`The build for ${w.title} stopped.`, open);
		else if (status === 'asking') ui.say(`omp has a question about ${w.title}.`, open);
		else ui.say(`${w.title} is ready.`, open);
	}
}

$effect.root(() => {
	$effect(() => notify());
});
