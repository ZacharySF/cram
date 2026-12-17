// node --test: Short bursts (bursts.ts): a session cut into 10-minute pieces with the same work, and the pacer that
// says when a break is due
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BURST_MIN, Pacer, pieceAt, slice, type Sliceable } from './bursts.ts';

const MIN = 60_000;
const b = (kind: Sliceable['kind'], minutes: number, status: Sliceable['status'] = 'pending'): Sliceable => ({ kind, minutes, status });

test('a session is cut into pieces of at most 10 minutes, the same work in the same order', () => {
	const blocks = [b('learn', 25), b('review', 10), b('learn', 20), b('recap', 5)];
	const pieces = slice(blocks);
	assert.ok(pieces.every((p) => p.minutes <= BURST_MIN && p.minutes > 0));
	assert.equal(
		pieces.reduce((m, p) => m + p.minutes, 0),
		60,
		'nothing added, nothing dropped'
	);
	const order = pieces.flatMap((p) => p.parts.map((x) => x.block));
	assert.deepEqual(order, [...order].sort((x, y) => x - y), 'blocks keep their order');
	assert.deepEqual(
		pieces.map((p) => p.parts),
		[
			[{ block: 0, minutes: 10 }],
			[{ block: 0, minutes: 10 }],
			[
				{ block: 0, minutes: 5 },
				{ block: 1, minutes: 5 }
			],
			[
				{ block: 1, minutes: 5 },
				{ block: 2, minutes: 5 }
			],
			[{ block: 2, minutes: 10 }],
			[
				{ block: 2, minutes: 5 },
				{ block: 3, minutes: 5 }
			]
		]
	);
});

test('a planned break ends a piece and is no piece of its own; skipped blocks take no time', () => {
	const pieces = slice([b('learn', 6), b('break', 5), b('learn', 6), b('review', 10, 'skipped'), b('recap', 3)]);
	assert.deepEqual(
		pieces.map((p) => p.parts.map((x) => [x.block, x.minutes])),
		[[[0, 6]], [[2, 6], [4, 3]]]
	);
});

test('the piece the session is in, from the planned minutes done, and how far into it', () => {
	const pieces = slice([b('learn', 25), b('break', 5), b('review', 8)]);
	assert.deepEqual(pieceAt(pieces, 0), { index: 0, into: 0, minutes: 10 });
	assert.deepEqual(pieceAt(pieces, 7), { index: 0, into: 7, minutes: 10 });
	assert.deepEqual(pieceAt(pieces, 10), { index: 1, into: 0, minutes: 10 });
	assert.deepEqual(pieceAt(pieces, 24), { index: 2, into: 4, minutes: 5 });
	assert.deepEqual(pieceAt(pieces, 25), { index: 3, into: 0, minutes: 8 });
	assert.deepEqual(pieceAt(pieces, 99), { index: 3, into: 8, minutes: 8 }, 'past the plan: the last piece, full');
	assert.equal(pieceAt([], 3), null);
});

test('an empty session has no pieces', () => {
	assert.deepEqual(slice([]), []);
	assert.deepEqual(slice([b('break', 5)]), []);
});

test('the pacer counts study time only, once however many screens study at once', () => {
	const p = new Pacer();
	p.studying(true, 0);
	p.studying(true, 2 * MIN);
	p.studying(false, 5 * MIN);
	assert.equal(p.worked(6 * MIN), 6 * MIN, 'one screen left still studies');
	p.studying(false, 6 * MIN);
	assert.equal(p.worked(30 * MIN), 6 * MIN, 'nothing studying: the clock stands');
	assert.equal(p.due(30 * MIN), false);
	p.studying(true, 30 * MIN);
	assert.equal(p.due(33 * MIN), false);
	assert.equal(p.due(34 * MIN), true, 'ten minutes of study in all');
});

test('a break starts a fresh piece, and its own time is never study', () => {
	const p = new Pacer();
	p.studying(true, 0);
	p.rest(10 * MIN);
	assert.equal(p.resting(), true);
	assert.equal(p.breakLeft(11 * MIN), MIN, 'a 2-minute break');
	assert.equal(p.worked(11 * MIN), 0);
	p.resume(12 * MIN);
	assert.equal(p.resting(), false);
	assert.equal(p.worked(15 * MIN), 3 * MIN, 'still studying after it: the screen never closed');
	assert.equal(p.due(22 * MIN), true);
});

test('the pacer survives a reload from what it saved', () => {
	const p = new Pacer();
	p.studying(true, 0);
	const saved = p.save(4 * MIN);
	const q = Pacer.load(saved);
	assert.equal(q.worked(9 * MIN), 4 * MIN, 'a reload is not study until a screen studies again');
	q.studying(true, 9 * MIN);
	assert.equal(q.due(15 * MIN), true);
});
