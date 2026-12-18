/*
 * A multiple-choice card as the writers store it: a basic card whose front is the question followed by a list
 * "- A. …", "- B. …", and whose back starts with the right letter. The Review page draws the choices itself (numbered,
 * pickable), so it splits the front here.
 */

export type Choices = { prompt: string; choices: string[] };

const ITEM = /^\s*[-*]\s+([A-Z])[.)]\s+(.*)$/;

/** The question and its choices (without their letters), or null when the front is not a lettered list A, B, C… */
export function splitChoices(front: string): Choices | null {
	const lines = front.split('\n');
	let start = -1;
	const choices: string[] = [];
	for (let i = 0; i < lines.length; i++) {
		const m = ITEM.exec(lines[i]);
		if (!m) {
			if (start >= 0 && lines[i].trim()) return null;
			continue;
		}
		if (m[1] !== String.fromCharCode(65 + choices.length)) return null;
		if (start < 0) start = i;
		choices.push(m[2].trim());
	}
	if (choices.length < 2) return null;
	return { prompt: lines.slice(0, start).join('\n').trim(), choices };
}

/** Which choice the back names ("D. …", "D) …", "D: …" or a lone "D"), or null; the word "A" names none. */
export function rightChoice(back: string, count: number): number | null {
	const m = /^\s*([A-Z])(?:[.):]|\s*$)/.exec(back);
	if (!m) return null;
	const i = m[1].charCodeAt(0) - 65;
	return i < count ? i : null;
}

/** What a pick records as the review's response, as the card wrote it ("C. …"); nothing picked records nothing. */
export function pickResponse(mc: Choices, picked: number | null): string {
	return picked === null ? '' : `${String.fromCharCode(65 + picked)}. ${mc.choices[picked]}`;
}

/**
 * A digit pressed on the front of a card with `choices` choices (0 for none): 1 up to their number picks one; without
 * choices, when how sure is asked, 1–9 and 0 (10) set it. Anything else is not the front's.
 */
export function frontDigit(key: string, choices: number, askSure: boolean): { pick: number } | { sure: number } | null {
	if (!/^[0-9]$/.test(key)) return null;
	const n = Number(key);
	if (choices) return n >= 1 && n <= choices ? { pick: n - 1 } : null;
	return askSure ? { sure: n === 0 ? 10 : n } : null;
}
