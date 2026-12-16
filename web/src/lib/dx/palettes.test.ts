// node --test: the palettes (palettes.ts): their shape, which one is in use (the app's, a hand-picked accent, a
// course's own look), and the colours and variables a palette gives canvases and a scoped `.dx` element
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PALETTES, PALETTE_IDS, hueAccent, hueInk, lookOf, markColours, paletteVars, resolvePalette, tones } from './palettes.ts';

const OKLCH = /^oklch\(\s*[\d.]+\s+[\d.]+\s+[\d.]+\s*\)$/;

test('five palettes, each in the same oklch shape with a field hue', () => {
	assert.deepEqual(PALETTE_IDS, ['dusk', 'ember', 'tide', 'moss', 'plum']);
	for (const id of PALETTE_IDS) {
		const p = PALETTES[id];
		assert.ok(p.name && p.about, id);
		for (const c of [p.a1, p.a2, p.a3, p.accent, p.accentInk]) assert.match(c, OKLCH, `${id}: ${c}`);
		assert.ok(Number.isFinite(p.h) && Number.isFinite(p.c) && Number.isFinite(p.field), id);
		assert.ok([p.a1, p.a2, p.a3].includes(p.accent), `${id}'s accent is one of its sweep`);
	}
});

test('Moss leans green and Plum violet', () => {
	assert.equal(PALETTES.moss.name, 'Moss');
	assert.equal(PALETTES.moss.h, 150);
	assert.equal(PALETTES.plum.name, 'Plum');
	assert.equal(PALETTES.plum.h, 310);
});

test('the app look is the world, with its own accent or a picked one', () => {
	assert.deepEqual(resolvePalette({ world: 'tide', accentHue: null, course: null }), PALETTES.tide);
	const picked = resolvePalette({ world: 'ember', accentHue: 200, course: null });
	assert.equal(picked.accent, hueAccent(200));
	assert.equal(picked.accentInk, hueInk(200));
	assert.equal(picked.a1, PALETTES.ember.a1);
	assert.equal(picked.field, PALETTES.ember.field);
});

test("a course's look wins over the world and the picked accent", () => {
	assert.deepEqual(resolvePalette({ world: 'dusk', accentHue: 200, course: 'plum' }), PALETTES.plum);
	assert.deepEqual(resolvePalette({ world: 'moss', accentHue: null, course: 'ember' }), PALETTES.ember);
});

test("a course's look is read from its settings; anything else follows the app", () => {
	assert.equal(lookOf({ look: 'plum' }), 'plum');
	assert.equal(lookOf({ look: null }), null);
	assert.equal(lookOf({}), null);
	assert.equal(lookOf({ look: 'neon' }), null);
	assert.equal(lookOf(undefined), null);
});

test("canvas tones lean the palette's way", () => {
	const t = tones(PALETTES.plum);
	for (const c of Object.values(t)) assert.match(c, / 310( \/ [\d.]+)?\)$/);
	assert.equal(t.ground, 'oklch(0.07 0.0144 310)');
	assert.equal(t.line, 'oklch(0.9 0.0320 310 / 0.18)');
});

test('a palette as variables for a scoped .dx element', () => {
	const v = paletteVars(PALETTES.moss);
	assert.ok(v.includes('--dx-h: 150'));
	assert.ok(v.includes(`--dx-accent: ${PALETTES.moss.accent}`));
	assert.ok(v.includes(`--dx-accent-ink: ${PALETTES.moss.accentInk}`));
	assert.ok(v.includes(`--dx-a3: ${PALETTES.moss.a3}`));
});

test('the logo mark is the main colour in use, dissolving into the chat colour, its dot in the chat colour', () => {
	for (const id of PALETTE_IDS) {
		const p = PALETTES[id];
		const m = markColours(p, hueAccent(250));
		assert.deepEqual(m.stops, [p.accent, p.accent, hueAccent(250)]);
		assert.equal(m.dot, hueAccent(250));
	}
	// a chat matching the main colour leaves the mark in the main colour alone
	assert.deepEqual(markColours(PALETTES.dusk, PALETTES.dusk.accent), { stops: Array(3).fill(PALETTES.dusk.accent), dot: PALETTES.dusk.accent });
	const teal = resolvePalette({ world: 'dusk', accentHue: 190, course: null });
	assert.equal(markColours(teal, hueAccent(30)).stops[0], hueAccent(190));
});
