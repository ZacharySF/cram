// node --test: "Change this card" (cardask.ts): which parts of a rewritten card changed, and how that is said
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cardChanges, changedSay } from './cardask.ts';

const card = { kind: 'basic' as const, front: 'What is `*p`?', back: 'The value at p.', explanation: 'It dereferences.', hint: '' };

test('only the parts whose words changed are marked', () => {
	assert.deepEqual(cardChanges(card, { ...card }), []);
	// spacing and line breaks alone are not a change
	assert.deepEqual(cardChanges(card, { ...card, front: '  What is\n`*p`? ' }), []);
	assert.deepEqual(cardChanges(card, { ...card, back: 'The value at p.\n\n**Worked example.** …', explanation: 'Follows the address.' }), ['back', 'why']);
	assert.deepEqual(cardChanges(card, { ...card, hint: 'Star = go there.' }), ['hint']);
	assert.deepEqual(cardChanges(card, { ...card, kind: 'cloze', front: '`*p` is {{the value at p}}' }), ['kind', 'front']);
});

test('the change is said in words', () => {
	assert.equal(changedSay([]), 'nothing changed');
	assert.equal(changedSay(['back']), 'CRAM changed the back');
	assert.equal(changedSay(['back', 'why']), 'CRAM changed the back and the why');
	assert.equal(changedSay(['kind', 'front', 'hint']), 'CRAM changed the kind, the front and the hint');
});
