// node --test: which card in a chat waits pinned above the box (pin.ts)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pinnedCard } from './pin.ts';

const say = (id: string) => ({ id, widget: null });
const ask = (id: string, answered = false) => ({ id, widget: { reply: answered ? { answer: 'x' } : null } });
const teach = (id: string, answered = false) => ({ id, widget: null, lesson: { response: answered ? { choice: 'gotIt' } : null } });

test('the newest open question is pinned, even with words after it', () => {
	assert.equal(pinnedCard([say('1'), ask('2')], false), '2');
	assert.equal(pinnedCard([ask('1'), say('2')], false), '1');
	assert.equal(pinnedCard([ask('1'), say('2')], true), '1');
});

test('an open lesson step is pinned while the tutor waits for a choice, not while it works', () => {
	assert.equal(pinnedCard([say('1'), teach('2')], false), '2');
	assert.equal(pinnedCard([say('1'), teach('2')], true), null);
});

test('nothing is pinned once every card is answered, or with no cards', () => {
	assert.equal(pinnedCard([ask('1', true), teach('2', true), say('3')], false), null);
	assert.equal(pinnedCard([say('1'), say('2')], false), null);
	assert.equal(pinnedCard([], false), null);
});

test('a newer card supersedes an older open one', () => {
	assert.equal(pinnedCard([ask('1'), ask('2')], false), '2');
	assert.equal(pinnedCard([ask('1'), ask('2', true)], false), null);
	assert.equal(pinnedCard([teach('1'), ask('2')], false), '2');
	assert.equal(pinnedCard([teach('1'), ask('2', true)], false), null);
	assert.equal(pinnedCard([ask('1', true), teach('2')], false), '2');
});

test('a lesson step after a question still open is not pinned: the tutor waits on the question', () => {
	assert.equal(pinnedCard([ask('1'), teach('2')], false), null);
});
