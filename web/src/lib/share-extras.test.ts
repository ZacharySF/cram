// node --test: what the share sheet says about ready-made questions (share-extras.ts)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { probesState } from './share-extras.ts';

test('ready-made questions: off, none in what is shared, some, all, or being written', () => {
	const bank = { unitIds: ['a', 'b'], writing: false };
	assert.deepEqual(probesState(false, bank, ['a', 'b']), { kind: 'off' });
	assert.deepEqual(probesState(true, bank, ['a', 'b']), { kind: 'all', covered: 2, total: 2 });
	assert.deepEqual(probesState(true, bank, ['a', 'b', 'c']), { kind: 'some', covered: 2, total: 3 });
	// only the units being shared count
	assert.deepEqual(probesState(true, bank, ['c']), { kind: 'none', covered: 0, total: 1 });
	assert.deepEqual(probesState(true, { unitIds: [], writing: false }, ['a']), { kind: 'none', covered: 0, total: 1 });
	// writing wins over what is there so far; unknown (still loading) reads as off
	assert.deepEqual(probesState(true, { unitIds: ['a'], writing: true }, ['a', 'b']), { kind: 'writing', covered: 1, total: 2 });
	assert.deepEqual(probesState(true, null, ['a']), { kind: 'off' });
	assert.deepEqual(probesState(true, bank, []), { kind: 'off' });
});
