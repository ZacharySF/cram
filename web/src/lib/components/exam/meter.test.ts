// node --test: the Exam prep page's meter card (meter.ts): the readiness bar's cells, strong then shaky then not
// started, each in road order, with its counts; the memory numbers (recall now, reviews a day, right when sure)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Insights, Readiness, ReadinessBand } from '#lib/api/bindings.ts';
import { memory, readinessBar } from './meter.ts';

const units = [
	{ id: 'a', title: 'Limits', module: 'Ch 1' },
	{ id: 'b', title: 'Derivatives', module: 'Ch 2' },
	{ id: 'c', title: 'Continuity', module: 'Ch 1' },
	{ id: 'd', title: 'Chain rule', module: 'Ch 2' },
	{ id: 'e', title: 'Not on the exam', module: 'Ch 3' }
];
const readiness = (bands: [string, ReadinessBand][], ready = 0.25): Readiness => ({
	ready,
	unitsTotal: bands.length,
	unitsStrong: bands.filter(([, b]) => b === 'strong').length,
	units: bands.map(([unitId, band]) => ({ unitId, band, score: 0 }))
});

test('one cell per unit on the exam: strong, then shaky, then not started, each in road order', () => {
	// road order is a, c (Ch 1), then b, d (Ch 2); readiness lists them in another order
	const bar = readinessBar(units, readiness([['d', 'shaky'], ['b', 'strong'], ['a', 'notStarted'], ['c', 'shaky']]));
	assert.deepEqual(
		bar.cells.map((c) => [c.unitId, c.band]),
		[['b', 'strong'], ['c', 'shaky'], ['d', 'shaky'], ['a', 'notStarted']]
	);
	assert.deepEqual(bar.cells.map((c) => c.title), ['Derivatives', 'Continuity', 'Chain rule', 'Limits']);
	assert.deepEqual(bar.counts, { strong: 1, shaky: 2, notStarted: 1 });
});

test('the bar reads ready now as a whole percent, none without units on the exam', () => {
	assert.equal(readinessBar(units, readiness([['a', 'shaky']], 0.1877)).ready, 19);
	const empty = readinessBar(units, readiness([], 0));
	assert.equal(empty.ready, null);
	assert.deepEqual(empty.cells, []);
	assert.deepEqual(empty.counts, { strong: 0, shaky: 0, notStarted: 0 });
});

const insights = (over: Partial<Insights>): Insights => ({
	forecast: [],
	dueWeek: 0,
	calibration: [],
	mistakes: [],
	weakObjectives: [],
	activity: [],
	...over
});

test('memory: recall now is today on the forecast, reviews spread over the week rounded up', () => {
	const m = memory(insights({ forecast: [{ day: '2026-12-17', recall: 0.62 }, { day: '2026-12-18', recall: 0.6 }], dueWeek: 52 }));
	assert.equal(m.recall, 0.62);
	assert.equal(m.reviews, 52);
	assert.equal(m.perDay, 8);
	assert.equal(memory(insights({ dueWeek: 7 })).perDay, 1);
	assert.equal(memory(insights({ dueWeek: 0 })).perDay, 0);
	assert.equal(memory(insights({})).recall, null);
});

test('memory: right when sure counts only the sure answers, none until there are some', () => {
	const m = memory(
		insights({
			calibration: [
				{ confidence: 'guess', total: 10, correct: 1 },
				{ confidence: 'sure', total: 8, correct: 6 }
			]
		})
	);
	assert.equal(m.sureRight, 0.75);
	assert.equal(memory(insights({ calibration: [{ confidence: 'sure', total: 0, correct: 0 }] })).sureRight, null);
	assert.equal(memory(insights({ calibration: [{ confidence: 'unsure', total: 4, correct: 4 }] })).sureRight, null);
});
