// node --test: the textbook voice on the Sources page and in Settings (voice.ts): where Voice is offered, and what the
// Voice chip on a source's row does in each state of the course's card.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { CourseVoice, Source } from '../../api/bindings.ts';
import { canSave, chipAction, noVoice, offersVoice } from './voice.ts';

const source = (over: Partial<Source>): Source => ({
	id: 's1',
	courseId: 'c1',
	name: 'Stewart.pdf',
	kind: 'textbook',
	path: '/data/courses/c1/sources/Stewart.pdf',
	bytes: 1,
	addedAt: 0,
	...over
});

const voice = (over: Partial<CourseVoice>): CourseVoice => ({
	...noVoice('c1'),
	sourceId: 's1',
	sourceName: 'Stewart.pdf',
	status: 'ready',
	card: 'Symbols:\n- f′(x)',
	...over
});

test('Voice is offered on the books the server names, and always on the voice’s own book', () => {
	const book = source({});
	const handout = source({ id: 's9', name: 'kang final.pdf', kind: 'pastExam' });
	assert.ok(!offersVoice(undefined, book), 'nothing before the card loads');
	assert.ok(offersVoice({ ...noVoice('c1'), books: ['s1'] }, book));
	assert.ok(!offersVoice({ ...noVoice('c1'), books: ['s1'] }, handout));
	// a voice book that stopped qualifying (its kind changed) still shows its state, so it can be turned off
	assert.ok(offersVoice(voice({ books: [] }), book));
	assert.ok(!offersVoice(voice({ books: [] }), handout));
});

test('the chip turns Voice on, swaps books after asking, or turns it off', () => {
	const book = source({});
	const other = source({ id: 's2', name: 'Thomas.pdf' });
	assert.equal(chipAction(undefined, book), 'start', 'before the card loads');
	assert.equal(chipAction(noVoice('c1'), book), 'start');
	for (const status of ['ready', 'writing', 'failed'] as const) {
		assert.equal(chipAction(voice({ status }), book), 'off', status);
	}
	assert.equal(chipAction(voice({}), other), 'replace');
	assert.equal(chipAction(voice({ status: 'failed' }), other), 'replace');
	assert.equal(chipAction(voice({ status: 'writing' }), other), 'wait', 'one writer at a time');
});

test('an edit saves only when it changes the card and leaves something', () => {
	const v = voice({});
	assert.ok(!canSave(v, v.card));
	assert.ok(!canSave(v, `  ${v.card}\n`), 'whitespace is no change');
	assert.ok(!canSave(v, '   '));
	assert.ok(canSave(v, `${v.card}\n- dy/dx`));
	assert.ok(!canSave(voice({ status: 'writing' }), 'new'), 'not while it is being rewritten');
});
