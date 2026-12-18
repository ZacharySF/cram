// node --test: Why cut into numbered steps
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sentences } from './mc.ts';

test('steps end at a full stop before a capital or a formula, never inside maths', () => {
	assert.deepEqual(sentences('$f(x)=\\frac{a}{b}$. No factor cancels. So $y=3.5$ here. $x=0$ is a zero.'), [
		'$f(x)=\\frac{a}{b}$.',
		'No factor cancels.',
		'So $y=3.5$ here.',
		'$x=0$ is a zero.'
	]);
	assert.deepEqual(sentences('One line, no stop'), ['One line, no stop']);
});
