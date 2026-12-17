/**
 * The id of the tutor's latest message when it ends on a question the learner hasn't answered yet (tool lines in
 * between don't count), else null: where "Just tell me" goes.
 */
export function lastQuestion(log: readonly { id: string; author: string; text: string }[]): string | null {
	for (let i = log.length - 1; i >= 0; i--) {
		const m = log[i];
		if (m.author === 'system') continue;
		if (m.author !== 'agent') return null;
		return m.text.trimEnd().endsWith('?') ? m.id : null;
	}
	return null;
}
