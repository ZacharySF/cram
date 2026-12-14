/** How strict a tutor chat is, as the mode chip's three steps over the `push` dial (0–100). */
export const STRICT = [
	{ label: 'Gentle', value: 25 },
	{ label: 'Firm', value: 55 },
	{ label: 'Strict', value: 85 }
] as const;

export type StrictStep = (typeof STRICT)[number];

export function strictLevel(push: number): StrictStep {
	return push < 40 ? STRICT[0] : push < 70 ? STRICT[1] : STRICT[2];
}

/** "The Sparring Partner" → "Sparring Partner", for chips and menus. */
export function shortName(name: string): string {
	return name.replace(/^The\s+/, '');
}

/** The lab's length in whole minutes from its answers' times (rounded up; 0 with no answers). */
export function labMinutes(answers: readonly { ms: number }[]): number {
	const ms = answers.reduce((s, a) => s + a.ms, 0);
	return ms > 0 ? Math.max(1, Math.ceil(ms / 60_000)) : 0;
}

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
