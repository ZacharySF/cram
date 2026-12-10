// node --test: dropped or pasted text as links or as notes (pasted.ts)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { linksIn, pastedName } from './pasted.ts';

test('a dropped list of addresses is links, comments skipped', () => {
	assert.deepEqual(linksIn('https://a.org/x\n# from the tab\n  example.com/page  \n'), ['https://a.org/x', 'example.com/page']);
	assert.deepEqual(linksIn('localhost:3000'), ['localhost:3000']);
});

test('prose is notes, not a row of broken links', () => {
	assert.equal(linksIn('The first law: energy is conserved.\nQ = ΔU + W'), null);
	assert.equal(linksIn('https://a.org see this page'), null);
	assert.equal(linksIn('  \n# only a comment\n'), null);
});

test('pasted notes are numbered beside the ones already added', () => {
	assert.equal(pastedName([]), 'Pasted notes.md');
	assert.equal(pastedName(['slides.pdf', 'Pasted notes.md']), 'Pasted notes 2.md');
	assert.equal(pastedName(['Pasted notes.md', 'Pasted notes 2.md']), 'Pasted notes 3.md');
});
