// node --test: the composer's full-screen listening view, from the tap to the words in the box (listen.ts)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filled, listen, voiceLevel, type Ear } from './listen.ts';

const quiet: Ear = { listening: false, preparing: false, status: null, arriving: '' };
const hearing: Ear = { ...quiet, listening: true, arriving: 'the chain' };

test('the mic opens it listening; Done while words are still coming waits for them', () => {
	assert.equal(listen('idle', 'open', quiet), 'listening');
	assert.equal(listen('listening', 'done', hearing), 'transcribing');
	assert.equal(listen('listening', 'done', { ...quiet, status: 'Writing down the last words…' }), 'transcribing');
	assert.equal(listen('listening', 'done', { ...quiet, preparing: true }), 'transcribing');
});

test('Done with nothing left to hear fills at once; transcribing fills once the ear settles', () => {
	assert.equal(listen('listening', 'done', quiet), 'filled');
	assert.equal(listen('transcribing', 'settled', { ...quiet, arriving: 'rule' }), 'transcribing');
	assert.equal(listen('transcribing', 'settled', quiet), 'filled');
});

test('Cancel or Esc discards, while listening or while the last words are written down', () => {
	assert.equal(listen('listening', 'cancel', hearing), 'cancelled');
	assert.equal(listen('transcribing', 'cancel', hearing), 'cancelled');
});

test('events that do not apply leave the phase as it is', () => {
	assert.equal(listen('idle', 'done', quiet), 'idle');
	assert.equal(listen('idle', 'settled', quiet), 'idle');
	assert.equal(listen('listening', 'settled', quiet), 'listening');
	assert.equal(listen('filled', 'cancel', quiet), 'filled');
	assert.equal(listen('cancelled', 'done', quiet), 'cancelled');
	assert.equal(listen('listening', 'open', quiet), 'listening');
});

test('filled: what was in the box, then what was heard, one space apart; nothing heard keeps the box', () => {
	assert.equal(filled('Explain ', ['the chain rule.', 'Quickly.'], ''), 'Explain the chain rule. Quickly.');
	assert.equal(filled('', ['The chain rule.'], 'quickly'), 'The chain rule. quickly');
	assert.equal(filled('Draft', [], ''), 'Draft');
	assert.equal(filled('', [], '  '), '');
});

test('the voice level: the mic’s loudness when CRAM hears, else whether words arrive; 0 to 1', () => {
	assert.equal(voiceLevel({ local: true, loudness: 0, arriving: '' }), 0);
	assert.equal(voiceLevel({ local: true, loudness: 1, arriving: '' }), 1);
	assert.ok(voiceLevel({ local: true, loudness: 0.05, arriving: '' }) > 0.3);
	assert.ok(voiceLevel({ local: false, loudness: 0, arriving: 'words' }) > voiceLevel({ local: false, loudness: 0, arriving: '' }));
});
