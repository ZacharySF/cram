// The interactive notes blocks (docs/notes.md § Forms): what predict-the-output and steps in order judge, with no AI.

/** Output as compared: no `\r`, each line's spaces and tabs collapsed and trimmed, blank lines at either end dropped. */
function normal(s: string): string[] {
	const lines = s.replace(/\r/g, '').split('\n').map((l) => l.replace(/[ \t]+/g, ' ').trim());
	let a = 0;
	let b = lines.length;
	while (a < b && !lines[a]) a++;
	while (b > a && !lines[b - 1]) b--;
	return lines.slice(a, b);
}

/** What he typed is what the code prints: the same lines, read past spacing, line endings and blank lines at the ends. */
export function sameOutput(typed: string, expected: string): boolean {
	const t = normal(typed);
	const e = normal(expected);
	return t.length > 0 && t.length === e.length && t.every((l, i) => l === e[i]);
}

/** FNV-1a over the text: the shuffle's seed. */
function hash(s: string): number {
	let h = 0x811c9dc5;
	for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
	return h >>> 0;
}

/**
 * The order steps are shown in, as indices into the right order: shuffled with their own text as the seed, so a
 * reload shows the same order, and never the right order itself when there are two steps or more.
 */
export function shuffled(steps: readonly string[]): number[] {
	const order = steps.map((_, i) => i);
	// mulberry32
	let seed = hash(steps.join('\u0000'));
	const next = () => {
		seed = (seed + 0x6d2b79f5) >>> 0;
		let t = seed;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
	for (let i = order.length - 1; i > 0; i--) {
		const j = Math.floor(next() * (i + 1));
		[order[i], order[j]] = [order[j], order[i]];
	}
	if (order.every((v, i) => v === i)) order.push(order.shift() ?? 0);
	return order;
}

/** Steps in order so far: the steps placed (indices into the right order) and the step just tapped wrong, if any. */
export type OrderState = { placed: number[]; wrong: number | null };

/** Taps step `i` (its index in the right order): the next one is placed; another not yet placed is marked wrong. */
export function tap(s: OrderState, i: number): OrderState {
	if (s.placed.includes(i)) return s;
	if (i === s.placed.length) return { placed: [...s.placed, i], wrong: null };
	return { placed: s.placed, wrong: i };
}
