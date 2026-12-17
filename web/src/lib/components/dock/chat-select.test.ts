// node --test: ticking chats in All chats to delete many at once (chat-select.ts)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deletion, isTicked, kept, selectAll, tick, type ListRow } from './chat-select.ts';

// a ─ a1 ─ a1x, a ─ a2, b, c ─ c1 (the list's order: each chat, then its branches under it)
const ROWS: ListRow[] = [
	{ id: 'a', depth: 0 },
	{ id: 'a1', depth: 1 },
	{ id: 'a1x', depth: 2 },
	{ id: 'a2', depth: 1 },
	{ id: 'b', depth: 0 },
	{ id: 'c', depth: 0 },
	{ id: 'c1', depth: 1 }
];
const ids = (s: ReadonlySet<string>) => [...s].sort();

test('a click ticks a row, a second click unticks it, and the click becomes the anchor', () => {
	let s = tick(new Set(), ROWS, 'b', null, false);
	assert.deepEqual(ids(s.picked), ['b']);
	assert.equal(s.anchor, 'b');
	s = tick(s.picked, ROWS, 'b', s.anchor, false);
	assert.deepEqual(ids(s.picked), []);
});

test('shift-click ticks every row from the anchor to the clicked one, either direction', () => {
	const down = tick(new Set(['a2']), ROWS, 'c1', 'a2', true);
	assert.deepEqual(ids(down.picked), ['a2', 'b', 'c']);
	const up = tick(new Set(['c1']), ROWS, 'a1x', 'c1', true);
	assert.deepEqual(ids(up.picked), ['a1x', 'a2', 'b', 'c']);
});

test('shift-click on a ticked row unticks the range; with no anchor it is a plain click', () => {
	const s = tick(new Set(['b', 'c']), ROWS, 'c', 'b', true);
	assert.deepEqual(ids(s.picked), []);
	assert.deepEqual(ids(tick(new Set(), ROWS, 'b', null, true).picked), ['b']);
	assert.deepEqual(ids(tick(new Set(), ROWS, 'b', 'gone', true).picked), ['b']);
});

test('a branch under a ticked chat goes with it: it shows ticked, cannot be clicked, and is not picked itself', () => {
	const s = tick(new Set(), ROWS, 'a', null, false);
	assert.deepEqual(ids(s.picked), ['a']);
	assert.equal(isTicked(ROWS, s.picked, 'a1x'), 'covered');
	assert.equal(isTicked(ROWS, s.picked, 'a'), 'picked');
	assert.equal(isTicked(ROWS, s.picked, 'b'), 'no');
	assert.deepEqual(tick(s.picked, ROWS, 'a1', s.anchor, false), s);
	// ticking the parent after its branch: the branch is covered, not double-counted
	assert.deepEqual(ids(tick(new Set(['a1']), ROWS, 'a', null, false).picked), ['a']);
});

test('select all ticks the top-level chats only: their branches come along', () => {
	assert.deepEqual(ids(selectAll(ROWS)), ['a', 'b', 'c']);
	for (const r of ROWS) assert.notEqual(isTicked(ROWS, selectAll(ROWS), r.id), 'no');
});

test('deleting picks one call per ticked chat and counts the branches going with them', () => {
	const d = deletion(ROWS, new Set(['a', 'c1']));
	assert.deepEqual(d.ids, ['a', 'c1']);
	assert.equal(d.chats, 5);
	assert.equal(d.branches, 3);
	const leaf = deletion(ROWS, new Set(['b']));
	assert.deepEqual(leaf, { ids: ['b'], chats: 1, branches: 0 });
});

test('after a delete only the ticks on chats still listed stay', () => {
	const left = ROWS.filter((r) => !['a', 'a1', 'a1x', 'a2'].includes(r.id));
	assert.deepEqual(ids(kept(left, new Set(['a', 'b']))), ['b']);
	assert.deepEqual(ids(kept(left, new Set(['a']))), []);
});
