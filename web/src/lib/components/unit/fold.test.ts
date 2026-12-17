// node --test: whether a folded section of the unit page starts open (fold.ts)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { foldOpen } from './fold.ts';

test('folded unless this device kept it open', () => {
	assert.equal(foldOpen(null), false, 'never touched: folded');
	assert.equal(foldOpen('folded'), false);
	assert.equal(foldOpen('open'), true);
	assert.equal(foldOpen('yes'), false, 'anything else reads as folded');
});
