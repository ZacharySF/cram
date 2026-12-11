// node --test: pictures put in a chat (pictures.ts): the size they are scaled to and how many fit
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_PICTURES, MAX_SIDE, fitSize, picturesIn, room } from './pictures.ts';

test('big pictures shrink to the longest side, proportions kept', () => {
	assert.deepEqual(fitSize(4032, 3024), { width: MAX_SIDE, height: 1500 });
	assert.deepEqual(fitSize(1170, 2532), { width: 924, height: MAX_SIDE });
	assert.deepEqual(fitSize(6000, 6000), { width: MAX_SIDE, height: MAX_SIDE });
});

test('small pictures keep their size; a thin one keeps at least a pixel', () => {
	assert.deepEqual(fitSize(1280, 720), { width: 1280, height: 720 });
	assert.deepEqual(fitSize(MAX_SIDE, 10), { width: MAX_SIDE, height: 10 });
	assert.deepEqual(fitSize(40000, 3), { width: MAX_SIDE, height: 1 });
	assert.deepEqual(fitSize(0, 100), { width: 0, height: 0 });
	assert.deepEqual(fitSize(800, 600, 400), { width: 400, height: 300 });
});

test('only images are taken from pasted or dropped files', () => {
	const files = [new File(['a'], 'a.png', { type: 'image/png' }), new File(['b'], 'b.txt', { type: 'text/plain' }), new File(['c'], 'c.heic', { type: 'image/heic' })];
	assert.deepEqual(
		picturesIn(files).map((f) => f.name),
		['a.png', 'c.heic']
	);
	assert.deepEqual(picturesIn(null), []);
});

test('at most six pictures in a message', () => {
	assert.deepEqual(room(0, 2), { take: 2, dropped: false });
	assert.deepEqual(room(4, 3), { take: 2, dropped: true });
	assert.deepEqual(room(MAX_PICTURES, 1), { take: 0, dropped: true });
});
