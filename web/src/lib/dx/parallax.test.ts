// node --test: the parallax background's motion (parallax.ts): where the pointer and the scroll put each layer
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { approach, parallaxOffset, scrollOffset } from './parallax.ts';

test('a pointer in the middle of the window moves nothing', () => {
	assert.deepEqual(parallaxOffset(500, 300, 1000, 600, 1, 24), { dx: 0, dy: 0 });
	assert.deepEqual(parallaxOffset(500, 300, 1000, 600, 0.4, 24), { dx: 0, dy: 0 });
});

test('at the edges a layer is moved its full depth of the max, away from the pointer', () => {
	assert.deepEqual(parallaxOffset(0, 0, 1000, 600, 1, 24), { dx: 24, dy: 24 });
	assert.deepEqual(parallaxOffset(1000, 600, 1000, 600, 1, 24), { dx: -24, dy: -24 });
	assert.deepEqual(parallaxOffset(1000, 300, 1000, 600, 1, 24), { dx: -24, dy: 0 });
	assert.deepEqual(parallaxOffset(500, 0, 1000, 600, 1, 24), { dx: 0, dy: 24 });
});

test('half way to an edge is half the offset', () => {
	assert.deepEqual(parallaxOffset(750, 150, 1000, 600, 1, 24), { dx: -12, dy: 12 });
});

test('nearer layers move more: the offset scales with depth', () => {
	assert.deepEqual(parallaxOffset(1000, 0, 1000, 600, 0.5, 24), { dx: -12, dy: 12 });
	assert.deepEqual(parallaxOffset(1000, 0, 1000, 600, 0.25, 24), { dx: -6, dy: 6 });
	assert.deepEqual(parallaxOffset(1000, 0, 1000, 600, 0, 24), { dx: 0, dy: 0 });
});

test('a pointer outside the window is held at the edge', () => {
	assert.deepEqual(parallaxOffset(-400, 2000, 1000, 600, 1, 24), { dx: 24, dy: -24 });
	assert.deepEqual(parallaxOffset(5000, -90, 1000, 600, 0.5, 24), { dx: -12, dy: 12 });
});

test('an empty window moves nothing', () => {
	assert.deepEqual(parallaxOffset(10, 10, 0, 0, 1, 24), { dx: 0, dy: 0 });
});

test('scrolling lifts a layer by its depth, from nothing at the top to the max at the bottom', () => {
	assert.equal(scrollOffset(0, 800, 1, 24), 0);
	assert.equal(scrollOffset(400, 800, 1, 24), -12);
	assert.equal(scrollOffset(800, 800, 1, 24), -24);
	assert.equal(scrollOffset(800, 800, 0.5, 24), -12);
	// overscroll (rubber banding) and a page that doesn't scroll
	assert.equal(scrollOffset(-50, 800, 1, 24), 0);
	assert.equal(scrollOffset(900, 800, 1, 24), -24);
	assert.equal(scrollOffset(30, 0, 1, 24), 0);
});

test('easing closes a share of the gap each frame and lands exactly once close', () => {
	assert.equal(approach(0, 10, 0.2), 2);
	assert.equal(approach(8, 10, 0.5), 9);
	assert.equal(approach(9.99, 10, 0.2), 10);
	assert.equal(approach(-9.99, -10, 0.2), -10);
	assert.equal(approach(10, 10, 0.2), 10);
});
