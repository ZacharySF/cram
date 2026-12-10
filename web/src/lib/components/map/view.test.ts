// node --test: where the map starts (view.ts)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitAllView, READABLE, VIEW_PAD, hiddenAbove, startView, topTy } from './view.ts';

const NODE = { w: 200, h: 104 };
// a viewport the size of the map beside the side dock at 1440×900
const vw = 740;
const vh = 880;

test('a map that fits is framed whole, clear of the corner actions', () => {
	const b = { x: 0, y: 0, w: 600, h: 600 };
	const v = startView(b, vw, vh, null, NODE);
	assert.ok(v.k >= READABLE);
	assert.ok(v.ty + b.y * v.k >= VIEW_PAD.top);
	assert.equal(hiddenAbove(b, v.k, v.ty), false);
});

test('a long map whose focus is in its first rows starts at the top', () => {
	const b = { x: 0, y: 0, w: 900, h: 3000 };
	const v = startView(b, vw, vh, { x: 450, y: 300 }, NODE);
	assert.equal(v.ty, topTy(b, v.k));
	assert.equal(hiddenAbove(b, v.k, v.ty), false);
});

test('a wide map whose focus shows from its left edge starts there, not cut through a column', () => {
	const b = { x: 0, y: 0, w: 1200, h: 3000 };
	const v = startView(b, vw, vh, { x: 300, y: 300 }, NODE);
	assert.equal(v.tx, VIEW_PAD.side - b.x * v.k);
});

test('a long map with nothing to focus on starts at the top', () => {
	const b = { x: 0, y: 0, w: 900, h: 3000 };
	const v = startView(b, vw, vh, null, NODE);
	assert.equal(v.ty, topTy(b, v.k));
});

test('a focus far down shows above the middle, with the rows before it hidden behind a cue', () => {
	const b = { x: 0, y: 0, w: 900, h: 3000 };
	const focus = { x: 450, y: 2000 };
	const v = startView(b, vw, vh, focus, NODE);
	const y = v.ty + focus.y * v.k;
	assert.ok(y > VIEW_PAD.top && y < vh / 2, `focus at ${y}`);
	assert.equal(hiddenAbove(b, v.k, v.ty), true);
});

test('the focus never scrolls the map past its bottom', () => {
	const b = { x: 0, y: 0, w: 900, h: 3000 };
	const v = startView(b, vw, vh, { x: 450, y: 2990 }, NODE);
	assert.ok(v.ty + (b.y + b.h) * v.k >= vh - VIEW_PAD.bottom - 0.5);
});
test('Fit all scales a long map down until every card is inside the viewport', () => {
	const b = { x: -20, y: 40, w: 900, h: 3000 };
	const v = fitAllView(b, vw, vh);
	assert.ok(v.k < READABLE);
	assert.ok(v.tx + b.x * v.k >= VIEW_PAD.side - 0.01);
	assert.ok(v.tx + (b.x + b.w) * v.k <= vw - VIEW_PAD.side + 0.01);
	assert.ok(v.ty + b.y * v.k >= VIEW_PAD.top - 0.01);
	assert.ok(v.ty + (b.y + b.h) * v.k <= vh - VIEW_PAD.bottom + 0.01);
});
