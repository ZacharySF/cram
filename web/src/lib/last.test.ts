// node --test: what Continue may take the learner back to (last.ts): only the kinds of last thing CRAM still has
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { valid } from './last.ts';

test('a saved last thing reads back when it is one Continue can still open', () => {
	assert.ok(valid({ kind: 'chat', chatId: 'c1', at: 1 }));
	assert.ok(valid({ kind: 'quiz', quizId: 'q1', at: 1 }));
	assert.ok(valid({ kind: 'prime', at: 1 }));
	assert.ok(valid({ kind: 'review', query: '?units=u1', left: 3, at: 1 }));
	assert.ok(valid({ kind: 'review', query: '', left: null, at: 1 }));
});

test('a cram session saved before Cram was removed, or anything broken, is no last thing', () => {
	assert.equal(valid({ kind: 'cram', at: 1 }), false);
	assert.equal(valid({ kind: 'chat', at: 1 }), false);
	assert.equal(valid({ kind: 'quiz', quizId: 'q1' }), false);
	assert.equal(valid(null), false);
	assert.equal(valid('chat'), false);
});
