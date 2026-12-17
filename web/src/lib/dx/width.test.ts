// node --test: how wide unit pages read on this device, as saved with the look
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pageWidth } from './width.ts';

test('unit pages are wide until narrow is chosen on this device', () => {
	assert.equal(pageWidth(undefined), 'wide', 'nothing saved yet');
	assert.equal(pageWidth('narrow'), 'narrow', 'narrow, read back');
	assert.equal(pageWidth('wide'), 'wide', 'wide, read back');
});

test('a saved width that is not one of the two reads as wide', () => {
	for (const bad of ['Narrow', 'thin', '', 740, true, null, {}]) assert.equal(pageWidth(bad), 'wide', JSON.stringify(bad));
});
