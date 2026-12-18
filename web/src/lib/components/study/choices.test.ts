// node --test: a multiple-choice card's front split into its question and choices, its right letter, what a pick
// records, and which front keys pick a choice
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frontDigit, pickResponse, rightChoice, splitChoices } from './choices.ts';

const FRONT = 'Let $f(x)=\\dfrac{3x^2-3x}{x^2-x-6}$. Which statement is correct?\n\n- A. Horizontal $y=3$\n- B. Horizontal $y=0$\n- C. Vertical $x=3$\n- D. Vertical $x=-2$';
const MC = splitChoices(FRONT)!;

test('the question and its choices, letters dropped', () => {
	assert.deepEqual(MC, {
		prompt: 'Let $f(x)=\\dfrac{3x^2-3x}{x^2-x-6}$. Which statement is correct?',
		choices: ['Horizontal $y=3$', 'Horizontal $y=0$', 'Vertical $x=3$', 'Vertical $x=-2$']
	});
	assert.deepEqual(splitChoices('Which?\n* A) one\n* B) two'), { prompt: 'Which?', choices: ['one', 'two'] });
});

test('a front that is not a lettered list in order has no choices', () => {
	assert.equal(splitChoices('Squeeze Theorem?'), null);
	assert.equal(splitChoices('Which?\n\n- A. one'), null);
	assert.equal(splitChoices('Which?\n\n- A. one\n- C. two'), null);
	assert.equal(splitChoices('Which?\n\n- A. one\n- B. two\n\nAnd then more text.'), null);
	assert.equal(splitChoices('Which?\n\n- B. one\n- C. two'), null);
});

test('the back names the right choice by its letter', () => {
	assert.equal(rightChoice('D. Horizontal $y=3$', 4), 3);
	assert.equal(rightChoice('B', 4), 1);
	assert.equal(rightChoice(' B \n', 4), 1);
	assert.equal(rightChoice('C) three', 4), 2);
	assert.equal(rightChoice('E. out of range', 4), null);
	assert.equal(rightChoice('Equal degrees: $y=3/2$', 4), null);
	assert.equal(rightChoice('B: two', 4), 1);
	assert.equal(rightChoice('A horizontal asymptote at $y=3$', 4), null, 'the word "A" is not choice A');
});

test('a pick is recorded as its letter and words, nothing picked as nothing', () => {
	assert.equal(pickResponse(MC, 2), 'C. Vertical $x=3$');
	assert.equal(pickResponse(MC, 0), 'A. Horizontal $y=3$');
	assert.equal(pickResponse(MC, null), '');
});

test('before the turn, 1 to the number of choices picks one; other digits set how sure only without choices', () => {
	assert.deepEqual(frontDigit('1', 4, true), { pick: 0 });
	assert.deepEqual(frontDigit('4', 4, true), { pick: 3 });
	assert.equal(frontDigit('5', 4, true), null, 'past the last choice: nothing, how sure is on ← →');
	assert.equal(frontDigit('0', 4, true), null);
	assert.deepEqual(frontDigit('3', 4, false), { pick: 2 }, 'choices pick even when how sure is not asked');
	assert.deepEqual(frontDigit('7', 0, true), { sure: 7 });
	assert.deepEqual(frontDigit('0', 0, true), { sure: 10 });
	assert.equal(frontDigit('7', 0, false), null, 'no choices and no how sure: digits do nothing');
	assert.equal(frontDigit('x', 4, true), null);
	assert.equal(frontDigit('Enter', 0, true), null);
});
