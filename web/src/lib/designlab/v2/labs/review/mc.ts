/*
 * Why cut into numbered steps (Back.svelte's `steps`), the one piece of a card's text only the lab's mocks split.
 */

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
