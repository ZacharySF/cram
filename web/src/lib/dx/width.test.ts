// node --test: how wide unit pages read on this device and where their parts sit, as saved with the look
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SIDE_LIST, pageWidth, partsPlace, sideFits } from './width.ts';

test('unit pages are wide until narrow is chosen on this device', () => {
	assert.equal(pageWidth(undefined), 'wide', 'nothing saved yet');
	assert.equal(pageWidth('narrow'), 'narrow', 'narrow, read back');
	assert.equal(pageWidth('wide'), 'wide', 'wide, read back');
});

test('a saved width that is not one of the two reads as wide', () => {
	for (const bad of ['Narrow', 'thin', '', 740, true, null, {}]) assert.equal(pageWidth(bad), 'wide', JSON.stringify(bad));
});

test('the parts of a unit page sit on top until the left is chosen on this device', () => {
	assert.equal(partsPlace(undefined), 'top', 'nothing saved yet');
	assert.equal(partsPlace('left'), 'left', 'left, read back');
	assert.equal(partsPlace('top'), 'top', 'top, read back');
	for (const bad of ['Left', 'right', '', 1, true, null, {}]) assert.equal(partsPlace(bad), 'top', JSON.stringify(bad));
});

test('a narrow page has room for the parts on the left once the margin beside its column holds the list', () => {
	// the column stays centred, so the room left over splits into two margins and the list fits in one of them
	const least = 740 + 2 * (SIDE_LIST.width + SIDE_LIST.gap + SIDE_LIST.edge);
	assert.equal(sideFits(least, 'narrow'), true, 'just enough');
	assert.equal(sideFits(least - 1, 'narrow'), false, 'a pixel short');
	assert.equal(sideFits(1300, 'narrow'), true, 'a wide screen with the sidebar open');
	assert.equal(sideFits(860, 'narrow'), false, 'the dock open beside it');
	assert.equal(sideFits(390, 'narrow'), false, 'a phone');
});

test('a wide page makes room for the parts on the left while its column still reads at the narrow width', () => {
	assert.equal(sideFits(1100, 'wide'), true, 'too little margin when narrow, but wide gives up a slim column');
	assert.equal(sideFits(1100, 'narrow'), false);
	assert.equal(sideFits(900, 'wide'), false, 'the notes would read narrower than the narrow column');
	assert.equal(sideFits(390, 'wide'), false, 'a phone');
});
