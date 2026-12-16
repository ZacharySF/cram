// node --test: which chats dock to which unit's card, and which belong to the course (chats.ts)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dockChats } from './chats.ts';
import type { Chat } from '../../api/bindings.ts';

const chat = (id: string, unitIds: string[], createdAt: number, parentId: string | null = null, updatedAt = createdAt) =>
	({ id, unitIds, parentId, createdAt, updatedAt }) as Chat;

test('a chat docks to its first unit on the map; one with none belongs to the course', () => {
	const d = dockChats([chat('t', ['gone', 'b'], 1), chat('build', [], 2), chat('guide', ['gone'], 3)], new Set(['a', 'b']));
	assert.deepEqual(
		[...d.byUnit].map(([k, v]) => [k, v.map((c) => c.id)]),
		[['b', ['t']]]
	);
	assert.deepEqual(
		d.course.map((c) => c.id),
		['guide', 'build']
	);
});

test('a branch with no unit of its own docks with the chat it came from, however deep', () => {
	const d = dockChats([chat('root', ['a'], 1), chat('kid', [], 2, 'root'), chat('grandkid', [], 3, 'kid'), chat('course', [], 4), chat('side', [], 5, 'course')], new Set(['a']));
	assert.deepEqual(
		d.byUnit.get('a')?.map((c) => c.id).sort(),
		['grandkid', 'kid', 'root']
	);
	assert.deepEqual(
		d.course.map((c) => c.id),
		['side', 'course']
	);
});

test('a branch about another unit docks there, not with its parent', () => {
	const d = dockChats([chat('root', ['a'], 1), chat('kid', ['b'], 2, 'root')], new Set(['a', 'b']));
	assert.deepEqual(d.byUnit.get('b')?.map((c) => c.id), ['kid']);
});

test('every chat is placed exactly once, newest activity first, even with a broken parent chain', () => {
	const chats = [chat('x', [], 1, 'y'), chat('y', [], 2, 'x'), chat('a1', ['a'], 3, null, 10), chat('a2', ['a'], 4, null, 20), chat('orphan', [], 5, 'missing')];
	const d = dockChats(chats, new Set(['a']));
	const placed = [...[...d.byUnit.values()].flat(), ...d.course].map((c) => c.id).sort();
	assert.deepEqual(placed, chats.map((c) => c.id).sort());
	assert.deepEqual(d.byUnit.get('a')?.map((c) => c.id), ['a2', 'a1']);
});
