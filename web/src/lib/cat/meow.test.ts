// node --test: the Cat tutor's meows (meow.ts): syllables, their pace and pitch
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pitch, syllables, timeline } from './meow.ts';

test('each word becomes its syllables, at most four', () => {
	const s = syllables('Hello there, cat. Antidisestablishmentarianism!');
	assert.deepEqual(
		s.map((x) => x.text),
		['he', 'llo', 'the', 're', 'cat', 'a', 'nti', 'di', 'sestablishmentarianism']
	);
	assert.deepEqual(
		s.map((x) => x.word),
		[0, 0, 1, 1, 2, 3, 3, 3, 3]
	);
	assert.deepEqual(
		s.filter((x) => x.first).map((x) => x.text),
		['he', 'the', 'cat', 'a']
	);
	// a word without vowels is one syllable; numbers a syllable per digit; symbols nothing
	assert.deepEqual(
		syllables('hmm 42 — ok').map((x) => x.text),
		['hmm', '4', '2', 'ok']
	);
});

test('commas and stops rest; questions rise at the end', () => {
	const s = syllables('So, is it x squared? Yes.');
	const rests = s.filter((x) => x.rest > 0).map((x) => [x.text, x.rest > 0.2 ? 'stop' : 'comma']);
	assert.deepEqual(rests, [
		['so', 'comma'],
		['red', 'stop'],
		['yes', 'stop']
	]);
	assert.deepEqual(
		s.filter((x) => x.rise).map((x) => x.text),
		['squa', 'red']
	);
	const flat = { ...s[s.length - 2], rise: false };
	assert.ok(pitch(s[s.length - 2]) > pitch(flat) * 1.2, 'a rising syllable is pitched up');
});

test('about fourteen syllables a second, longer with rests', () => {
	const s = syllables('the cat is on the mat and the bat is in the hat with a rat');
	const { at, end } = timeline(s);
	assert.equal(at.length, s.length);
	const rate = s.length / end;
	assert.ok(rate >= 12 && rate <= 16, `${rate.toFixed(1)} syllables/s`);
	assert.ok(at.every((t, i) => i === 0 || t > at[i - 1]), 'in order');
	const rested = timeline(syllables('the cat, is on. the mat'));
	const plain = timeline(syllables('the cat is on the mat'));
	assert.ok(rested.end > plain.end + 0.35);
});

test('the same word sounds the same; pitches stay in a soft range', () => {
	const a = syllables('meow meow purr');
	assert.equal(pitch(a[0]), pitch(a[1]));
	assert.notEqual(pitch(a[0]), pitch(a[2]));
	for (const s of syllables('the quick brown fox jumps over 1234567890 lazy dogs? yes!')) {
		const f = pitch(s);
		assert.ok(f > 350 && f < 950, `${s.text}: ${f.toFixed(0)} Hz`);
	}
});

test('math tokens without a vowel (4x, f2, 2h) still have a pitch', () => {
	for (const s of syllables('if the tangent at x equals 2 is y equals 4x minus 5, then f2 and 2h')) {
		const f = pitch(s);
		assert.ok(Number.isFinite(f) && f > 350 && f < 950, `${s.text}: ${f}`);
	}
});
