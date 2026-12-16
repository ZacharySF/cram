/* The unit map's geometry for the mocks: UNITS placed on their col/row grid at CRAM's node size and spacing
   (layout.ts: dagre LR, ranksep 74, nodesep 26, module clusters padded 34/14), module bands with the map's former
   overlap rule, and the chat dots tethered under their units. Shared by TodayMap and RkMap. */

import { NODE_H, NODE_W, type Box, type Placed } from '#lib/components/map/layout.ts';
import { CHATS, EDGES, UNITS, type UnitStatus } from './data.ts';

/** The mock's module band: the map's old dashed rectangle, label only where another band crosses it. */
type Band = { module: string; box: Box; overlaps: boolean };

/** The old map's chat dot radius: the mocks still draw chats as dots under their units. */
export const CHAT_R = 7;
export { NODE_H, NODE_W };
export { edgePath } from '#lib/components/map/layout.ts';

/** Rank pitch: the node, dagre's 74px rank gap and the two clusters' 14px side padding. */
const COL = NODE_W + 74 + 28;
/** Row pitch: the node, dagre's 26px node gap and room for a module band's 34px head and 14px foot. */
const ROW = NODE_H + 26 + 48;

export const units = new Map<string, Placed & { status: UnitStatus; title: string; module: string }>(
	UNITS.map((u) => [u.id, { id: u.id, title: u.title, module: u.module, status: u.status, x: 24 + NODE_W / 2 + u.col * COL, y: 58 + NODE_H / 2 + u.row * ROW }])
);

/** EDGES between placed units, keyed `from>to`. */
export const edges = EDGES.map(([from, to]) => ({ key: `${from}>${to}`, a: units.get(from)!, b: units.get(to)! }));

export const bands: Band[] = [...new Set(UNITS.map((u) => u.module))].map((module) => {
	const mine = UNITS.filter((u) => u.module === module).map((u) => units.get(u.id)!);
	const x0 = Math.min(...mine.map((p) => p.x)) - NODE_W / 2 - 14;
	const y0 = Math.min(...mine.map((p) => p.y)) - NODE_H / 2 - 34;
	const x1 = Math.max(...mine.map((p) => p.x)) + NODE_W / 2 + 14;
	const y1 = Math.max(...mine.map((p) => p.y)) + NODE_H / 2 + 30;
	return { module, box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, overlaps: false };
});
for (const a of bands)
	for (const b of bands)
		if (a !== b && a.box.x < b.box.x + b.box.w && b.box.x < a.box.x + a.box.w && a.box.y < b.box.y + b.box.h && b.box.y < a.box.y + a.box.h) a.overlaps = b.overlaps = true;

/** CHATS as layout.ts places them: under their unit in a row, or loose above the map's top-left corner. */
export const chatDots = (() => {
	const minX = Math.min(...[...units.values()].map((p) => p.x)) - NODE_W / 2;
	const minY = Math.min(...[...units.values()].map((p) => p.y)) - NODE_H / 2;
	const perUnit = new Map<string, number>();
	let loose = 0;
	return CHATS.map((c) => {
		const u = c.unit ? [...units.values()].find((p) => p.title === c.unit) : undefined;
		if (u) {
			const k = perUnit.get(u.id) ?? 0;
			perUnit.set(u.id, k + 1);
			const p = { x: u.x - NODE_W / 2 + 12 + k * 22, y: u.y + NODE_H / 2 + 16 };
			return { chat: c, ...p, tether: { x: p.x, y: u.y + NODE_H / 2 } as { x: number; y: number } | null };
		}
		const p = { x: minX + 10 + loose * 22, y: minY - 58 };
		loose++;
		return { chat: c, ...p, tether: null };
	});
})();

function boundsOf(withChats: boolean): Box {
	const ps = [...units.values()];
	const xs = ps.flatMap((p) => [p.x - NODE_W / 2, p.x + NODE_W / 2]).concat(bands.flatMap((b) => [b.box.x, b.box.x + b.box.w]));
	const ys = ps.flatMap((p) => [p.y - NODE_H / 2, p.y + NODE_H / 2]).concat(bands.flatMap((b) => [b.box.y, b.box.y + b.box.h]));
	if (withChats) for (const c of chatDots) xs.push(c.x), ys.push(c.y + 10);
	const x = Math.min(...xs);
	const y = Math.min(...ys);
	return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/** Everything CRAM's map frames: units, bands and chats. */
export const bounds = boundsOf(true);
/** Units and module bands only (the Rika map draws no chat dots). */
export const unitBounds = boundsOf(false);
