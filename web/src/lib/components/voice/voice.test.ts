// node --test: the textbook voice on the Sources page and in Settings (voice.ts): which sources can lend their voice,
// and what the Voice chip on a source's row does in each state of the course's card.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { CourseVoice, Source } from '../../api/bindings.ts';
import { canSave, chipAction, isBook, noVoice } from './voice.ts';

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

test('only a PDF on this computer can lend its voice', () => {
	assert.ok(isBook(source({})));
	assert.ok(isBook(source({ name: 'BOOK.PDF', path: '/x/BOOK.PDF' })));
	assert.ok(!isBook(source({ name: 'key.jpeg', path: '/x/key.jpeg' })));
	assert.ok(!isBook(source({ kind: 'link', name: 'notes.pdf', path: 'https://example.com/notes.pdf' })), 'a link is read on the web');
	assert.ok(!isBook(source({ path: '' })), 'shared without the file');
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
