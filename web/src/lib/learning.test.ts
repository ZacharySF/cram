// node --test: the learning type's arithmetic (learning.ts): the mix of the nearest two (the server's rule), the
// catalog's groups, and what You lists of the moves learned from tutor sessions
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { DialDef, DialId, DialMove, Dials, LearningCatalog, LearningProfile, LearningTypeDef } from './api/bindings.ts';
import { groupsOf, learned, mixOf, nearest, neutral, pole } from './learning.ts';

const IDS: DialId[] = ['start', 'see', 'hook', 'pace', 'place', 'prove', 'defend', 'review', 'push', 'stuck', 'tone', 'map'];
const dialsOf = (v: number[]): Dials => Object.fromEntries(IDS.map((id, i) => [id, v[i]])) as Dials;
const t = (id: string, v: number[]): LearningTypeDef => ({ id, name: id, motto: '', dials: dialsOf(v), promises: [], lineage: '' });
const TYPES = [
	t('sparring', [90, 35, 30, 35, 85, 85, 90, 70, 90, 90, 85, 80]),
	t('apprentice', [10, 45, 40, 20, 40, 30, 25, 40, 35, 20, 30, 50]),
	t('cartographer', [40, 90, 75, 75, 70, 60, 45, 55, 50, 50, 45, 90]),
	t('tinkerer', [95, 60, 20, 30, 20, 40, 65, 60, 70, 70, 70, 40])
];
const dial = (id: DialId): DialDef => ({ id, name: id, low: { label: `${id} low`, does: 'low' }, high: { label: `${id} high`, does: 'high' }, evidence: '' });
const CATALOG: LearningCatalog = {
	dials: IDS.map(dial),
	groups: [
		{ name: 'How it teaches', dials: IDS.slice(0, 4) },
		{ name: 'How it checks', dials: IDS.slice(4, 8) },
		{ name: 'How it talks', dials: IDS.slice(8) }
	],
	types: TYPES
};

test('the mix is the nearest two, shared by how near each is (the server’s rule)', () => {
	const near = dialsOf([85, 40, 30, 35, 80, 80, 85, 70, 85, 85, 80, 75]);
	assert.equal(nearest(near, TYPES)[0].id, 'sparring');
	const m = mixOf(near, TYPES);
	assert.equal(m[0].typeId, 'sparring');
	assert.equal(m[0].share + m[1].share, 100);
	assert.ok(m[0].share >= 50);
	// sitting exactly on a type: all of it
	assert.deepEqual(mixOf(TYPES[1].dials, TYPES)[0], { typeId: 'apprentice', share: 100 });
});

test('no profile starts every dial of the catalog in the middle', () => {
	const n = neutral(CATALOG);
	assert.deepEqual(Object.keys(n), IDS);
	assert.ok(Object.values(n).every((v) => v === 50));
});

test('the groups carry their dials’ definitions in order', () => {
	const g = groupsOf(CATALOG);
	assert.deepEqual(
		g.map((x) => [x.name, x.dials.length]),
		[
			['How it teaches', 4],
			['How it checks', 4],
			['How it talks', 4]
		]
	);
	assert.deepEqual(g.flatMap((x) => x.dials.map((d) => d.id)), IDS);
	assert.equal(pole(g[0].dials[0], 50).label, 'start high');
	assert.equal(pole(g[0].dials[0], 49).label, 'start low');
});

test('learned lists only what sessions moved, newest first', () => {
	const move = (id: string, source: DialMove['source']): DialMove => ({ id, dial: 'see', from: 50, to: 55, at: 1, why: id, source, chatId: null, undone: false });
	const p = {
		moves: [move('a', 'session'), move('b', 'hand'), move('c', 'session'), move('d', 'preset'), move('e', 'session')]
	} as LearningProfile;
	assert.deepEqual(
		learned(p).map((m) => m.id),
		['e', 'c', 'a']
	);
	assert.deepEqual(
		learned(p, 2).map((m) => m.id),
		['e', 'c']
	);
});
