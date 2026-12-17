// node --test: a finished quiz's objectives, weakest first (habits.ts), for the final mixed test's weakest spots
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { byObjective, weakest } from './habits.ts';

const q = (id: string, objective: string) => ({ id, objective });
const scored = (pairs: [string, number | null][]) => new Map(pairs.map(([id, score]) => [id, { score }]));

test('objectives come weakest first; still grading goes last, a skipped question counts as nothing', () => {
	const qs = [q('1', 'Find y′'), q('2', 'Find y′'), q('3', 'Tangent lines'), q('4', 'Related rates'), q('5', 'Joined')];
	const objs = byObjective(qs, scored([['1', 1], ['2', 0.5], ['3', 1], ['4', null]]));
	assert.deepEqual(
		objs.map((o) => [o.objective, o.score]),
		[['Joined', 0], ['Find y′', 0.75], ['Tangent lines', 1], ['Related rates', null]]
	);
	assert.equal(objs.find((o) => o.objective === 'Find y′')?.n, 2);
});

test('ties keep the quiz order', () => {
	const objs = byObjective([q('1', 'a'), q('2', 'b')], scored([['1', 0], ['2', 0]]));
	assert.deepEqual(objs.map((o) => o.objective), ['a', 'b']);
});

test('the weakest spots are the worst few below full marks', () => {
	const objs = byObjective(
		[q('1', 'a'), q('2', 'b'), q('3', 'c'), q('4', 'd'), q('5', 'e'), q('6', 'f')],
		scored([['1', 0.2], ['2', 1], ['3', 0], ['4', 0.9], ['5', 0.5], ['6', null]])
	);
	assert.deepEqual([...weakest(objs)], ['c', 'a', 'e']);
	assert.deepEqual([...weakest(byObjective([q('1', 'a')], scored([['1', 1]])))], [], 'all right: none');
});
