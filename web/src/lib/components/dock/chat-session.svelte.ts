/**
 * One chat as both of its faces read it: the dock's ChatView and the Cat tutor's stage. Its messages and the ones
 * still streaming, whether the agent works or waits, which lesson step listens, the stuck ladder, and the learner's
 * draft with Send and Stop.
 */
import { api } from '#lib/api/client.ts';
import { live, message, type CourseStore } from '#lib/api/events.svelte.ts';
import type { Chat, ChatMessage, StuckRung } from '#lib/api/bindings.ts';
import { lessonDone } from '#lib/actions.ts';
import { ui } from '#lib/ui.svelte.ts';

export class ChatSession {
	#store: () => CourseStore;
	#chat: () => Chat;

	constructor(store: () => CourseStore, chat: () => Chat) {
		this.#store = store;
		this.#chat = chat;
	}

	get store(): CourseStore {
		return this.#store();
	}
	get chat(): Chat {
		return this.#chat();
	}

	res = $derived(this.store.messagesOf(this.chat.id));
	messages = $derived(this.res.value ?? []);
	streaming = $derived(
		Object.entries(this.store.streaming)
			.filter(([id, s]) => s.chatId === this.chat.id && !this.messages.some((m) => m.id === id))
			.map(([id, s]) => ({ id, text: s.text }))
	);
	working = $derived(this.chat.status === 'working');
	agentOff = $derived(live.agent.value?.available === false);
	/** the lesson plan is pinned over the log, not shown in it */
	log = $derived(this.messages.filter((m) => !m.outline));
	outline = $derived(this.messages.findLast((m) => m.outline)?.outline ?? null);
	openWidget = $derived(this.messages.some((m) => m.widget && !m.widget.reply));
	/** a waiting lesson step still takes words: only an open question holds the composer */
	locked = $derived(this.agentOff || (this.chat.status === 'asking' && this.openWidget));
	lessonWaits = $derived(this.chat.status === 'asking' && !this.openWidget);
	/** the step the tutor listens to: the newest, unanswered, with no question open after it */
	liveLesson = $derived.by(() => {
		if (this.working || this.openWidget) return null;
		const last = this.messages.findLast((m) => m.lesson)?.lesson;
		return last && !last.response ? last.id : null;
	});
	/** the lesson is over (plan done, or the unit mastered): the Tutor offers what to learn next */
	finished = $derived(this.chat.role === 'tutor' && !this.working && this.chat.status !== 'asking' && lessonDone(this.store, this.chat));
	/** the stuck ladder climbs across the tutor's retries of a problem: hint, next step, solution, then afresh */
	rungs = $derived.by(() => {
		const out = new Map<string, StuckRung>();
		let prev: StuckRung | null = null;
		for (const m of this.messages) {
			if (!m.widget) continue;
			out.set(m.widget.id, prev === 'hint' ? 'step' : prev === 'step' ? 'solution' : 'hint');
			prev = m.widget.reply?.stuck ?? null;
		}
		return out;
	});

	text = $state('');
	sending = $state(false);
	sendError = $state<string | null>(null);

	/** Sends the draft; true once it is sent. */
	async send(): Promise<boolean> {
		const t = this.text.trim();
		if (!t || this.sending) return false;
		this.sending = true;
		this.sendError = null;
		try {
			await api.send(this.chat.id, { text: t });
			this.text = '';
			return true;
		} catch (err) {
			this.sendError = message(err);
			return false;
		} finally {
			this.sending = false;
		}
	}

	async stop() {
		try {
			await api.stop(this.chat.id);
		} catch (err) {
			ui.say(`Couldn’t stop it: ${message(err)}`);
		}
	}

	/** "Why does that work?" under a lesson step: a side thread on that step in a new tab; the lesson keeps waiting. */
	async whyBranch(m: ChatMessage) {
		const l = m.lesson;
		if (!l) return;
		const excerpt = `${l.title}: ${l.explanation}`.slice(0, 600);
		const c = await api.branch(this.chat.id, { messageId: m.id, excerpt, message: 'Why does that work?' });
		this.store.upsertChat(c);
		ui.dock.open({ courseId: this.store.id, chatId: c.id });
	}
}
