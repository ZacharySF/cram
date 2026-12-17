/**
 * What `lastSeen` (last.svelte.ts) keeps per course, and which saved values it still reads: anything else saved under
 * its key (an older kind, a broken value) is no last thing, so Continue never offers it.
 */
export type Last =
	| { kind: 'chat'; chatId: string; at: number }
	| { kind: 'quiz'; quizId: string; at: number }
	| { kind: 'prime'; at: number }
	/** `query`: the review URL's search (`?units=…`); `left`: cards left in its queue, `null` until it loaded. */
	| { kind: 'review'; query: string; left: number | null; at: number };

export function valid(v: unknown): v is Last {
	if (!v || typeof v !== 'object') return false;
	const l = v as Record<string, unknown>;
	if (typeof l.at !== 'number') return false;
	switch (l.kind) {
		case 'chat':
			return typeof l.chatId === 'string';
		case 'quiz':
			return typeof l.quizId === 'string';
		case 'prime':
			return true;
		case 'review':
			return typeof l.query === 'string' && (l.left === null || typeof l.left === 'number');
		default:
			return false;
	}
}
