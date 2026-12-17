// node --test: Short bursts (bursts.ts): the pacer that says when a break is due
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BURST_MIN, Pacer } from './bursts.ts';

const MIN = 60_000;

test('the pacer counts study time only, once however many screens study at once', () => {
	const p = new Pacer();
	p.studying(true, 0);
	p.studying(true, 2 * MIN);
	p.studying(false, 5 * MIN);
	assert.equal(p.worked(6 * MIN), 6 * MIN, 'one screen left still studies');
	p.studying(false, 6 * MIN);
	assert.equal(p.worked(30 * MIN), 6 * MIN, 'nothing studying: the clock stands');
	assert.equal(p.due(30 * MIN), false);
	p.studying(true, 30 * MIN);
	assert.equal(p.due(33 * MIN), false);
	assert.equal(p.due(34 * MIN), true, 'ten minutes of study in all');
});

test('a break starts a fresh piece, and its own time is never study', () => {
	const p = new Pacer();
	p.studying(true, 0);
	p.rest(10 * MIN);
	assert.equal(p.resting(), true);
	assert.equal(p.breakLeft(11 * MIN), MIN, 'a 2-minute break');
	assert.equal(p.worked(11 * MIN), 0);
	p.resume(12 * MIN);
	assert.equal(p.resting(), false);
	assert.equal(p.worked(15 * MIN), 3 * MIN, 'still studying after it: the screen never closed');
	assert.equal(p.due(22 * MIN), true);
});

test('the pacer survives a reload from what it saved', () => {
	const p = new Pacer();
	p.studying(true, 0);
	const saved = p.save(4 * MIN);
	const q = Pacer.load(saved);
	assert.equal(q.worked(9 * MIN), 4 * MIN, 'a reload is not study until a screen studies again');
	q.studying(true, 9 * MIN);
	assert.equal(q.due(15 * MIN), true);
});
