// node --test: which publishes show their upload progress (share.ts), and how far along they are
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ONE_REQUEST_BYTES, uploadShown } from './share.ts';

test('only courses too big for one request show their upload', () => {
	assert.equal(uploadShown(null), null);
	assert.equal(uploadShown({ sent: 0, total: ONE_REQUEST_BYTES }), null);
	assert.deepEqual(uploadShown({ sent: 0, total: ONE_REQUEST_BYTES + 1 }), { fraction: 0, sent: 0, total: ONE_REQUEST_BYTES + 1 });
});

test('the fraction follows what is up and stays between 0 and 1', () => {
	const total = 4 * ONE_REQUEST_BYTES;
	assert.equal(uploadShown({ sent: ONE_REQUEST_BYTES, total })?.fraction, 0.25);
	assert.equal(uploadShown({ sent: total, total })?.fraction, 1);
	assert.equal(uploadShown({ sent: 2 * total, total })?.fraction, 1);
	assert.equal(uploadShown({ sent: -5, total })?.fraction, 0);
});
