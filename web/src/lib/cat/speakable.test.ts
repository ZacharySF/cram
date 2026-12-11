// node --test: what the Cat tutor says aloud (speakable.ts)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mathWords, sentences, speakable } from './speakable.ts';

test('powers, fractions and roots read as words', () => {
	assert.equal(mathWords('x^2'), 'x squared');
	assert.equal(mathWords('y^3 + 1'), 'y cubed plus 1');
	assert.equal(mathWords('e^{-x}'), 'e to the minus x');
	assert.equal(mathWords('x^{10}'), 'x to the 10');
	assert.equal(mathWords('\\frac{a}{b}'), 'a over b');
	assert.equal(mathWords('\\tfrac{x^2}{2}'), 'x squared over 2');
	assert.equal(mathWords('\\sqrt{x}'), 'the square root of x');
	assert.equal(mathWords('a_1 = 2 \\cdot b'), 'a sub 1 equals 2 times b');
});

test('greek letters, limits and relations', () => {
	assert.equal(mathWords('\\theta \\le \\pi'), 'theta is at most pi');
	assert.equal(mathWords('\\lim_{h\\to0} f'), 'the limit as h to 0 of f');
	assert.equal(mathWords('\\vec{a} \\ne \\vec{b}'), 'vector a is not vector b');
	assert.equal(mathWords('\\left( x - 1 \\right)'), '( x minus 1 )');
});

test('markdown loses its symbols and keeps its words', () => {
	assert.equal(speakable('## The idea\n\nThis is **really** _simple_, see [the notes](https://x.org).'), 'The idea. This is really simple, see the notes.');
	assert.equal(speakable('- one\n- two\n1. three'), 'one. two. three.');
	assert.equal(speakable('> quoted `code` here'), 'quoted code here.');
	assert.equal(speakable('Run this:\n```js\nlet x = 1;\n```\nDone.'), 'Run this: Done.');
	assert.equal(speakable('![a cat](cat.png)Meow'), 'Meow.');
});

test('inline and display maths inside a message', () => {
	assert.equal(speakable('So $x^2$ grows fast.'), 'So x squared grows fast.');
	assert.equal(speakable('The rule:\n$$\\frac{a}{b} = c$$'), 'The rule: a over b equals c.');
	assert.equal(speakable('It costs $5 and $6 dollars'), 'It costs $5 and $6 dollars.');
});

test('sentences: short ones ride together, long ones split at commas, nothing lost', () => {
	const long = `${'one, two, three, four, five, six, seven, eight, nine, ten, '.repeat(8)}done.`;
	const text = `Hi. Now the product rule: the first term is u prime v. ${long} What is y prime?`;
	const parts = sentences(text);
	assert.ok(parts.length > 2, `${parts.length} parts`);
	assert.ok(parts.every((p) => p.length <= 300 && p.length > 0));
	assert.equal(parts.join(' ').split(/\s+/).join(' '), text.split(/\s+/).join(' '));
	assert.ok(parts[0].startsWith('Hi. Now the product rule'), 'a tiny first sentence rides with the next');
});
