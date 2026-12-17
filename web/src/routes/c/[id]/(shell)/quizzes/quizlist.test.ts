// node --test: the Quizzes page's grouping and short rows (quizlist.ts)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupQuizzes, quizName, shortMeta, shortTitle } from './quizlist.ts';

const q = (id: string, kind: string, createdAt: number) => ({ id, createdAt, config: { kind } });

test('groups go Practice, Checkpoint, then the rest; newest first; empty groups dropped', () => {
	const groups = groupQuizzes([
		q('m1', 'mock', 5),
		q('c1', 'checkpoint', 1),
		q('p1', 'practice', 2),
		q('c2', 'checkpoint', 9),
		q('pl', 'placement', 3),
		q('p2', 'practice', 7),
		q('pt', 'pretest', 4)
	] as never);
	assert.deepEqual(
		groups.map((g) => [g.kind, g.quizzes.map((x) => x.id)]),
		[
			['practice', ['p2', 'p1']],
			['checkpoint', ['c2', 'c1']],
			['mock', ['m1']],
			['placement', ['pl']],
			['pretest', ['pt']]
		]
	);
	assert.deepEqual(groupQuizzes([q('c', 'checkpoint', 1)] as never).map((g) => g.kind), ['checkpoint']);
});

test('a title drops the kind its group already names', () => {
	assert.equal(shortTitle('Practice: Computing limits + 8 more', 'Practice'), 'Computing limits + 8 more');
	assert.equal(shortTitle('Checkpoint: Derivatives', 'Checkpoint'), 'Derivatives');
	assert.equal(shortTitle('Mock exam — Exam 2', 'Mock exam'), 'Exam 2');
	assert.equal(shortTitle('Practice questions on limits', 'Practice'), 'Practice questions on limits', 'only a prefix');
	assert.equal(shortTitle('Practice:', 'Practice'), 'Practice:', 'never left empty');
});

test('the meta line is short: count, short date, units only when they add something', () => {
	const day = Date.UTC(2026, 11, 16, 12);
	assert.equal(shortMeta({ units: ['Limits'], title: 'Limits', count: 20, auto: false, at: day }), '20 questions · Dec 16');
	assert.equal(shortMeta({ units: ['Limits', 'Derivatives', 'Integrals'], title: 'Mixed', count: 8, auto: false, at: day }), 'Limits + 2 more · 8 questions · Dec 16');
	assert.equal(shortMeta({ units: ['Limits', 'Derivatives'], title: 'Limits, Derivatives', count: 1, auto: false, at: day }), '1 question · Dec 16');
	assert.equal(shortMeta({ units: [], title: 'Whole course', count: 8, auto: true, at: day }), 'Auto · Dec 16');
});

test('a unit quiz is named from its units as they are called now', () => {
	assert.equal(quizName('Checkpoint: Limits at infinity and asymptotes', 'Checkpoint', ['Limits at infinity']), 'Limits at infinity');
	assert.equal(
		quizName('Practice: Computing limits: graphs, algebra + 8 more', 'Practice', ['Computing limits', ...Array(9).fill('x')]),
		'Computing limits + 9 more'
	);
	assert.equal(quizName('Mock exam', 'Mock exam', []), 'Mock exam', 'whole course keeps its title');
	assert.equal(quizName('Prove it', 'Placement', ['Computing limits', 'Continuity']), 'Prove it', 'a name of its own stays');
	assert.equal(quizName('Practice: Old', 'Practice', []), 'Old');
});
