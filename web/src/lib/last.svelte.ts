/**
 * The last thing the learner was on in each course (a chat, a quiz, finding what you know, a cram session, a
 * review), so Begin can say Continue and take them back. Only where and when is kept here, in localStorage
 * (`cram.last.<courseId>`); whether it is still unfinished is read from the server's state when it's used
 * (`resumeStep` in actions.ts).
 */
import { untrack } from 'svelte';

export type Last =
	| { kind: 'chat'; chatId: string; at: number }
	| { kind: 'quiz'; quizId: string; at: number }
	| { kind: 'prime'; at: number }
	| { kind: 'cram'; at: number }
	/** `query`: the review URL's search (`?units=…`); `left`: cards left in its queue, `null` until it loaded. */
	| { kind: 'review'; query: string; left: number | null; at: number };

type Without<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
type Mark = Without<Last, 'at'>;

const PREFIX = 'cram.last.';

function valid(v: unknown): v is Last {
	if (!v || typeof v !== 'object') return false;
	const l = v as Record<string, unknown>;
	if (typeof l.at !== 'number') return false;
	switch (l.kind) {
		case 'chat':
			return typeof l.chatId === 'string';
		case 'quiz':
			return typeof l.quizId === 'string';
		case 'prime':
		case 'cram':
			return true;
		case 'review':
			return typeof l.query === 'string' && (l.left === null || typeof l.left === 'number');
		default:
			return false;
	}
}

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
}

export const lastSeen = new LastSeen();
