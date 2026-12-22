// node --test: the palettes (palettes.ts): their shape, which one is in use (the app's, a hand-picked accent, a
// course's own look), and the colours and variables a palette gives canvases and a scoped `.dx` element
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PALETTES, PALETTE_IDS, SWATCHES, hueAccent, hueInk, lookOf, markColours, onAccent, paletteVars, resolvePalette, tones } from './palettes.ts';
import { contrast } from './colour.ts';
import type { PaletteId } from '../api/bindings.ts';

const OKLCH = /^oklch\(\s*[\d.]+\s+[\d.]+\s+[\d.]+\s*\)$/;

test('six palettes, each in the same oklch shape with a field hue', () => {
	assert.deepEqual(PALETTE_IDS, ['dusk', 'ember', 'tide', 'moss', 'plum', 'cherry']);
	for (const id of PALETTE_IDS) {
		const p = PALETTES[id];
		assert.ok(p.name && p.about, id);
		for (const c of [p.a1, p.a2, p.a3, p.accent, p.accentInk]) assert.match(c, OKLCH, `${id}: ${c}`);
		assert.ok(Number.isFinite(p.h) && Number.isFinite(p.c) && Number.isFinite(p.field), id);
		assert.ok([p.a1, p.a2, p.a3].includes(p.accent), `${id}'s accent is one of its sweep`);
	}
});

test('Moss leans green, Plum violet and Cherry red', () => {
	assert.equal(PALETTES.moss.name, 'Moss');
	assert.equal(PALETTES.moss.h, 150);
	assert.equal(PALETTES.plum.name, 'Plum');
	assert.equal(PALETTES.plum.h, 310);
	assert.equal(PALETTES.cherry.name, 'Cherry');
	assert.equal(PALETTES.cherry.h, 20);
});

test('each look’s own accent is its own: no two closer than Dusk’s coral and Ember’s amber, the nearest of the first five', () => {
	// an accent in oklab, where distance is how different two colours look
	const lab = (c: string) => {
		const [l, ch, h] = /oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)/.exec(c)!.slice(1).map(Number);
		return [l, ch * Math.cos((h * Math.PI) / 180), ch * Math.sin((h * Math.PI) / 180)];
	};
	const apart = (a: PaletteId, b: PaletteId) => Math.hypot(...lab(PALETTES[a].accent).map((v, k) => v - lab(PALETTES[b].accent)[k]));
	const least = apart('dusk', 'ember');
	for (const a of PALETTE_IDS)
		for (const b of PALETTE_IDS) if (a < b) assert.ok(apart(a, b) >= least, `${a} and ${b}: ${apart(a, b).toFixed(3)} apart, under ${least.toFixed(3)}`);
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

test('words and icons on an accent fill (Send, a chosen chip) read on every accent and chat colour on offer', () => {
	// every world's own accent, every swatch and every custom hue, under every world's ink
	const fills = [...PALETTE_IDS.map((id) => PALETTES[id].accent), ...SWATCHES.map((s) => hueAccent(s.hue)), ...Array.from({ length: 72 }, (_, i) => hueAccent(i * 5))];
	for (const id of PALETTE_IDS)
		for (const fill of fills) {
			const ratio = contrast(onAccent(PALETTES[id]), fill);
			assert.ok(ratio >= 4.5, `${id} on ${fill}: ${ratio.toFixed(2)}`);
		}
	assert.ok(paletteVars(PALETTES.moss).includes(`--dx-on-accent: ${onAccent(PALETTES.moss)}`));
});

test('contrast: WCAG ratios, the same either way round', () => {
	assert.equal(Math.round(contrast('oklch(1 0 0)', 'oklch(0 0 0)')), 21);
	assert.equal(contrast('oklch(0.5 0 0)', 'oklch(0.5 0 0)'), 1);
	assert.equal(contrast('oklch(0.2 0.03 30)', 'oklch(0.72 0.15 30)'), contrast('oklch(0.72 0.15 30)', 'oklch(0.2 0.03 30)'));
});
