// node --test: the unit page's goal rows (where a goal jumps, how well you know it) and its one next step
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { UnitLevel, WeakObjective } from '../../api/bindings.ts';
import { goalCounts, goalRows, nextStep } from './goals.ts';

const part = (title: string, goals: number[]) => ({ title, goals, blocks: [] });

test('a goal jumps to the first part of the notes that covers it, and nowhere when none does', () => {
	const parts = [part('Reading limits from a graph', [1]), part('0/0: factor', [3]), part('Common mistakes', [3, 1])];
	const rows = goalRows(['Read limits', 'Name the laws', 'Factor 0/0'], parts, [], 'u');
	assert.deepEqual(
		rows.map((r) => r.part),
		['notes-1-reading-limits-from-a-graph', null, 'notes-2-0-0-factor'],
		'a goal without a part is not a link that lands on the notes it is missing from'
	);
	assert.deepEqual(
		goalRows(['Read limits'], [], [], 'u').map((r) => r.part),
		[null],
		'no notes: no goal jumps'
	);
});

test('a goal shows how well you know it from your answers on that unit only', () => {
	const scores: WeakObjective[] = [
		{ unitId: 'u', objective: 'Read limits', score: 1, attempts: 3 },
		{ unitId: 'u', objective: 'Factor 0/0', score: 0.6, attempts: 2 },
		{ unitId: 'other', objective: 'Name the laws', score: 1, attempts: 5 }
	];
	const rows = goalRows(['Read limits', 'Name the laws', 'Factor 0/0'], [], scores, 'u');
	assert.deepEqual(
		rows.map((r) => r.band),
		['strong', 'notStarted', 'shaky'],
		'the same words on another unit do not count'
	);
	assert.equal(goalRows(['Read limits'], [], [{ unitId: 'u', objective: 'Read limits', score: 1, attempts: 2 }], 'u')[0].band, 'shaky', 'all right but asked twice: not strong yet');
});

test('the goals count how many are strong, shaky and new, leaving out the bands none is in', () => {
	const scores: WeakObjective[] = [
		{ unitId: 'u', objective: 'A', score: 1, attempts: 4 },
		{ unitId: 'u', objective: 'B', score: 0.5, attempts: 3 },
		{ unitId: 'u', objective: 'C', score: 0.4, attempts: 1 }
	];
	const rows = goalRows(['A', 'B', 'C', 'D', 'E', 'F'], [], scores, 'u');
	assert.equal(goalCounts(rows), '1 strong · 2 shaky · 3 new');
	assert.equal(goalCounts(goalRows(['A', 'D'], [], scores, 'u')), '1 strong · 1 new', 'no shaky goal: not "0 shaky"');
	assert.equal(goalCounts(goalRows(['D'], [], [], 'u')), '1 new');
});

const level = (over: Partial<UnitLevel> = {}): UnitLevel => ({
	unitId: 'u',
	level: 0,
	held: false,
	window: [],
	fromMemory: false,
	toFix: 0,
	fixable: 0,
	making: 0,
	later: 0,
	ready: false,
	since: 0,
	...over
});
const base = { due: 0, level: level(), started: true, knewIt: false, proven: false, cards: true };

test('the one next step: fix misses, then cards ready, then prove what you said you know, then learn, then climb', () => {
	assert.equal(nextStep({ ...base, due: 5, knewIt: true, level: level({ fixable: 2 }) }).key, 'fix');
	assert.equal(nextStep({ ...base, due: 5, knewIt: true, started: false }).key, 'review');
	assert.equal(nextStep({ ...base, knewIt: true, started: false }).key, 'prove');
	assert.equal(nextStep({ ...base, knewIt: true, proven: true, started: false }).key, 'learn', 'proven already: nothing to prove');
	assert.equal(nextStep({ ...base, started: false }).key, 'learn');
	assert.equal(nextStep(base).key, 'quiz');
	assert.equal(nextStep({ ...base, level: level({ level: 5 }) }).key, 'review-all', 'top step: nothing left to climb');
});

test('the next step names how many, and the level it climbs to', () => {
	assert.equal(nextStep({ ...base, due: 5 }).label, 'Review 5 cards');
	assert.equal(nextStep({ ...base, due: 1 }).label, 'Review 1 card');
	assert.equal(nextStep({ ...base, level: level({ fixable: 1 }) }).label, 'Fix 1 miss');
	assert.equal(nextStep({ ...base, level: level({ level: 2 }) }).label, 'Quiz me for Level 3');
});

test('with flashcards off there are no cards to review: the next step never sends you to them', () => {
	assert.equal(nextStep({ ...base, cards: false, due: 4, started: false }).key, 'learn', 'cards counted as due are not reviewed with flashcards off');
	const top = nextStep({ ...base, cards: false, level: level({ level: 5 }) });
	assert.deepEqual(top, { key: 'practice', label: 'Practice quiz' }, 'top step without cards: questions, not a card review');
});
