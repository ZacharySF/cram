/**
 * Where the map starts. A map that fits at a readable scale is framed whole. A longer one fits the width (never below
 * that scale) and starts at its top-left corner when the unit to look at still shows from there; only when that unit
 * is further down (or across) does the view move to it, a little above the middle, so what leads to it shows above
 * it. Whenever rows sit above the top edge the map shows a "More above" cue (`hiddenAbove`).
 */
import type { Box } from './layout.ts';

export type View = { k: number; tx: number; ty: number };

/** Room kept clear around the map: the top clears the map's corner actions, the bottom its course chats and zoom. */
export const VIEW_PAD = { top: 64, side: 32, bottom: 56 } as const;
/** The smallest scale that keeps unit titles readable (labels at 12 px or more). */
export const READABLE = 0.85;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** The map's top row at the top edge, at scale `k`. */
export const topTy = (b: Box, k: number) => VIEW_PAD.top - b.y * k;

/** `focus` is the centre of the unit to look at (the open one, else the first being learned or ready); `node` a unit's size. */
export function startView(b: Box, vw: number, vh: number, focus: { x: number; y: number } | null, node: { w: number; h: number }): View {
	const { top, side, bottom } = VIEW_PAD;
	const kw = Math.min(1.15, (vw - side * 2) / Math.max(1, b.w));
	const whole = Math.min(kw, (vh - top - bottom) / Math.max(1, b.h));
	if (whole >= READABLE) {
		return { k: whole, tx: (vw - b.w * whole) / 2 - b.x * whole, ty: top + (vh - top - bottom - b.h * whole) / 2 - b.y * whole };
	}
	const k = Math.max(READABLE, kw);
	const p = focus ?? { x: b.x + node.w / 2, y: b.y + node.h / 2 };
	const minTx = vw - side - (b.x + b.w) * k;
	const maxTx = side - b.x * k;
	let tx: number;
	if (minTx >= maxTx) tx = (vw - b.w * k) / 2 - b.x * k;
	else if (maxTx + (p.x + node.w / 2) * k <= vw - side) tx = maxTx;
	else tx = clamp(vw / 2 - p.x * k, minTx, maxTx);
	const maxTy = topTy(b, k);
	const minTy = vh - bottom - (b.y + b.h) * k;
	let ty: number;
	if (minTy >= maxTy) ty = top + (vh - top - bottom - b.h * k) / 2 - b.y * k;
	else if (maxTy + (p.y + node.h / 2) * k <= vh - bottom) ty = maxTy;
	else ty = clamp(top + (vh - top - bottom) * 0.4 - p.y * k, minTy, maxTy);
	return { k, tx, ty };
}

/** Fit the complete map within the viewport, even when that means going below the readable starting scale. */
export function fitAllView(b: Box, vw: number, vh: number): View {
	const { top, side, bottom } = VIEW_PAD;
	const width = Math.max(1, vw - side * 2);
	const height = Math.max(1, vh - top - bottom);
	const k = Math.min(1.15, width / Math.max(1, b.w), height / Math.max(1, b.h));
	return {
		k,
		tx: (vw - b.w * k) / 2 - b.x * k,
		ty: top + (height - b.h * k) / 2 - b.y * k,
	};
}

/** Rows of the map sit above the top edge (more than a sliver), so the map shows its "More above" cue. */
export function hiddenAbove(b: Box, k: number, ty: number): boolean {
	return ty + b.y * k < VIEW_PAD.top - 12;
}
