// node --test: a multiple-choice card's front split into its question and choices, its right letter, Why as steps
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rightChoice, sentences, splitChoices } from './mc.ts';

const FRONT = 'Let $f(x)=\\dfrac{3x^2-3x}{x^2-x-6}$. Which statement is correct?\n\n- A. Horizontal $y=3$\n- B. Horizontal $y=0$\n- C. Vertical $x=3$\n- D. Vertical $x=-2$';

test('the question and its choices, letters dropped', () => {
	assert.deepEqual(splitChoices(FRONT), {
		prompt: 'Let $f(x)=\\dfrac{3x^2-3x}{x^2-x-6}$. Which statement is correct?',
		choices: ['Horizontal $y=3$', 'Horizontal $y=0$', 'Vertical $x=3$', 'Vertical $x=-2$']
	});
});

test('a front that is not a lettered list in order has no choices', () => {
	assert.equal(splitChoices('Squeeze Theorem?'), null);
	assert.equal(splitChoices('Which?\n\n- A. one'), null);
	assert.equal(splitChoices('Which?\n\n- A. one\n- C. two'), null);
	assert.equal(splitChoices('Which?\n\n- A. one\n- B. two\n\nAnd then more text.'), null);
});

test('the back names the right choice by its letter', () => {
	assert.equal(rightChoice('D. Horizontal $y=3$', 4), 3);
	assert.equal(rightChoice('B', 4), 1);
	assert.equal(rightChoice('E. out of range', 4), null);
	assert.equal(rightChoice('Equal degrees: $y=3/2$', 4), null);
});

test('steps end at a full stop before a capital or a formula, never inside maths', () => {
	assert.deepEqual(sentences('$f(x)=\\frac{a}{b}$. No factor cancels. So $y=3.5$ here. $x=0$ is a zero.'), [
		'$f(x)=\\frac{a}{b}$.',
		'No factor cancels.',
		'So $y=3.5$ here.',
		'$x=0$ is a zero.'
	]);
	assert.deepEqual(sentences('One line, no stop'), ['One line, no stop']);
});
