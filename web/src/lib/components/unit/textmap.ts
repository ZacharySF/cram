// The text of a unit's notes as read on the page, for highlights (study.ts finds them in it): every text node under
// the notes in order, leaving out KaTeX's hidden MathML copy and the controls (buttons, the part marks). A part's
// heading, though a button (it folds the part), is the notes' words: kept in, so highlights in and around it are found.
const SKIP = '.katex-mathml, button:not([data-part-toggle]), [data-no-highlight]';

export type TextMap = { text: string; nodes: Text[]; starts: number[] };

export function textMap(root: HTMLElement): TextMap {
	const nodes: Text[] = [];
	const starts: number[] = [];
	let text = '';
	const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
		acceptNode: (n) => (n.parentElement?.closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)
	});
	for (let n = walk.nextNode(); n; n = walk.nextNode()) {
		nodes.push(n as Text);
		starts.push(text.length);
		text += n.nodeValue ?? '';
	}
	return { text, nodes, starts };
}

/** Where a boundary point (a selection's start or end) falls in the map's text. */
export function offsetAt(map: TextMap, node: Node, offset: number): number {
	const i = map.nodes.indexOf(node as Text);
	if (i >= 0) return map.starts[i] + Math.min(offset, map.nodes[i].length);
	const at = document.createRange();
	at.setStart(node, offset);
	const k = map.nodes.findIndex((n) => at.comparePoint(n, 0) > 0);
	return k < 0 ? map.text.length : map.starts[k];
}

/** A DOM range over the map's text from `start` to `end`. */
export function rangeOf(map: TextMap, start: number, end: number): Range | null {
	const point = (at: number, isEnd: boolean): [Text, number] | null => {
		for (let i = 0; i < map.nodes.length; i++) {
			const s = map.starts[i];
			const e = s + map.nodes[i].length;
			if (isEnd ? at > s && at <= e : at >= s && at < e) return [map.nodes[i], at - s];
		}
		return null;
	};
	const a = point(start, false);
	const b = point(end, true);
	if (!a || !b) return null;
	const r = document.createRange();
	r.setStart(a[0], a[1]);
	r.setEnd(b[0], b[1]);
	return r;
}
