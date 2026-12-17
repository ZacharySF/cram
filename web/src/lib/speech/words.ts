/**
 * Which word on screen a voice is at. The words on screen are laid out as one text to speak (`layout`), each word's
 * spoken form (maths as several words, a picture as none) starting at a known character; a browser voice reports the
 * character it reached (`wordAt`), Piper's clip and the silent clock how far through they are (`wordAtShare`).
 */

/** One word on screen: what the voice says for it, and whether a block (a paragraph, a list item) ends with it. */
export type Spoken = { spoken: string; end?: boolean };
export type Layout = { text: string; starts: number[] };

/** The words as one text, single spaces between; a block ending without a stop gets one, so the voice pauses. */
export function layout(words: readonly Spoken[]): Layout {
	let text = '';
	const starts: number[] = [];
	for (const w of words) {
		const said = w.spoken.trim();
		const at = text ? text.length + 1 : 0;
		starts.push(at);
		if (!said) continue;
		text = text ? `${text} ${said}` : said;
		if (w.end && !/[.!?:;,]$/.test(said)) text += '.';
	}
	return { text, starts };
}

/** The word holding character `at` of the text (the space after a word is still that word's); -1 before the first. */
export function wordAt(starts: readonly number[], at: number): number {
	let lo = 0;
	let hi = starts.length - 1;
	let found = -1;
	while (lo <= hi) {
		const mid = (lo + hi) >> 1;
		if (starts[mid] <= at) {
			found = mid;
			lo = mid + 1;
		} else hi = mid - 1;
	}
	return found;
}

/** The word `share` (0–1) of the way through the text. */
export function wordAtShare(l: Layout, share: number): number {
	const at = Math.floor(Math.min(1, Math.max(0, share)) * Math.max(0, l.text.length - 1));
	return wordAt(l.starts, at);
}
