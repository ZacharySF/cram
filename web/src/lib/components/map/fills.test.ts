// node --test: how a map card's dithered fill shows its state (fills.ts)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { levelFill, statusFill } from './fills.ts';

test('Find what you know: some of it is the theme’s colour like known, at about half its density; new has none', () => {
	const known = levelFill('known')!;
	const partial = levelFill('partial')!;
	assert.equal(known.ink, 'accent');
	assert.equal(partial.ink, known.ink, 'one colour at two strengths, not another hue');
	assert.ok(partial.to >= known.to * 0.4 && partial.to <= known.to * 0.6, `${partial.to} vs ${known.to}`);
	assert.equal(levelFill('new'), null);
	assert.equal(levelFill(null), null);
});

test('a unit being learned fills in the theme’s colour, sparser than one mastered', () => {
	const learning = statusFill('learning');
	const mastered = statusFill('mastered');
	assert.equal(learning.ink, 'accent');
	assert.equal(mastered.ink, 'accent');
	assert.ok(learning.to < mastered.to * 0.75 && learning.to > mastered.to * 0.3);
});
