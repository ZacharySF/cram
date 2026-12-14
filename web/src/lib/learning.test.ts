// node --test: the learning type's arithmetic (learning.ts): mix of the nearest two, dials settling from the lab's
// answers (the server's finish rule), the constellation's ring, and the letter's edits moving the dials
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { DialDef, DialId, Dials, LabPair, LearningCatalog, LearningTypeDef, PairAnswer, Promise as Vow } from './api/bindings.ts';
import { alternatives, dialsFrom, figureBlock, letterDials, mixOf, nearest, pace, pullToward, ring, sentence, steps, weight } from './learning.ts';

const t = (id: string, dials: Dials): LearningTypeDef => ({ id, name: id, motto: '', dials, promises: [], lineage: '' });
const TYPES = [
	t('sparring', { start: 90, see: 35, hook: 30, pace: 35, push: 90, prove: 85 }),
	t('apprentice', { start: 10, see: 45, hook: 40, pace: 20, push: 35, prove: 30 }),
	t('cartographer', { start: 40, see: 90, hook: 75, pace: 75, push: 50, prove: 60 }),
	t('storyteller', { start: 45, see: 40, hook: 95, pace: 60, push: 40, prove: 80 }),
	t('tinkerer', { start: 95, see: 60, hook: 20, pace: 30, push: 70, prove: 40 }),
	t('sprinter', { start: 30, see: 20, hook: 10, pace: 15, push: 75, prove: 10 })
];
const dial = (id: DialId, low: string, high: string): DialDef => ({ id, name: id, low: { label: `${id} low`, does: low }, high: { label: `${id} high`, does: high }, evidence: '' });
const CATALOG: LearningCatalog = {
	dials: [dial('start', 'a worked example first', 'a question first'), dial('push', 'warm, quick wins first', 'strict: no answer until you have tried twice')],
	types: TYPES
};
const answer = (pairId: string, d: DialId, side: PairAnswer['side'], ms = 8000): PairAnswer => ({ pairId, dial: d, side, ms });

test('a quick answer counts up to half again as much', () => {
	assert.equal(weight(1500), 1.5);
	assert.equal(weight(500), 1.5);
	assert.equal(weight(8000), 1);
	assert.equal(weight(20_000), 1);
	assert.equal(weight(0), 1);
	assert.equal(weight(4750), 1.25);
});

test('the dials settle as the server finishes the lab: 50, pulled 45% toward each side, rounded at the end', () => {
	assert.deepEqual(dialsFrom([]), { start: 50, see: 50, hook: 50, pace: 50, push: 50, prove: 50 });
	// 50 → 50 + 50*0.45 = 72.5 → 72.5 + 27.5*0.45 = 84.875 → 85
	const d = dialsFrom([answer('a', 'start', 'high'), answer('b', 'start', 'high')]);
	assert.equal(d.start, 85);
	// fast: 50 - 50*0.45*1.5 = 16.25 → 16
	assert.equal(dialsFrom([answer('a', 'see', 'low', 1000)]).see, 16);
	// same pulls back toward the middle: 72.5 → 72.5 - 22.5*0.45 = 62.375 → 62
	assert.equal(dialsFrom([answer('a', 'push', 'high'), answer('b', 'push', 'same')]).push, 62);
});

test('each answer is shown with the dial it moved, from and to', () => {
	const pairs = [{ id: 'a', dial: 'start' }, { id: 'b', dial: 'start' }] as LabPair[];
	const s = steps(pairs, [answer('a', 'start', 'high'), answer('b', 'start', 'low')]);
	assert.deepEqual(
		s.map((x) => [x.pair?.id, x.from, x.to]),
		[
			['a', 50, 73],
			['b', 73, 40]
		]
	);
});

test('the mix is the nearest two, shared by how near each is (the server’s rule)', () => {
	const maya: Dials = { start: 82, see: 70, hook: 35, pace: 40, push: 80, prove: 75 };
	assert.equal(nearest(maya, TYPES)[0].id, 'sparring');
	// √1539 ≈ 39.23 to the sparring partner, √1919 ≈ 43.81 to the tinkerer: 43.81 / 83.04 → 53
	assert.deepEqual(mixOf(maya, TYPES), [
		{ typeId: 'sparring', share: 53 },
		{ typeId: 'tinkerer', share: 47 }
	]);
	// sitting exactly on a type: all of it
	assert.deepEqual(mixOf(TYPES[1].dials, TYPES)[0], { typeId: 'apprentice', share: 100 });
	// halfway between two types, off the line between them too: half each, never 100/0
	const two = [t('a', { start: 0, see: 0, hook: 0, pace: 0, push: 0, prove: 0 }), t('b', { start: 100, see: 0, hook: 0, pace: 0, push: 0, prove: 0 })];
	assert.deepEqual(
		mixOf({ start: 50, see: 60, hook: 0, pace: 0, push: 0, prove: 0 }, two).map((m) => m.share),
		[50, 50]
	);
});

test('the ring seats your nearest two side by side at the top, every type beside the ones most like it', () => {
	const r = ring(TYPES, [
		{ typeId: 'sparring', share: 70 },
		{ typeId: 'cartographer', share: 30 }
	]);
	assert.equal(r.length, 6);
	assert.deepEqual(r.slice(0, 2), [
		{ id: 'cartographer', angle: -120 },
		{ id: 'sparring', angle: -60 }
	]);
	assert.deepEqual(new Set(r.map((x) => x.id)), new Set(TYPES.map((x) => x.id)));
	// the tinkerer teaches most like the sparring partner, so it sits on its other side
	assert.equal(r[2].id, 'tinkerer');
	assert.deepEqual(
		r.map((x) => x.angle),
		[-120, -60, 0, 60, 120, 180]
	);
});

test('a promise changes to its dial’s two poles, the one already said first', () => {
	const push = CATALOG.dials[1];
	assert.deepEqual(
		alternatives(push, 80).map((a) => a.side),
		['high', 'low']
	);
	assert.equal(alternatives(push, 20)[0].text, 'Warm, quick wins first.');
	assert.equal(sentence('done.'), 'Done.');
});

test('editing the letter moves the dials, and undoing an edit undoes its move', () => {
	const base: Dials = { start: 82, see: 70, hook: 35, pace: 40, push: 80, prove: 75 };
	const vow = (id: string, d: DialId | null, text: string, struck = false): Vow => ({ id, text, dial: d, origin: 'sparring', struck });
	const original = [vow('p1', 'push', 'A level goes up only after you show it twice.'), vow('p2', 'start', 'One question at a time.'), vow('p3', null, 'Plain.')];
	// struck: push eases toward the middle by 12
	assert.equal(letterDials(base, CATALOG, original, [{ ...original[0], struck: true }, original[1], original[2]]).push, 68);
	// a low dial eases up, and never past the middle
	assert.equal(letterDials({ ...base, push: 45 }, CATALOG, original, [{ ...original[0], struck: true }]).push, 50);
	// changed to the other pole's line: just across the middle
	const low = alternatives(CATALOG.dials[0], 82)[1].text;
	assert.equal(letterDials(base, CATALOG, original, [original[0], { ...original[1], text: low }]).start, 35);
	// changed to the pole it already leans to, or to words of your own: no move
	const same = alternatives(CATALOG.dials[0], 82)[0].text;
	assert.equal(letterDials(base, CATALOG, original, [{ ...original[1], text: same }]).start, 82);
	assert.equal(letterDials(base, CATALOG, original, [{ ...original[1], text: 'My own words', origin: 'you' }]).start, 82);
	// a promise with no dial, or back as written: nothing moves
	assert.deepEqual(letterDials(base, CATALOG, original, [{ ...original[2], struck: true }, ...original.slice(0, 2)]), base);
});

test('answer pace in words', () => {
	assert.equal(pace(1200), 'quick');
	assert.equal(pace(5000), '');
	assert.equal(pace(14_000), 'thought about it');
});

test('what pulls you toward your second type: the dial where you sit nearer it and the two differ most', () => {
	const maya: Dials = { start: 82, see: 70, hook: 35, pace: 40, push: 80, prove: 75 };
	const [sparring, , cartographer] = TYPES;
	assert.equal(pullToward(maya, sparring, cartographer), 'see');
	assert.equal(pullToward(sparring.dials, sparring, cartographer), null);
});

test('a telling’s figure becomes a fenced block', () => {
	assert.equal(figureBlock('```mermaid\ngraph LR\nA-->B\n```'), '```mermaid\ngraph LR\nA-->B\n```');
	assert.equal(figureBlock('flowchart TD\n A --> B'), '```mermaid\nflowchart TD\n A --> B\n```');
	assert.equal(figureBlock('{"kind":"plot"}'), '```figure\n{"kind":"plot"}\n```');
});
