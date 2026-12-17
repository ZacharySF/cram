// node --test: which question in a chat waits pinned above the box (pin.ts)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pinnedCard } from './pin.ts';

const say = (id: string) => ({ id, widget: null });
const ask = (id: string, answered = false) => ({ id, widget: { reply: answered ? { answer: 'x' } : null } });
const teach = (id: string, answered = false) => ({ id, widget: null, lesson: { response: answered ? { choice: 'gotIt' } : null } });

test('the newest open question is pinned, even with words after it', () => {
	assert.equal(pinnedCard([say('1'), ask('2')]), '2');
	assert.equal(pinnedCard([ask('1'), say('2')]), '1');
});

test('a lesson step is never pinned, open or not', () => {
	assert.equal(pinnedCard([say('1'), teach('2')]), null);
	assert.equal(pinnedCard([ask('1', true), teach('2')]), null);
});

test('nothing is pinned once every question is answered, or with no cards', () => {
	assert.equal(pinnedCard([ask('1', true), teach('2', true), say('3')]), null);
	assert.equal(pinnedCard([say('1'), say('2')]), null);
	assert.equal(pinnedCard([]), null);
});

test('a newer card supersedes an older open question', () => {
	assert.equal(pinnedCard([ask('1'), ask('2')]), '2');
	assert.equal(pinnedCard([ask('1'), ask('2', true)]), null);
	assert.equal(pinnedCard([ask('1'), teach('2')]), null);
	assert.equal(pinnedCard([teach('1'), ask('2')]), '2');
});
