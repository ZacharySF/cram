/**
 * The last thing the learner was on in each course (a chat, a quiz, finding what you know, a review), so Begin can
 * say Continue and take them back. Only where and when is kept here, in localStorage (`cram.last.<courseId>`); whether
 * it is still unfinished is read from the server's state when it's used (`resumeStep` in actions.ts).
 */
import { untrack } from 'svelte';
import { valid, type Last } from './last.ts';

type Without<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
type Mark = Without<Last, 'at'>;

const PREFIX = 'cram.last.';

function saved(): Record<string, Last> {
	const out: Record<string, Last> = {};
	try {
		for (let i = 0; i < localStorage.length; i++) {
			const key = localStorage.key(i);
			if (!key?.startsWith(PREFIX)) continue;
			const v: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
			if (valid(v)) out[key.slice(PREFIX.length)] = v;
		}
	} catch {
		// unreadable: nothing to continue
	}
	return out;
}

class LastSeen {
	#by = $state<Record<string, Last>>(saved());

	of(courseId: string): Last | null {
		return this.#by[courseId] ?? null;
	}

	/** Records `m` as what the learner is on now. Safe to call from an effect: it never subscribes to what it writes. */
	mark(courseId: string, m: Mark): void {
		const l = { ...m, at: Date.now() } as Last;
		untrack(() => {
			this.#by[courseId] = l;
		});
		try {
			localStorage.setItem(PREFIX + courseId, JSON.stringify(l));
		} catch {
			// not persisted; fine for this tab
		}
	}

	/** Forgets the course's last thing when it is one of these chats (deleted): Continue no longer offers it. */
	forgetChats(courseId: string, chatIds: string[]): void {
		const l = this.#by[courseId];
		if (l?.kind !== 'chat' || !chatIds.includes(l.chatId)) return;
		delete this.#by[courseId];
		try {
			localStorage.removeItem(PREFIX + courseId);
		} catch {
			// gone for this tab anyway
		}
	}
}

export const lastSeen = new LastSeen();
