// node --test: the exam roadmap (roadmap.ts): a stop per unit in course order, a checkpoint after each chapter, states
// from readiness bands, you on the current unit, rows snaking
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roadmap, rows } from './roadmap.ts';

const units = [
	{ id: 'a', title: 'Limits', module: 'Ch 1' },
	{ id: 'b', title: 'Continuity', module: 'Ch 1' },
	{ id: 'c', title: 'Derivatives', module: 'Ch 2' },
	{ id: 'd', title: 'Chain rule', module: 'Ch 2' }
];
const bands = new Map([
	['a', 'strong'],
	['b', 'strong'],
	['c', 'shaky'],
	['d', 'notStarted']
] as const);

test('units in course order with a checkpoint closing each chapter', () => {
	const r = roadmap(units, bands, 'd');
	assert.deepEqual(
		r.stops.map((s) => (s.kind === 'unit' ? s.unitId : `P:${s.chapter}`)),
		['a', 'b', 'P:Ch 1', 'c', 'd', 'P:Ch 2']
	);
	const p = r.stops[2];
	assert.equal(p.kind === 'checkpoint' && p.unitIds.join(), 'a,b');
});

test('states follow the bands; a checkpoint is strong only when all its units are', () => {
	const r = roadmap(units, bands, 'd');
	assert.deepEqual(r.stops.map((s) => s.state), ['strong', 'strong', 'strong', 'shaky', 'notStarted', 'shaky']);
	const none = roadmap(units, new Map(), null);
	assert.ok(none.stops.every((s) => s.state === 'notStarted'));
});

test('you is the current unit, else the first one not strong', () => {
	assert.equal(roadmap(units, bands, 'd').you, 4);
	assert.equal(roadmap(units, bands, null).you, 3);
	assert.equal(roadmap(units, bands, 'gone').you, 3);
	const allStrong = new Map(units.map((u) => [u.id, 'strong' as const]));
	assert.equal(roadmap(units, allStrong, null).you, -1);
});

test('units without readiness are left off; a chapter with none gets no checkpoint', () => {
	const r = roadmap(units, bands, null, new Set(['a', 'b']));
	assert.deepEqual(r.stops.map((s) => s.kind), ['unit', 'unit', 'checkpoint']);
});

test('rows snake left to right then right to left', () => {
	assert.deepEqual(rows(5, 2), [
		{ row: 0, col: 0 },
		{ row: 0, col: 1 },
		{ row: 1, col: 1 },
		{ row: 1, col: 0 },
		{ row: 2, col: 0 }
	]);
});

test('a checkpoint is named for its chapter without the textbook sections', () => {
	const sectioned = units.map((u) => ({ ...u, module: `${u.module} (§2.7-3.6)` }));
	const cps = roadmap(sectioned, bands, 'a').stops.filter((s) => s.kind === 'checkpoint');
	assert.deepEqual(
		cps.map((s) => s.title),
		['Checkpoint: Ch 1', 'Checkpoint: Ch 2']
	);
});

test('a stretch of road is solid only when the stop it leaves is started', () => {
	assert.deepEqual(roadmap(units, bands, 'd').solid, [true, true, true, true, false]);
	assert.deepEqual(roadmap(units, new Map(), 'd').solid, [false, false, false, false, false]);
});
