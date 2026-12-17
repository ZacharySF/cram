// node --test: which word on screen a voice is at (words.ts), from the character a browser voice reports or from how
// far through a clip or the silent clock it is
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layout, wordAt, wordAtShare } from './words.ts';

test('the words are spoken as one text, each starting where the voice will report it', () => {
	const l = layout([{ spoken: 'Take' }, { spoken: 'the' }, { spoken: 'slope.' }]);
	assert.equal(l.text, 'Take the slope.');
	assert.deepEqual(l.starts, [0, 5, 9]);
	for (const [i, s] of l.starts.entries()) assert.equal(wordAt(l.starts, s), i);
});

test('a block that ends without a stop gets one, so the voice pauses between blocks', () => {
	const l = layout([{ spoken: 'Slope' }, { spoken: 'rules', end: true }, { spoken: 'Next' }, { spoken: 'one.', end: true }]);
	assert.equal(l.text, 'Slope rules. Next one.');
	assert.equal(l.text.slice(l.starts[2], l.starts[2] + 4), 'Next');
});

test('maths read as several words is still one word on screen', () => {
	const l = layout([{ spoken: 'so' }, { spoken: 'x squared over 2' }, { spoken: 'grows' }]);
	const over = l.text.indexOf('over');
	assert.equal(wordAt(l.starts, over), 1, 'any spoken word of the maths lights the maths');
	assert.equal(wordAt(l.starts, l.text.indexOf('grows')), 2);
});

test('a boundary inside a word, between words or past the end lands on the word it belongs to', () => {
	const l = layout([{ spoken: 'one' }, { spoken: 'two' }, { spoken: 'three' }]);
	assert.equal(wordAt(l.starts, 1), 0);
	assert.equal(wordAt(l.starts, 3), 0, 'the space after a word still belongs to it');
	assert.equal(wordAt(l.starts, 99), 2);
	assert.equal(wordAt(l.starts, -1), -1);
	assert.equal(wordAt([], 0), -1);
});

test('words that say nothing (a picture, a code block) are skipped by the voice but keep their place', () => {
	const l = layout([{ spoken: 'see' }, { spoken: '' }, { spoken: 'here' }]);
	assert.equal(l.text, 'see here');
	assert.equal(wordAt(l.starts, l.text.indexOf('here')), 2);
});

test('how far through the text picks the word there', () => {
	const l = layout([{ spoken: 'aaaa' }, { spoken: 'bbbb' }, { spoken: 'cccc' }]);
	assert.equal(wordAtShare(l, 0), 0);
	assert.equal(wordAtShare(l, 0.5), 1);
	assert.equal(wordAtShare(l, 1), 2);
	assert.equal(wordAtShare(l, 2), 2, 'never past the last word');
});
