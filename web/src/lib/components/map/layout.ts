/**
 * The map's geometry: units laid out top→bottom by dagre (what unlocks first at the top, prerequisites point down to
 * what they unlock), modules as clusters so each module's units sit together inside its own soft glow, pinned units
 * at their saved positions, and chats as small round nodes under their unit (branches beside their parent chat).
 */
import { Graph, layout } from '@dagrejs/dagre';
import type { Chat, CourseGraph } from '../../api/bindings.ts';

export const NODE_W = 200;
export const NODE_H = 104;
export const CHAT_R = 7;

export type Box = { x: number; y: number; w: number; h: number };
export type Placed = { id: string; x: number; y: number };
/**
 * A module: its extent (`box`, with room for its label on top), the units its glow covers, and where its label's
 * baseline starts (over the top-left corner of its first unit, so the label rides just above its cards).
 */
export type Band = { module: string; box: Box; units: Placed[]; label: { x: number; y: number } };
export type ChatDot = { chat: Chat; x: number; y: number; tether: { x: number; y: number } | null };
/** Horizontal offsets (px from the card's centre) where an edge leaves its prerequisite and enters its dependent. */
export type Port = { out: number; in: number };
export type MapLayout = { units: Map<string, Placed>; bands: Band[]; chats: ChatDot[]; ports: Map<string, Port>; bounds: Box };

/**
 * Where dagre puts each unit. This is the expensive part, and it depends only on the units, their modules and the
 * prerequisites, so callers keep it while a card is dragged and pass it to `computeLayout`.
 */
export function rankLayout(g: CourseGraph): Map<string, { x: number; y: number }> {
	const dg = new Graph({ compound: true, multigraph: false });
	// The map is vertical by decision: prerequisites on top, what they unlock below. scripts/check-map-direction.mjs
	// fails `pnpm check` if this stops being 'TB'. nodesep is the gap between cards in a rank, ranksep the vertical gap
	// between ranks (room for the chat dots under a card and the arrows into the next rank).
	dg.setGraph({ rankdir: 'TB', nodesep: 28, ranksep: 70, marginx: 24, marginy: 24 });
	dg.setDefaultEdgeLabel(() => ({}));
	const modules = [...new Set(g.units.map((u) => u.module || 'Unsorted'))];
	const many = modules.length > 1;
	if (many) for (const m of modules) dg.setNode(`m:${m}`, { label: m, paddingTop: 34, paddingLeft: 14, paddingRight: 14, paddingBottom: 14 });
	for (const u of g.units) {
		dg.setNode(u.id, { width: NODE_W, height: NODE_H });
		if (many) dg.setParent(u.id, `m:${u.module || 'Unsorted'}`);
	}
	const ids = new Set(g.units.map((u) => u.id));
	for (const p of g.prereqs) if (ids.has(p.from) && ids.has(p.to)) dg.setEdge(p.from, p.to);
	if (g.units.length) layout(dg);
	const ranked = new Map<string, { x: number; y: number }>();
	for (const u of g.units) {
		const n = dg.node(u.id) as { x: number; y: number } | undefined;
		if (n) ranked.set(u.id, { x: n.x, y: n.y });
	}
	return ranked;
}

export function computeLayout(g: CourseGraph, moved: ReadonlyMap<string, { x: number; y: number }>, ranked = rankLayout(g)): MapLayout {
	const modules = [...new Set(g.units.map((u) => u.module || 'Unsorted'))];
	const many = modules.length > 1;
	const units = new Map<string, Placed>();
	for (const u of g.units) {
		const at = moved.get(u.id) ?? u.pos ?? ranked.get(u.id) ?? { x: 0, y: 0 };
		units.set(u.id, { id: u.id, x: at.x, y: at.y });
	}

	const bands: Band[] = [];
	if (many)
		for (const m of modules) {
			const mine = g.units.filter((u) => (u.module || 'Unsorted') === m).map((u) => units.get(u.id)!);
			if (!mine.length) continue;
			const x0 = Math.min(...mine.map((p) => p.x)) - NODE_W / 2 - 14;
			const y0 = Math.min(...mine.map((p) => p.y)) - NODE_H / 2 - 34;
			const x1 = Math.max(...mine.map((p) => p.x)) + NODE_W / 2 + 14;
			const y1 = Math.max(...mine.map((p) => p.y)) + NODE_H / 2 + 30;
			const top = mine.reduce((a, p) => (p.y < a.y || (p.y === a.y && p.x < a.x) ? p : a));
			const label = { x: top.x - NODE_W / 2 + 2, y: top.y - NODE_H / 2 - 10 };
			bands.push({ module: m, box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, units: mine, label });
		}

	// chats: roots in a row under their first unit; branches beside their parent; unattached ones in a row top-left
	const chats: ChatDot[] = [];
	const at = new Map<string, { x: number; y: number }>();
	const roots = g.chats.filter((c) => !c.parentId || !g.chats.some((p) => p.id === c.parentId));
	const perUnit = new Map<string, number>();
	let loose = 0;
	const minX = units.size ? Math.min(...[...units.values()].map((p) => p.x)) - NODE_W / 2 : 0;
	const minY = units.size ? Math.min(...[...units.values()].map((p) => p.y)) - NODE_H / 2 : 0;
	for (const c of [...roots].sort((a, b) => a.createdAt - b.createdAt)) {
		const u = c.unitIds.map((id) => units.get(id)).find(Boolean);
		if (u) {
			const k = perUnit.get(u.id) ?? 0;
			perUnit.set(u.id, k + 1);
			const p = { x: u.x - NODE_W / 2 + 12 + k * 22, y: u.y + NODE_H / 2 + 16 };
			at.set(c.id, p);
			chats.push({ chat: c, ...p, tether: { x: p.x, y: u.y + NODE_H / 2 } });
		} else {
			const p = { x: minX + 10 + loose * 22, y: minY - (many ? 58 : 26) };
			loose++;
			at.set(c.id, p);
			chats.push({ chat: c, ...p, tether: null });
		}
	}
	const pending = g.chats.filter((c) => !at.has(c.id)).sort((a, b) => a.createdAt - b.createdAt);
	for (let guard = 0; pending.length && guard < 50; guard++)
		for (let i = 0; i < pending.length; i++) {
			const c = pending[i];
			const parent = c.parentId ? at.get(c.parentId) : undefined;
			if (!parent) continue;
			const sibs = chats.filter((d) => d.chat.parentId === c.parentId).length;
			const p = { x: parent.x + 18 + sibs * 18, y: parent.y + 20 };
			at.set(c.id, p);
			chats.push({ chat: c, ...p, tether: parent });
			pending.splice(i--, 1);
		}

	// spread several edges along a card's bottom (out) and top (in) edge, ordered by the other end's x so they don't
	// cross; out-ports stay clear of the chat dots in the card's bottom-left corner
	const ports = new Map<string, Port>();
	const edges = g.prereqs.filter((p) => units.has(p.from) && units.has(p.to));
	const spread = (list: { key: string; x: number }[], span: number, side: keyof Port) => {
		list.sort((a, b) => a.x - b.x);
		const step = list.length > 1 ? Math.min(18, (span * 2) / (list.length - 1)) : 0;
		list.forEach((e, i) => {
			const p = ports.get(e.key) ?? { out: 0, in: 0 };
			p[side] = (i - (list.length - 1) / 2) * step;
			ports.set(e.key, p);
		});
	};
	for (const id of units.keys()) {
		spread(edges.filter((p) => p.from === id).map((p) => ({ key: `${p.from}>${p.to}`, x: units.get(p.to)!.x })), 36, 'out');
		spread(edges.filter((p) => p.to === id).map((p) => ({ key: `${p.from}>${p.to}`, x: units.get(p.from)!.x })), 70, 'in');
	}

	const xs = [...units.values()].flatMap((p) => [p.x - NODE_W / 2, p.x + NODE_W / 2]).concat(bands.flatMap((b) => [b.box.x, b.box.x + b.box.w]), chats.map((c) => c.x));
	const ys = [...units.values()].flatMap((p) => [p.y - NODE_H / 2, p.y + NODE_H / 2]).concat(bands.flatMap((b) => [b.box.y, b.box.y + b.box.h]), chats.map((c) => c.y + 10));
	const bounds = xs.length ? { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) } : { x: 0, y: 0, w: 1, h: 1 };
	return { units, bands, chats, ports, bounds };
}

/** A top→bottom curve from the prerequisite's bottom edge to the dependent's top edge (shifted by `port`). */
export function edgePath(a: Placed, b: Placed, port: Port = { out: 0, in: 0 }): string {
	const x1 = a.x + port.out;
	const y1 = a.y + NODE_H / 2;
	const x2 = b.x + port.in;
	const y2 = b.y - NODE_H / 2 - 6;
	const dy = Math.max(30, Math.abs(y2 - y1) * 0.5);
	return `M${x1},${y1} C${x1},${y1 + dy} ${x2},${y2 - dy} ${x2},${y2}`;
}
