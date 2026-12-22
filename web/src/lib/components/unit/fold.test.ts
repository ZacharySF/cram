// node --test: whether a folded section of the unit page starts open, and the parts of its notes (fold.ts)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { foldOpen, foldedParts, jumpOpens, keepPart, partKey, partOpen } from './fold.ts';

test('folded unless this device kept it open', () => {
	assert.equal(foldOpen(null), false, 'never touched: folded');
	assert.equal(foldOpen('folded'), false);
	assert.equal(foldOpen('open'), true);
	assert.equal(foldOpen('yes'), false, 'anything else reads as folded');
});

// ── the parts of a unit's notes: open unless this device folded them ──

/** A stand-in for localStorage: what was kept, by key. */
function storage(init: Record<string, string> = {}) {
	const m = new Map(Object.entries(init));
	return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}

test('a part is kept per unit and per part', () => {
	assert.equal(partKey('U1', 'notes-1-power-rule'), 'cram.unit.part.U1.notes-1-power-rule');
	assert.notEqual(partKey('U1', 'notes-1-a'), partKey('U2', 'notes-1-a'), 'the same part in another unit is its own');
	assert.notEqual(partKey('U1', 'notes-1-a'), partKey('U1', 'notes-2-b'));
});

test('a part is open unless this device folded it', () => {
	assert.equal(partOpen(null), true, 'never touched: open');
	assert.equal(partOpen('folded'), false);
	assert.equal(partOpen('open'), true);
	assert.equal(partOpen('yes'), true, 'anything else reads as open');
});

test('folding keeps the part folded; opening leaves nothing behind', () => {
	const s = storage();
	keepPart(s, 'k', false);
	assert.equal(s.getItem('k'), 'folded');
	assert.equal(partOpen(s.getItem('k')), false);
	keepPart(s, 'k', true);
	assert.equal(s.m.has('k'), false, 'open is the default: no key for it');
	assert.equal(partOpen(s.getItem('k')), true);
});

test('the folded parts of a unit, as this device kept them', () => {
	const s = storage({
		'cram.unit.part.U1.notes-2-b': 'folded',
		'cram.unit.part.U1.notes-3-c': 'open',
		'cram.unit.part.U2.notes-1-a': 'folded'
	});
	assert.deepEqual([...foldedParts(s, 'U1', ['notes-1-a', 'notes-2-b', 'notes-3-c'])], ['notes-2-b']);
	assert.deepEqual([...foldedParts(s, 'U2', ['notes-1-a'])], ['notes-1-a']);
	assert.deepEqual([...foldedParts(s, 'U3', ['notes-1-a'])], [], 'a unit never touched: all open');
});

test('a jump opens the folded part it lands on', () => {
	const folded = new Set(['notes-2-power-rule', 'notes-3-e-x']);
	assert.equal(jumpOpens('notes-2-power-rule', folded), 'notes-2-power-rule', 'an id, as the side list jumps');
	assert.equal(jumpOpens('#notes-3-e-x', folded), 'notes-3-e-x', 'the address’s hash');
	assert.equal(jumpOpens('#notes-%32-power-rule', folded), 'notes-2-power-rule', 'percent-encoded');
	assert.equal(jumpOpens('notes-1-limits', folded), null, 'an open part: nothing to open');
	assert.equal(jumpOpens('#notes', folded), null, 'the notes as a whole');
	assert.equal(jumpOpens('#cards', folded), null);
	assert.equal(jumpOpens('', folded), null, 'no hash');
	assert.equal(jumpOpens('#%E0%A4%A', folded), null, 'a broken hash is no part');
});
