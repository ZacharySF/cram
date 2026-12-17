// node --test: what the staircase says is left (levels.ts): how many more right first tries reach 3 of the last 4,
// what else the next step waits on, and which units a quiz touched
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Question, Quiz, UnitLevel } from './api/bindings.ts';
import { needs, rightsToGo, STEPS, touched } from './levels.ts';

const level = (over: Partial<UnitLevel> = {}): UnitLevel => ({
	unitId: 'u',
	level: 1,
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

test('more rights needed: the fewest right first tries until 3 of the last 4 are right', () => {
	const T = true;
	const F = false;
	const cases: [boolean[], number][] = [
		[[], 3],
		[[T], 2],
		[[T, T], 1],
		[[T, T, T], 0],
		[[F, T, T], 1],
		[[T, T, T, F], 0],
		[[F, F, F, F], 3],
		[[T, F, T, F], 2],
		[[T, T, F, T], 0]
	];
	for (const [window, n] of cases) assert.equal(rightsToGo(window), n, JSON.stringify(window));
});

test('what the next step waits on', () => {
	const n = needs(level({ window: [true, false], toFix: 2, fixable: 1, making: 1, later: 1 }));
	assert.equal(n.rights, 2);
	assert.equal(n.memory, true, 'no right from memory yet');
	assert.deepEqual([n.fix, n.fixable, n.making, n.later], [2, 1, 1, 1]);
	assert.equal(n.top, false);
	assert.equal(needs(level({ window: [true, true, true], fromMemory: true })).memory, false);
	assert.equal(needs(level({ level: 5 })).top, true, 'nothing past the top step');
	assert.equal(needs(level({ ready: true, held: true })).ready, true);
	assert.equal(STEPS.length, 5);
});

test('the units a quiz touched, each once, in question order', () => {
	const q = (unitId: string) => ({ unitId }) as Question;
	const quiz = { questions: [q('b'), q('a'), q('b'), q('c')], config: { unitIds: ['a'] } } as unknown as Quiz;
	assert.deepEqual(touched(quiz), ['b', 'a', 'c']);
});
