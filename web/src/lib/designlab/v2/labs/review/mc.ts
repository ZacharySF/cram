/*
 * A multiple-choice card as the writers store it today: a basic card whose front is the question followed by a list
 * "- A. …", "- B. …", and whose back starts with the right letter. The lab's mocks draw the choices themselves, so
 * they split the front here.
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

/** Which choice the back names ("D. …" or "D"), or null. */
export function rightChoice(back: string, count: number): number | null {
	const m = /^\s*([A-Z])(?:[.)]|\s|$)/.exec(back);
	if (!m) return null;
	const i = m[1].charCodeAt(0) - 65;
	return i < count ? i : null;
}

/**
 * A worked explanation as numbered steps: one per sentence. A sentence ends at a full stop followed by a space and
 * a capital or a formula; a full stop inside `$…$` maths never ends one.
 */
export function sentences(text: string): string[] {
	const out: string[] = [];
	let math = false;
	let from = 0;
	for (let i = 0; i < text.length; i++) {
		const c = text[i];
		if (c === '\\') {
			i++;
			continue;
		}
		if (c === '$') math = !math;
		else if (c === '.' && !math && text[i + 1] === ' ' && /[A-Z$]/.test(text[i + 2] ?? '')) {
			out.push(text.slice(from, i + 1).trim());
			from = i + 2;
		}
	}
	const rest = text.slice(from).trim();
	if (rest) out.push(rest);
	return out;
}
