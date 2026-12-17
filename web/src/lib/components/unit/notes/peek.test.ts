// node --test: page peek (peek.ts): which citation links peek, and the cited quote found on its page's text
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { linkCitations } from '../notes.ts';
import { peekPieces, peekTarget } from './peek.ts';

test('a citation with a page peeks at that page; one without, or any other link, does not', () => {
	const md = linkCitations('[p. 209](source:S1?page=241 "q") and [key](source:K2) and [web](https://example.com/x?page=3)', 'C 1');
	const hrefs = [...md.matchAll(/\]\(([^\s)]+)/g)].map((m) => m[1]);
	assert.deepEqual(peekTarget(hrefs[0]), { sourceId: 'S1', page: 241 });
	assert.equal(peekTarget(hrefs[1]), null);
	assert.equal(peekTarget(hrefs[2]), null);
	assert.deepEqual(peekTarget(`http://127.0.0.1:7357${hrefs[0]}`), { sourceId: 'S1', page: 241 }, 'an absolute href too');
	assert.equal(peekTarget('/c/C/sources/S1?page=0'), null);
});

const PAGE = 'SECTION 3.5 Implicit Differentiation\nInstead we can use the method of implicit differ-\nentiation. This consists of differentiating both sides.';

test('the quote is marked where it sits on the page, through a messy text layer', () => {
	const p = peekPieces(PAGE, 'the method of implicit differentiation');
	assert.equal(p.found, true);
	const marked = p.pieces.filter((x) => x.keys.length);
	assert.equal(marked.length, 1);
	assert.equal(marked[0].text, 'the method of implicit differ-\nentiation');
	assert.equal(p.pieces.map((x) => x.text).join(''), PAGE, 'the whole page is still there');
});

test('a quote not on the page, or no quote, marks nothing', () => {
	for (const q of ['the product rule', '']) {
		const p = peekPieces(PAGE, q);
		assert.equal(p.found, false);
		assert.deepEqual(p.pieces, [{ text: PAGE, keys: [] }]);
	}
});
