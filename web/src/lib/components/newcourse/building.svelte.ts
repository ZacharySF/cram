import { goto } from '$app/navigation';
import { page } from '$app/state';
import { live } from '#lib/api/events.svelte.ts';
import { ui } from '#lib/ui.svelte.ts';
import { stoppedByLearner } from './build-state.ts';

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
		else if (status === 'asking') ui.say(`CRAM has a question about ${w.title}.`, open);
		else if (stoppedByLearner(store.messagesOf(w.chatId).value ?? [])) ui.say(`You stopped the build for ${w.title}.`, open);
		else ui.say(`${w.title} is ready.`, open);
	}
}

$effect.root(() => {
	$effect(() => notify());
});
