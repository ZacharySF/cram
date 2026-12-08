/* Where PkUnitMap (people/sharing) draws a unit inside its container, so a mock can ring a unit or pin a
   popover beside it. Mirrors PkUnitMap's constants and fit rule; change both together. */

import type { MapUnit } from '../people/sharing/data.ts';

const W = 200;
const H = 66;
const COL = 262;
const ROW = 132;
const PAD = 36;

/** The unit's box in container pixels for a `vw`×`vh` container holding PkUnitMap. */
export function unitBox(units: MapUnit[], id: string, vw: number, vh: number) {
	const cols = Math.max(...units.map((u) => u.col)) + 1;
	const rows = Math.max(...units.map((u) => u.row)) + 1;
	const world = { w: PAD * 2 + (cols - 1) * COL + W, h: PAD * 2 + 26 + (rows - 1) * ROW + H };
	const k = Math.min(1.1, (vw - 24) / world.w, (vh - 24) / world.h);
	const tx = (vw - world.w * k) / 2;
	const ty = (vh - world.h * k) / 2;
	const u = units.find((x) => x.id === id)!;
	return { x: tx + (PAD + u.col * COL) * k, y: ty + (PAD + 26 + u.row * ROW) * k, w: W * k, h: H * k };
}
