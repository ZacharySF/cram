// node --test: how you learn, the pure parts (learning.ts): the rules list and its limit, the strictness steps, the
// style a chat teaches in, the deck's index and the folded summary
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { LearningCatalog, LearningProfile } from './api/bindings.ts';
import { addRule, chatStyle, deckMove, editRule, removeRule, strictLevel, STRICT, summary, toggle } from './learning.ts';

const LIMITS = { max: 8, chars: 120 };

test('a rule is added trimmed, a blank one is not, and never past the limit', () => {
	const r = addRule([], '  Use C++17  ', LIMITS);
	assert.deepEqual(r, { ok: true, rules: ['Use C++17'] });
	assert.equal(addRule(['a'], '   ', LIMITS).ok, false);
	const eight = Array.from({ length: 8 }, (_, i) => `rule ${i}`);
	const ninth = addRule(eight, 'one more', LIMITS);
	assert.equal(ninth.ok, false);
	assert.equal(addRule([], 'x'.repeat(121), LIMITS).ok, false);
	assert.equal(addRule([], 'x'.repeat(120), LIMITS).ok, true);
});

test('editing a rule keeps its place; editing it blank removes it', () => {
	const rules = ['a', 'b', 'c'];
	assert.deepEqual(editRule(rules, 1, ' B ', LIMITS), { ok: true, rules: ['a', 'B', 'c'] });
	assert.deepEqual(editRule(rules, 1, '  ', LIMITS), { ok: true, rules: ['a', 'c'] });
	assert.equal(editRule(rules, 1, 'x'.repeat(121), LIMITS).ok, false);
	assert.deepEqual(removeRule(rules, 0), ['b', 'c']);
	assert.deepEqual(rules, ['a', 'b', 'c'], 'never in place');
});

test('toggle adds what is missing and takes away what is there', () => {
	assert.deepEqual(toggle(['calm'], 'focus'), ['calm', 'focus']);
	assert.deepEqual(toggle(['calm', 'focus'], 'calm'), ['focus']);
});

test('strictLevel buckets 0–100 into Gentle, Firm or Strict, and each step maps back to itself', () => {
	assert.equal(strictLevel(39).label, 'Gentle');
	assert.equal(strictLevel(40).label, 'Firm');
	assert.equal(strictLevel(69).label, 'Firm');
	assert.equal(strictLevel(70).label, 'Strict');
	for (const s of STRICT) assert.equal(strictLevel(s.value).label, s.label);
});

const CATALOG = {
	recipes: [
		{ id: 'deep', name: 'Deep notes', tag: '', steps: [], note: '', tweaks: { notes: true, cards: false, chat: true }, style: 'teach' },
		{ id: 'socratic', name: 'Socratic sparring', tag: '', steps: [], note: '', tweaks: { notes: false, cards: true, chat: true }, style: 'socratic' }
	],
	styles: [],
	comfort: [
		{ id: 'biggerText', name: 'Bigger text', does: '' },
		{ id: 'calm', name: 'Calm mode', does: '' }
	],
	maxRules: 8,
	maxRuleChars: 120
} as unknown as LearningCatalog;

const profile = (p: Partial<LearningProfile>): LearningProfile => ({
	recipe: 'socratic',
	tweaks: { notes: false, cards: true, chat: true },
	rules: [],
	comfort: [],
	devilsAdvocate: true,
	habits: [],
	strictness: 55,
	kept: [],
	updatedAt: 0,
	...p
});

test('a chat teaches in its own style, else its recipe’s', () => {
	assert.equal(chatStyle(null, profile({}), CATALOG), 'socratic');
	assert.equal(chatStyle('drill', profile({}), CATALOG), 'drill');
	assert.equal(chatStyle(null, null, CATALOG), 'teach', 'no recipe yet: teach');
});

test('the folded summary names the recipe, counts the rules and lists comfort', () => {
	assert.equal(summary(profile({ recipe: 'deep', rules: ['a', 'b'], comfort: ['biggerText', 'calm'] }), CATALOG), 'Deep notes · 2 rules · Bigger text, Calm mode');
	assert.equal(summary(profile({ rules: ['a'] }), CATALOG), 'Socratic sparring · 1 rule');
	assert.equal(summary(null, CATALOG), 'No recipe yet');
});

test('the deck moves one card at a time and stops at both ends', () => {
	assert.equal(deckMove(0, -1, 8), 0);
	assert.equal(deckMove(0, 1, 8), 1);
	assert.equal(deckMove(7, 1, 8), 7);
	assert.equal(deckMove(3, 3, 8), 6);
});
