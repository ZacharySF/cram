// node --test: Calm mode's text (calm.ts): the same facts without countdowns, clocks or scolding, and nothing changed
// with it off
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { examLine, paceStop, quizOutcome, verdictWord } from './calm.ts';

const DAY = 86_400_000;
const now = new Date(2026, 11, 16, 12).getTime();
const feb1 = new Date(2027, 1, 1, 9).getTime();

test('the exam line counts down only with calm off; calm says the date', () => {
	assert.equal(examLine({ label: 'Final', examAt: feb1, calm: false, now }), 'Final in 47 days');
	const calm = examLine({ label: 'Final', examAt: feb1, calm: true, now });
	assert.match(calm, /^Final /);
	assert.doesNotMatch(calm, /\bdays?\b|\bin\b/, calm);
	assert.equal(examLine({ label: 'Exam', examAt: now + 2 * 3_600_000, calm: false, now }), 'Exam today');
	assert.equal(examLine({ label: 'Exam', examAt: now + 2 * 3_600_000, calm: true, now }), 'Exam today', 'today is a fact, not a countdown');
	assert.equal(examLine({ label: 'Exam', examAt: now + DAY, calm: false, now }), 'Exam in 1 day');
	assert.doesNotMatch(examLine({ label: 'Exam', examAt: now + DAY, calm: true, now }), /\bday\b/);
});

test('a miss reads "Not yet" in calm mode; a right answer reads the same either way', () => {
	assert.equal(verdictWord(false, false), 'Not quite');
	assert.equal(verdictWord(false, true), 'Not yet');
	assert.equal(verdictWord(true, false), verdictWord(true, true));
});

test('a day of the plan that slipped is carried over, not missed, in calm mode', () => {
	assert.deepEqual(paceStop('behind', 3, false), { word: 'Missed 3', sub: 'moved ahead' });
	const calm = paceStop('behind', 3, true);
	assert.doesNotMatch(`${calm.word} ${calm.sub}`, /miss|behind|late/i);
	assert.match(calm.word, /3/, 'the count stays: it is the fact');
	assert.deepEqual(paceStop('ahead', 2, true), paceStop('ahead', 2, false), 'ahead is good news either way');
});

test('below the pass mark is practice in calm mode', () => {
	assert.equal(quizOutcome(false, false), 'Below the pass mark this time. The misses below show where.');
	assert.doesNotMatch(quizOutcome(false, true), /below the pass|miss/i);
	assert.equal(quizOutcome(true, true), quizOutcome(true, false));
});
