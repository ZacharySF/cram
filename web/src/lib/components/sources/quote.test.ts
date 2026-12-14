// node --test: finding a card's quote in a page's text (quote.ts) and cutting the text into marked runs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findQuote, splitMarks } from './quote.ts';

/** The text each span covers, joined: what the reader would highlight. */
function covered(items: string[], quote: string): string | null {
	const spans = findQuote(items, quote);
	return spans && spans.map((s) => items[s.item].slice(s.start, s.end)).join('|');
}

test('a quote is found across text runs, whatever the spacing between them', () => {
	const items = ['Recall the chain rule. ', 'Suppose that z = f(x,', ' y) is differentiable,', 'where x = g(t).'];
	assert.equal(covered(items, 'Suppose that z = f(x, y) is differentiable'), 'Suppose that z = f(x,|y) is differentiable');
	// runs with no space between them still match a quote that has one, and the other way round
	assert.equal(covered(['the', 'chain', 'rule'], 'the chain rule'), 'the|chain|rule');
	assert.equal(covered(['the  chain\n rule'], 'thechain rule'), 'the  chain\n rule');
});

test('a word broken over two lines with a hyphen still matches', () => {
	const items = ['each giving a rule for differ-', 'entiating a composite function'];
	assert.equal(covered(items, 'a rule for differentiating a composite'), 'a rule for differ|entiating a composite');
	// a soft hyphen too
	assert.equal(covered(['differ\u00ad', 'entiable'], 'differentiable'), 'differ|entiable');
});

test('case, curly quotes, dashes and ligatures don’t stop a match', () => {
	assert.equal(covered(['The “ﬁrst” version — here'], '"first" version - here'), '“ﬁrst” version — here');
	assert.equal(covered(['A Pointer HOLDS an address'], 'a pointer holds an address'), 'A Pointer HOLDS an address');
});

test('the span starts and ends on the quote, not on whole runs', () => {
	const items = ['int *p = &x; // p holds the address of x', 'and *p reads x.'];
	const spans = findQuote(items, 'p holds the address of x and');
	assert.deepEqual(spans, [
		{ item: 0, start: 16, end: 40 },
		{ item: 1, start: 0, end: 3 }
	]);
});

test('nothing to find: an empty quote, or one not on the page', () => {
	assert.equal(findQuote(['some text'], ''), null);
	assert.equal(findQuote(['some text'], '  \n '), null);
	assert.equal(findQuote(['some text'], 'other text'), null);
	assert.equal(findQuote([], 'x'), null);
});

test('marks cut a run into plain and marked pieces, overlaps carrying both keys', () => {
	assert.deepEqual(splitMarks('abcdefgh', []), [{ text: 'abcdefgh', keys: [] }]);
	assert.deepEqual(
		splitMarks('abcdefgh', [
			{ start: 2, end: 5, key: 'a' },
			{ start: 4, end: 7, key: 'b' }
		]),
		[
			{ text: 'ab', keys: [] },
			{ text: 'cd', keys: ['a'] },
			{ text: 'e', keys: ['a', 'b'] },
			{ text: 'fg', keys: ['b'] },
			{ text: 'h', keys: [] }
		]
	);
	// out of range and empty marks are ignored
	assert.deepEqual(splitMarks('abc', [{ start: 1, end: 1, key: 'x' }, { start: 2, end: 9, key: 'y' }]), [
		{ text: 'ab', keys: [] },
		{ text: 'c', keys: ['y'] }
	]);
});
