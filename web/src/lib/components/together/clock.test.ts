// node --test: the room's shared timer reads the same on both screens, and names read as people say them
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clock, firstName, names, timeLeft } from './clock.ts';

const MIN = 60_000;

test('time left runs from the host’s start and stops at zero', () => {
	const t = { minutes: 25, leftMs: 25 * MIN, runningSince: 1_000 };
	assert.equal(timeLeft(t, 1_000), 25 * MIN);
	assert.equal(timeLeft(t, 1_000 + 6 * MIN + 18_000), 18 * MIN + 42_000);
	assert.equal(timeLeft(t, 1_000 + 99 * MIN), 0);
	assert.equal(timeLeft(t, 0), 25 * MIN, 'a clock a little behind never adds time');
	assert.equal(timeLeft({ minutes: 25, leftMs: 19 * MIN, runningSince: null }, 1e12), 19 * MIN, 'paused');
});

test('the clock reads minutes and seconds, rounding up', () => {
	assert.equal(clock(18 * MIN + 42_000), '18:42');
	assert.equal(clock(18 * MIN + 41_001), '18:42');
	assert.equal(clock(25 * MIN), '25:00');
	assert.equal(clock(5_000), '0:05');
	assert.equal(clock(0), '0:00');
	assert.equal(clock(-20), '0:00');
});

test('names: first names joined like a sentence', () => {
	assert.equal(firstName('  Marcus Webb '), 'Marcus');
	assert.equal(names([]), '');
	assert.equal(names([{ name: 'Marcus Webb' }]), 'Marcus');
	assert.equal(names([{ name: 'Marcus Webb' }, { name: 'Priya' }]), 'Marcus and Priya');
	assert.equal(names([{ name: 'Marcus' }, { name: 'Priya' }, { name: 'Sam Lee' }]), 'Marcus, Priya and Sam');
});
