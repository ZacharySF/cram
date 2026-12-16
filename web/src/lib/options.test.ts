// node --test: a course's study options (options.ts) decide which places and offers it shows
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { places, quizKinds, studies } from './options.ts';
import { primable } from './priming.ts';

const course = (flashcards: boolean, pretest: boolean, quick = false) => ({ quick, settings: { flashcards, pretest } });
const NAV = [{ href: '' }, { href: '/tutor' }, { href: '/cram' }, { href: '/review' }, { href: '/quizzes' }, { href: '/progress' }, { href: '/settings' }];

test('with flashcards off the card places go, and come back when they are on', () => {
	assert.deepEqual(places(NAV, course(true, true)), NAV);
	assert.deepEqual(
		places(NAV, course(false, true)).map((n) => n.href),
		['', '/tutor', '/quizzes', '/progress', '/settings']
	);
});

test('with the pretest off nothing offers Find what you know, a pretest or a placement', () => {
	assert.equal(primable(course(true, true)), true);
	assert.equal(primable(course(true, false)), false);
	assert.equal(primable(course(true, true, true)), false, 'a quick cram never offers it either way');
	const all = ['checkpoint', 'practice', 'pretest', 'placement', 'mock'] as const;
	assert.deepEqual(quizKinds(all, course(true, true)), all);
	assert.deepEqual(quizKinds(all, course(true, false)), ['checkpoint', 'practice', 'mock']);
});

test('a course saved before the options existed studies with both on', () => {
	assert.deepEqual(studies({ settings: {} }), { flashcards: true, pretest: true });
	assert.deepEqual(studies(course(false, false)), { flashcards: false, pretest: false });
});
