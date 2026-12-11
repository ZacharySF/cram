/**
 * Where a figure's labels go: greedy placement over each label's candidate spots, scored against the labels
 * already placed (never overlap), the drawn strokes, the tick labels, the axes and the frame. A label with no clean
 * spot, or longer than `LONG` characters, goes to the legend under the figure instead of being drawn over anything.
 * Pure and in pixels, so it is tested without a browser.
 */

/** A spot for a label: its anchor, and which side of it the label's box sits on (-1 left/above, 0 centred, 1 right/below). */
export type Cand = { x: number; y: number; ax: -1 | 0 | 1; ay: -1 | 0 | 1 };
export type Rect = { x0: number; y0: number; x1: number; y1: number };
/** A label to place: its key, its spots in order of preference, its measured size, its text (for the length rule). */
export type Want = { key: number; cands: Cand[]; w: number; h: number; text: string };
export type Scene = {
	w: number;
	h: number;
	/** the drawn strokes as polylines (x, y pairs): a label must not sit on one */
	strokes: number[][];
	/** the axes: a label may cross one, at a small cost */
	axes: number[][];
	/** the tick labels: never covered */
	blocks: Rect[];
};

/** Labels longer than this (in characters, without the `$` of their math) go to the legend. */
export const LONG = 28;
export const LEGEND = -1;
const PAD = 2;

export const rectOf = (c: Cand, w: number, h: number): Rect => {
	const x0 = c.ax === 1 ? c.x : c.ax === -1 ? c.x - w : c.x - w / 2;
	const y0 = c.ay === 1 ? c.y : c.ay === -1 ? c.y - h : c.y - h / 2;
	return { x0, y0, x1: x0 + w, y1: y0 + h };
};

const overlap = (a: Rect, b: Rect) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

/** Whether the segment (ax, ay)–(bx, by) passes through `r` (Liang–Barsky). */
function crosses(ax: number, ay: number, bx: number, by: number, r: Rect): boolean {
	const dx = bx - ax;
	const dy = by - ay;
	let t0 = 0;
	let t1 = 1;
	for (const [p, q] of [
		[-dx, ax - r.x0],
		[dx, r.x1 - ax],
		[-dy, ay - r.y0],
		[dy, r.y1 - ay]
	]) {
		if (p === 0) {
			if (q < 0) return false;
			continue;
		}
		const t = q / p;
		if (p < 0) t0 = Math.max(t0, t);
		else t1 = Math.min(t1, t);
		if (t0 > t1) return false;
	}
	return true;
}

/** How many segments of the polylines pass through `r`. */
function hits(lines: number[][], r: Rect): number {
	let n = 0;
	for (const l of lines)
		for (let i = 2; i < l.length; i += 2) {
			const [ax, ay, bx, by] = [l[i - 2], l[i - 1], l[i], l[i + 1]];
			if ((ax < r.x0 && bx < r.x0) || (ax > r.x1 && bx > r.x1) || (ay < r.y0 && by < r.y0) || (ay > r.y1 && by > r.y1)) continue;
			if (crosses(ax, ay, bx, by, r)) n++;
		}
	return n;
}

/** A label's text as read: without the `$` around its math or the backslashes of its commands. */
export const plain = (s: string) => s.replace(/\$/g, '').replace(/\\[a-zA-Z]+\s*/g, '').trim();

/**
 * Places every label: its chosen candidate's index, or `LEGEND`. The most constrained labels (fewest spots) go first;
 * a spot is clean when it is inside the frame and clear of placed labels, strokes and tick labels; among clean spots
 * the earliest (closest to its item) wins, with a little weight against crossing an axis.
 */
export function place(wants: Want[], scene: Scene): Map<number, number> {
	const out = new Map<number, number>();
	const taken: Rect[] = [];
	const order = [...wants].sort((a, b) => a.cands.length - b.cands.length);
	for (const want of order) {
		if (plain(want.text).length > LONG || !want.w) {
			out.set(want.key, LEGEND);
			continue;
		}
		let best = LEGEND;
		let bestScore = Infinity;
		want.cands.forEach((c, i) => {
			const r = rectOf(c, want.w, want.h);
			if (!(Number.isFinite(r.x0) && Number.isFinite(r.y0))) return;
			if (r.x0 < 0 || r.y0 < 0 || r.x1 > scene.w || r.y1 > scene.h) return;
			const padded = { x0: r.x0 - PAD, y0: r.y0 - PAD, x1: r.x1 + PAD, y1: r.y1 + PAD };
			if (taken.some((t) => overlap(t, padded))) return;
			if (scene.blocks.some((t) => overlap(t, r))) return;
			if (hits(scene.strokes, r) > 0) return;
			const score = i + hits(scene.axes, r) * 6;
			if (score < bestScore) {
				bestScore = score;
				best = i;
			}
		});
		out.set(want.key, best);
		if (best !== LEGEND) taken.push(rectOf(want.cands[best], want.w, want.h));
	}
	return out;
}
