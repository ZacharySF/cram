import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STRICT, shortName, strictLevel, lastQuestion } from './mode.ts';

test('strictLevel buckets a push value into Gentle, Firm or Strict', () => {
	assert.equal(strictLevel(0).label, 'Gentle');
	assert.equal(strictLevel(39).label, 'Gentle');
	assert.equal(strictLevel(40).label, 'Firm');
	assert.equal(strictLevel(69).label, 'Firm');
	assert.equal(strictLevel(70).label, 'Strict');
	assert.equal(strictLevel(100).label, 'Strict');
});

test('each strictness level maps back to itself', () => {
	for (const s of STRICT) assert.equal(strictLevel(s.value).label, s.label);
});

test('shortName drops a leading "The"', () => {
	assert.equal(shortName('The Sparring Partner'), 'Sparring Partner');
	assert.equal(shortName('Sprinter'), 'Sprinter');
});

test('lastQuestion finds the latest tutor message only when it asks and nothing follows', () => {
	const m = (id: string, author: string, text: string) => ({ id, author, text });
	assert.equal(lastQuestion([m('1', 'agent', 'What is $f$?')]), '1');
	assert.equal(lastQuestion([m('1', 'agent', 'What is $f$?'), m('2', 'learner', 'x')]), null);
	assert.equal(lastQuestion([m('1', 'agent', 'Here it is.')]), null);
	assert.equal(lastQuestion([m('1', 'agent', 'Which one?\n\n'), m('2', 'system', '')]), '1');
	assert.equal(lastQuestion([]), null);
});
