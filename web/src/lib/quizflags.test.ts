// node --test: a quiz's flagged questions (quizflags.ts) are done without an answer, so taking the quiz never comes
// back to them, and the results count them apart: no miss, no card, not in the score's questions
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Answer, Question, Quiz } from './api/bindings.ts';
import { nextOpen, tally } from './quizflags.ts';

const question = (id: string): Question => ({
	id,
	unitId: 'u',
	kind: 'mcq',
	prompt: id,
	choices: ['a', 'b'],
	answer: '0',
	tolerance: 0,
	explanation: '',
	objective: 'o',
	difficulty: 1
});
const answer = (questionId: string, score: number | null): Answer => ({
	questionId,
	response: '1',
	confidence: null,
	score,
	feedback: '',
	gradedBy: score === null ? 'pending' : 'auto',
	elapsedMs: 1000
});
const quiz = (answers: Answer[], flagged: string[]): Quiz =>
	({ id: 'z', questions: ['q0', 'q1', 'q2', 'q3'].map(question), answers, flagged }) as unknown as Quiz;

test('taking a quiz skips a flagged question: never asked again, even unanswered', () => {
	const z = quiz([answer('q0', 1)], ['q1']);
	assert.equal(nextOpen(z, -1), 2, 'the first open one, past the flagged');
	assert.equal(nextOpen(z, 2), 3);
	assert.equal(nextOpen(quiz([answer('q0', 1), answer('q2', 1), answer('q3', 0)], ['q1']), -1), -1, 'all done');
	assert.equal(nextOpen({ ...z, flagged: undefined } as Quiz, -1), 1, 'an older quiz has none');
});

test('the results count flagged questions apart: no miss, no card from it', () => {
	// q1 wrong then flagged, q3 flagged unanswered; q2 wrong and q0 right count
	const t = tally(quiz([answer('q0', 1), answer('q1', 0), answer('q2', 0)], ['q1', 'q3']));
	assert.equal(t.flagged, 2);
	assert.deepEqual(
		t.counted.map((q) => q.id),
		['q0', 'q2']
	);
	assert.deepEqual(
		t.misses.map((q) => q.id),
		['q2']
	);
	const none = tally(quiz([answer('q0', 1)], []));
	assert.equal(none.flagged, 0);
	assert.deepEqual(
		none.misses.map((q) => q.id),
		['q1', 'q2', 'q3'],
		'unanswered questions that count are misses'
	);
});
