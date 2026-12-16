// node --test: how strongly the left edge glows over a full-screen dock as the pointer nears it (edge.ts)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EDGE_BASE, EDGE_REACH, edgeGlow } from './edge.ts';

test('far from the edge the strip keeps a faint baseline, never nothing', () => {
	assert.ok(EDGE_BASE > 0 && EDGE_BASE < 0.5);
	assert.equal(edgeGlow(EDGE_REACH), EDGE_BASE);
	assert.equal(edgeGlow(EDGE_REACH * 3), EDGE_BASE);
	assert.equal(edgeGlow(Infinity), EDGE_BASE);
});

test('it reacts from about 240 px away', () => {
	assert.ok(EDGE_REACH >= 200 && EDGE_REACH <= 280);
	assert.ok(edgeGlow(EDGE_REACH - 20) > EDGE_BASE);
});

test('at the edge it is full, and never more', () => {
	assert.equal(edgeGlow(0), 1);
	assert.equal(edgeGlow(-30), 1);
	for (let x = -10; x <= EDGE_REACH + 10; x += 0.5) {
		const g = edgeGlow(x);
		assert.ok(g >= EDGE_BASE && g <= 1, `${g} at ${x}`);
	}
});

test('it only brightens as the pointer comes closer', () => {
	let last = edgeGlow(EDGE_REACH + 1);
	for (let x = EDGE_REACH; x >= 0; x -= 0.25) {
		const g = edgeGlow(x);
		assert.ok(g >= last, `${g} < ${last} at ${x}`);
		last = g;
	}
	// and visibly: halfway is well past the baseline yet short of full
	const mid = edgeGlow(EDGE_REACH / 2);
	assert.ok(mid > EDGE_BASE + 0.15 && mid < 0.9, `${mid}`);
});

test('no jumps: a pixel of movement changes it only a little, anywhere', () => {
	for (let x = -2; x <= EDGE_REACH + 2; x += 0.25) {
		const d = Math.abs(edgeGlow(x) - edgeGlow(x + 1));
		assert.ok(d < 0.02, `jump of ${d} at ${x}`);
	}
});

test('a missing pointer reads as far away', () => {
	assert.equal(edgeGlow(Number.NaN), EDGE_BASE);
});
