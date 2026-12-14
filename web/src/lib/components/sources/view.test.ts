// node --test: how the reader shows a source (view.ts) and which units and cards it lists beside a page
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { feeds, viewOf } from './view.ts';
import type { Card, Unit } from '../../api/bindings.ts';

test('a source opens by what its file is', () => {
	const s = (name: string, kind = 'textbook') => ({ name, kind }) as Parameters<typeof viewOf>[0];
	assert.equal(viewOf(s('Stroustrup ch.12.PDF')), 'pdf');
	assert.equal(viewOf(s('Lecture 3.md', 'notes')), 'text');
	assert.equal(viewOf(s('notes.txt', 'notes')), 'text');
	assert.equal(viewOf(s('main.cpp', 'other')), 'text');
	assert.equal(viewOf(s('board.JPG', 'other')), 'image');
	assert.equal(viewOf(s('slide.webp', 'slides')), 'image');
	assert.equal(viewOf(s('cppreference', 'link')), 'link');
	assert.equal(viewOf(s('deck.pptx', 'slides')), 'file');
	assert.equal(viewOf(s('page.html', 'other')), 'file');
});

const unit = (id: string, refs: string[] = []) =>
	({ id, title: id.toUpperCase(), sourceRefs: refs.map((sourceId) => ({ sourceId, locator: `${sourceId} §1` })) }) as unknown as Unit;
const card = (id: string, unitId: string, provenance: Card['provenance'] = null) => ({ id, unitId, provenance }) as unknown as Card;
const on = (sourceId: string, page: number | null, quote = 'q') => ({ sourceId, page, quote });

test('beside a page: the units whose cards came from it, in map order, then the units citing the source', () => {
	const units = [unit('a', ['book']), unit('b'), unit('c', ['book']), unit('d', ['other'])];
	const cards = [
		card('a1', 'a', on('book', 12)),
		card('a2', 'a'),
		card('b1', 'b', on('book', 12)),
		card('b2', 'b', on('book', 13)),
		card('c1', 'c', on('book', 40)),
		card('c2', 'c'),
		card('d1', 'd', on('other', 12))
	];
	const f = feeds(units, cards, 'book', 12, new Map());
	assert.deepEqual(
		f.here.map((g) => [g.unit.id, g.cards.map((c) => c.id)]),
		[
			['a', ['a1']],
			['b', ['b1']]
		]
	);
	// cards without a passage fall back to their unit's refs: listed, not highlighted
	assert.deepEqual(
		f.cited.map((g) => [g.unit.id, g.locator, g.cards.map((c) => c.id)]),
		[
			['a', 'book §1', ['a2']],
			['c', 'book §1', ['c2']]
		]
	);
	assert.deepEqual(f.pages, [12, 13, 40]);
	assert.equal(feeds(units, cards, 'book', 13, new Map()).here[0].cards[0].id, 'b2');
});

test('a passage without a page counts on the page it was found on; a text source has no pages', () => {
	const units = [unit('a')];
	const cards = [card('a1', 'a', on('book', null)), card('a2', 'a', on('book', 3))];
	assert.deepEqual(feeds(units, cards, 'book', 7, new Map()).here, []);
	const found = new Map([['a1', 7]]);
	assert.deepEqual(
		feeds(units, cards, 'book', 7, found).here.map((g) => g.cards.map((c) => c.id)),
		[['a1']]
	);
	assert.deepEqual(feeds(units, cards, 'book', 7, found).pages, [3, 7]);
	// no pages: everything from the source is here
	assert.deepEqual(
		feeds(units, cards, 'book', null, new Map()).here.map((g) => g.cards.map((c) => c.id)),
		[['a1', 'a2']]
	);
});

test('a unit citing the source whose cards all have passages is not listed again', () => {
	const units = [unit('a', ['book'])];
	const cards = [card('a1', 'a', on('book', 2))];
	assert.deepEqual(feeds(units, cards, 'book', 2, new Map()).cited, []);
	// with no cards at all it is listed, with its locator
	assert.deepEqual(
		feeds(units, [], 'book', 2, new Map()).cited.map((g) => [g.unit.id, g.cards.length]),
		[['a', 0]]
	);
});
