/**
 * The map's geometry: units laid out left→right by dagre (prerequisites point right), modules as clusters so each
 * module's units sit together under a faint labelled band, pinned units at their saved positions, and chats as small
 * round nodes beside their unit (branches beside their parent chat).
 */
import { Graph, layout } from '@dagrejs/dagre';
import type { Chat, CourseGraph } from '../../api/bindings.ts';

export const NODE_W = 200;
export const NODE_H = 104;
export const CHAT_R = 7;

export type Box = { x: number; y: number; w: number; h: number };
export type Placed = { id: string; x: number; y: number };
/** `overlaps`: another module's box intersects this one, so only the label is drawn. */
export type Band = { module: string; box: Box; overlaps: boolean };
export type ChatDot = { chat: Chat; x: number; y: number; tether: { x: number; y: number } | null };
export type MapLayout = { units: Map<string, Placed>; bands: Band[]; chats: ChatDot[]; bounds: Box };

export function computeLayout(g: CourseGraph, moved: ReadonlyMap<string, { x: number; y: number }>): MapLayout {
	const dg = new Graph({ compound: true, multigraph: false });
	dg.setGraph({ rankdir: 'LR', nodesep: 26, ranksep: 74, marginx: 24, marginy: 24 });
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

	const units = new Map<string, Placed>();
	for (const u of g.units) {
		const n = dg.node(u.id) as { x: number; y: number } | undefined;
		const at = moved.get(u.id) ?? u.pos ?? (n ? { x: n.x, y: n.y } : { x: 0, y: 0 });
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
			bands.push({ module: m, box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, overlaps: false });
		}
	const hit = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
	for (const a of bands) for (const b of bands) if (a !== b && hit(a.box, b.box)) a.overlaps = b.overlaps = true;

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

	const xs = [...units.values()].flatMap((p) => [p.x - NODE_W / 2, p.x + NODE_W / 2]).concat(bands.flatMap((b) => [b.box.x, b.box.x + b.box.w]), chats.map((c) => c.x));
	const ys = [...units.values()].flatMap((p) => [p.y - NODE_H / 2, p.y + NODE_H / 2]).concat(bands.flatMap((b) => [b.box.y, b.box.y + b.box.h]), chats.map((c) => c.y + 10));
	const bounds = xs.length ? { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) } : { x: 0, y: 0, w: 1, h: 1 };
	return { units, bands, chats, bounds };
}

/** A left→right curve from one unit's right edge to the next unit's left edge. */
export function edgePath(a: Placed, b: Placed): string {
	const x1 = a.x + NODE_W / 2;
	const y1 = a.y;
	const x2 = b.x - NODE_W / 2 - 6;
	const y2 = b.y;
	const dx = Math.max(30, Math.abs(x2 - x1) * 0.5);
	return `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`;
}
