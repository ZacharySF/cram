import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lastQuestion } from './question.ts';

test('lastQuestion finds the latest tutor message only when it asks and nothing follows', () => {
	const m = (id: string, author: string, text: string) => ({ id, author, text });
	assert.equal(lastQuestion([m('1', 'agent', 'What is $f$?')]), '1');
	assert.equal(lastQuestion([m('1', 'agent', 'What is $f$?'), m('2', 'learner', 'x')]), null);
	assert.equal(lastQuestion([m('1', 'agent', 'Here it is.')]), null);
	assert.equal(lastQuestion([m('1', 'agent', 'Which one?\n\n'), m('2', 'system', '')]), '1');
	assert.equal(lastQuestion([]), null);
});
