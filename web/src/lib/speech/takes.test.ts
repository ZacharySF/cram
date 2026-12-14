// node --test: how recorded speech is cut into takes and sent for transcribing (takes.ts)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_TAKE_MS, cutNow, fetchingWords, level, recorderType, sendNow, sentence } from './takes.ts';

test('a take is cut at a pause once there is enough of it, or when it runs long', () => {
	// talking: not yet
	assert.equal(cutNow({ ms: 6000, quietMs: 100, voiced: true }), false);
	// a pause after a few seconds of speech
	assert.equal(cutNow({ ms: 6000, quietMs: 800, voiced: true }), true);
	// a pause too early keeps going (a breath between words)
	assert.equal(cutNow({ ms: 2000, quietMs: 900, voiced: true }), false);
	// a long run without a pause is cut anyway
	assert.equal(cutNow({ ms: MAX_TAKE_MS, quietMs: 0, voiced: true }), true);
	// silence alone is let go after a while, so it isn't sent
	assert.equal(cutNow({ ms: 9000, quietMs: 9000, voiced: false }), true);
	assert.equal(cutNow({ ms: 3000, quietMs: 3000, voiced: false }), false);
});

test('the words so far are sent every few seconds while someone talks, one request at a time', () => {
	assert.equal(sendNow({ sinceSentMs: 3100, busy: false, voiced: true, fresh: true }), true);
	assert.equal(sendNow({ sinceSentMs: 1000, busy: false, voiced: true, fresh: true }), false);
	assert.equal(sendNow({ sinceSentMs: 5000, busy: true, voiced: true, fresh: true }), false);
	assert.equal(sendNow({ sinceSentMs: 5000, busy: false, voiced: false, fresh: true }), false);
	// nothing new recorded since the last send
	assert.equal(sendNow({ sinceSentMs: 5000, busy: false, voiced: true, fresh: false }), false);
});

test('finished speech reads as a sentence', () => {
	assert.equal(sentence('  my class is math 251 '), 'My class is math 251.');
	assert.equal(sentence('Is it Friday?'), 'Is it Friday?');
	assert.equal(sentence('   '), '');
});

test('loudness is the RMS of the samples around the 128 midpoint, 0 to 1', () => {
	assert.equal(level(new Uint8Array([128, 128, 128, 128])), 0);
	const loud = level(new Uint8Array([0, 255, 0, 255]));
	assert.ok(loud > 0.95 && loud <= 1, String(loud));
	const soft = level(new Uint8Array([120, 136, 120, 136]));
	assert.ok(soft > 0.03 && soft < 0.1, String(soft));
});

test('the recorder picks the first format the browser can make', () => {
	assert.equal(recorderType((t) => t === 'audio/ogg;codecs=opus' || t === 'audio/mp4'), 'audio/ogg;codecs=opus');
	assert.equal(recorderType((t) => t === 'audio/mp4'), 'audio/mp4');
	assert.equal(recorderType(() => false), '');
});

test('the model download reads as a share of its size', () => {
	assert.equal(fetchingWords(0, 0), 'Getting the speech model (once)…');
	assert.equal(fetchingWords(50_000_000, 148_000_000), 'Getting the speech model (once): 34% of 148 MB');
});
