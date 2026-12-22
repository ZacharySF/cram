// node --test: a course's settings sections (sections.ts): which one a link opens, and where unsaved edits are
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SECTIONS, changedSections, sectionFromHash, sectionHref, type SectionId } from './sections.ts';

test('a link’s hash opens its section; no hash or an unknown one opens the first', () => {
	for (const s of SECTIONS) assert.equal(sectionFromHash(`#${s.id}`), s.id);
	assert.equal(sectionFromHash(''), SECTIONS[0].id);
	assert.equal(sectionFromHash('#'), SECTIONS[0].id);
	assert.equal(sectionFromHash('#nope'), SECTIONS[0].id);
	assert.equal(sectionFromHash('#Sharing'), 'sharing', 'case does not matter');
	assert.equal(sectionFromHash('sharing'), 'sharing', 'with or without the #');
});

test('the account lives on the profile page only, so an old link to it here opens the first section', () => {
	assert.equal(sectionFromHash('#account'), SECTIONS[0].id);
});

test('a section’s link round-trips through its hash', () => {
	for (const s of SECTIONS) assert.equal(sectionFromHash(new URL(sectionHref(s.id), 'http://x/c/1/settings').hash), s.id);
});

test('every section is listed once, and the ones Save covers are known', () => {
	const ids = SECTIONS.map((s) => s.id);
	assert.equal(new Set(ids).size, ids.length);
	for (const id of ['general', 'exam', 'study', 'sharing', 'delete'] as SectionId[]) assert.ok(ids.includes(id), id);
	assert.ok(SECTIONS.some((s) => s.save) && SECTIONS.some((s) => !s.save));
});

test('the course’s look and this device’s settings are one section, Appearance, with the first few', () => {
	const ids: string[] = SECTIONS.map((s) => s.id);
	assert.equal(SECTIONS.find((s) => s.id === 'appearance')?.name, 'Appearance');
	for (const old of ['look', 'device']) assert.ok(!ids.includes(old), `no ${old} section of its own`);
	assert.ok(ids.indexOf('appearance') < SECTIONS.findIndex((s) => 'more' in s), 'above More');
});

test('an edit marks only the section it was made in, so a hidden section’s edit still shows and saves', () => {
	const saved = { general: { title: 'MATH 151' }, exam: { day: '2026-12-11' }, memory: { r: 0.9 } };
	assert.deepEqual(changedSections(saved, structuredClone(saved)), []);
	assert.deepEqual(changedSections(saved, { ...saved, exam: { day: '2026-12-12' } }), ['exam']);
	assert.deepEqual(changedSections(saved, { ...saved, general: { title: 'MATH 152' }, memory: { r: 0.85 } }), ['general', 'memory']);
});
