// "Similar to your MATH 251 · 82% the same units": how a course on someone's profile compares with the viewer's own.

export interface Comparable {
	code: string;
	title: string;
	/** Module names from the share's manifest. */
	modules: string[];
}

export interface Similarity {
	/** The viewer's course it matches: its code, or its title when it has none. */
	similarTo: string;
	/** 0–1, two decimals. */
	overlap: number;
}

/** Title words that say nothing about the subject. */
const FILLER: Record<string, true> = { a: true, an: true, and: true, the: true, of: true, to: true, in: true, for: true, on: true, with: true, dr: true };

const TITLE_MATCH = 0.4;

function titleWords(title: string): Set<string> {
	return new Set(title.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w && !FILLER[w]));
}

/** Module names compared without case or spacing differences. */
function moduleNames(modules: string[]): Set<string> {
	return new Set(modules.map((m) => m.toLowerCase().replace(/\s+/g, ' ').trim()).filter(Boolean));
}

/** Course codes compared without case or spaces: "MATH 251" is "math251". */
function courseCode(code: string): string {
	return code.toLowerCase().replace(/\s+/g, '');
}

/** Sørensen–Dice: shared items over the average size, so one long list doesn't drown the other. */
function dice(a: Set<string>, b: Set<string>): number {
	if (a.size + b.size === 0) return 0;
	let shared = 0;
	for (const x of a) if (b.has(x)) shared++;
	return (2 * shared) / (a.size + b.size);
}

/**
 * The best match among `mine` for `theirs`: same code (ignoring case and spaces) or at least 40% of title words in
 * common. The overlap is of module names when both shares list modules, otherwise of title words.
 */
export function similarity(theirs: Comparable, mine: Comparable[]): Similarity | null {
	const code = courseCode(theirs.code);
	const words = titleWords(theirs.title);
	const modules = moduleNames(theirs.modules);
	let best: Similarity | null = null;
	for (const m of mine) {
		const byTitle = dice(words, titleWords(m.title));
		const sameCode = code !== '' && code === courseCode(m.code);
		if (!sameCode && byTitle < TITLE_MATCH) continue;
		const mineModules = moduleNames(m.modules);
		const raw = modules.size && mineModules.size ? dice(modules, mineModules) : byTitle;
		const overlap = Math.round(raw * 100) / 100;
		if (!best || overlap > best.overlap) best = { similarTo: m.code || m.title, overlap };
	}
	return best;
}
