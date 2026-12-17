// node --test: the review card turning over (flip.ts): which side faces up, whether it moves, and when its height changes
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FLIP_MS, heightTiming, settle, sideFor } from './flip.ts';

test('a card arrives front-up and still', () => {
	assert.deepEqual(sideFor(null, 'a', false, false), { card: 'a', face: 'front', turn: null });
});

test('revealing turns the card over, or swaps the sides with motion reduced', () => {
	const front = sideFor(null, 'a', false, false);
	assert.deepEqual(sideFor(front, 'a', true, false), { card: 'a', face: 'back', turn: 'turn' });
	assert.deepEqual(sideFor(front, 'a', true, true), { card: 'a', face: 'back', turn: 'swap' });
});

test('once turned it rests back-up, and stays put while the same card is edited', () => {
	const back = settle(sideFor(sideFor(null, 'a', false, false), 'a', true, false));
	assert.deepEqual(back, { card: 'a', face: 'back', turn: null });
	assert.equal(sideFor(back, 'a', true, false), back);
});

test('the next card comes front-up without turning back', () => {
	const back = sideFor(sideFor(null, 'a', false, false), 'a', true, false);
	assert.deepEqual(sideFor(back, 'b', false, false), { card: 'b', face: 'front', turn: null });
	// the same card again later in the session (relearn) is a new arrival too
	assert.deepEqual(sideFor(back, 'a#2', false, false), { card: 'a#2', face: 'front', turn: null });
});

test('a card shown already revealed is not turned', () => {
	assert.deepEqual(sideFor(null, 'a', true, false), { card: 'a', face: 'back', turn: null });
});

test('the height grows while the front shows and shrinks once the back shows, so neither side is cut off', () => {
	assert.deepEqual(heightTiming(300, 700), { delay: 0, duration: FLIP_MS / 2 });
	assert.deepEqual(heightTiming(700, 300), { delay: FLIP_MS / 2, duration: FLIP_MS / 2 });
	assert.deepEqual(heightTiming(500, 500), { delay: 0, duration: 0 });
});
