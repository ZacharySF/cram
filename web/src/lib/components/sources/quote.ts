/**
 * Finding where a card came from on a source's page. The agent copies a short quote from the page; the page's text
 * comes back as runs (a PDF's text layer, or one run for a text file) that split words, drop or double spaces and
 * break words over lines with a hyphen. So both sides are folded before comparing: no whitespace, hyphens or dashes,
 * lower case, compatibility forms (ligatures) expanded and curly quotes made straight.
 */

/** Part of one run: `[start, end)` in `items[item]`. */
export type Span = { item: number; start: number; end: number };

/** Dropped from both sides: whitespace, the soft hyphen, hyphens, dashes and the minus sign. */
const DROP = /[\s\u00ad\-\u2010-\u2015\u2212]/u;

function fold(ch: string): string {
	let out = '';
	for (const c of ch.normalize('NFKC').toLowerCase()) {
		if (DROP.test(c)) continue;
		out += c === '‘' || c === '’' || c === '‚' || c === '‛' ? "'" : c === '“' || c === '”' || c === '„' || c === '‟' ? '"' : c;
	}
	return out;
}

/** Where `quote` is in the runs, as one span per run it touches; `null` when it isn't there (or is empty). */
export function findQuote(items: readonly string[], quote: string): Span[] | null {
	const needle = fold(quote);
	if (!needle) return null;
	let hay = '';
	// for every UTF-16 unit of `hay`: the run and the source character it came from
	const from: { item: number; at: number; len: number }[] = [];
	items.forEach((text, item) => {
		let at = 0;
		for (const c of text) {
			const f = fold(c);
			hay += f;
			for (let k = 0; k < f.length; k++) from.push({ item, at, len: c.length });
			at += c.length;
		}
	});
	const i = hay.indexOf(needle);
	if (i < 0) return null;
	const spans: Span[] = [];
	for (const f of from.slice(i, i + needle.length)) {
		const last = spans.at(-1);
		if (last?.item === f.item) last.end = Math.max(last.end, f.at + f.len);
		else spans.push({ item: f.item, start: f.at, end: f.at + f.len });
	}
	return spans;
}

/** A piece of a run, with the keys of the marks over it (none: plain text). */
export type Piece = { text: string; keys: string[] };

/** Cuts `text` at the marks' edges; overlapping marks give a piece both keys, in the order the marks came. */
export function splitMarks(text: string, marks: readonly { start: number; end: number; key: string }[]): Piece[] {
	const n = text.length;
	const live = marks
		.map((m) => ({ key: m.key, start: Math.min(Math.max(m.start, 0), n), end: Math.min(Math.max(m.end, 0), n) }))
		.filter((m) => m.start < m.end);
	const cuts = [...new Set([0, n, ...live.flatMap((m) => [m.start, m.end])])].sort((a, b) => a - b);
	const pieces: Piece[] = [];
	for (let k = 0; k + 1 < cuts.length; k++) {
		const [a, b] = [cuts[k], cuts[k + 1]];
		pieces.push({ text: text.slice(a, b), keys: live.filter((m) => m.start <= a && m.end >= b).map((m) => m.key) });
	}
	return pieces.length ? pieces : [{ text, keys: [] }];
}
