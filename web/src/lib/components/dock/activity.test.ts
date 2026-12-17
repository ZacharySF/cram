// node --test: consecutive activity lines fold into one line that opens on click (activity.ts)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activityRuns, quizLink } from './activity.ts';

const sys = (id: string, extra: { text?: string; widget?: object } = {}) => ({ id, author: 'system', ...extra });
const say = (id: string) => ({ id, author: 'agent' });

test('a run of two or more activity lines folds under its first line; a lone line stays as it is', () => {
	const runs = activityRuns([sys('a'), sys('b'), sys('c'), say('d'), sys('e'), say('f')]);
	assert.deepEqual(runs.get('a'), { head: 'a', size: 3 });
	assert.deepEqual(runs.get('c'), { head: 'a', size: 3 });
	assert.equal(runs.has('d'), false);
	assert.equal(runs.has('e'), false);
});

test('a line carrying a lesson or a widget breaks the run and never folds', () => {
	const runs = activityRuns([sys('a'), sys('b', { widget: {} }), sys('c'), sys('d')]);
	assert.equal(runs.has('a'), false);
	assert.equal(runs.has('b'), false);
	assert.deepEqual(runs.get('d'), { head: 'c', size: 2 });
});

test('a "Made a quiz" line is a quiz tile, never folded', () => {
	const made = sys('q', { text: '[Limits drill](/c/C1/quiz/Q9)' });
	assert.deepEqual(quizLink(made.text), { title: 'Limits drill', href: '/c/C1/quiz/Q9' });
	assert.equal(quizLink('[a page](/c/C1/unit/U1)'), null);
	const runs = activityRuns([sys('a'), made, sys('b')]);
	assert.equal(runs.size, 0);
});
