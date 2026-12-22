// node --test: Transparency and Blur on this device, from the sliders to the variables the panes read
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BLUR, CLEAREST, TRANSPARENCY, glassVars, paneAlpha, readGlass, see, transparencyNow } from './glass.ts';

const close = (a: number, b: number, what: string) => assert.ok(Math.abs(a - b) < 1e-9, `${what}: ${a} is not ${b}`);

test('nothing saved is CRAM as it comes: panes as see-through as they are made, nothing blurred', () => {
	const g = readGlass({});
	assert.deepEqual(g, { transparency: null, blur: 0 });
	const level = transparencyNow(g.transparency, false);
	assert.equal(level, TRANSPARENCY.default);
	assert.equal(glassVars(level, g.blur), '--dx-see: 0; --dx-backdrop: none');
});

test('at the usual transparency every pane keeps exactly the see-through it was made with', () => {
	for (const made of [0.92, 0.72, 1]) assert.equal(paneAlpha(made, see(TRANSPARENCY.default)), made, `a pane made at ${made}`);
});

test('transparency runs from solid panes to the clearest ones, the same for every pane', () => {
	assert.equal(see(TRANSPARENCY.min), -1);
	assert.equal(see(TRANSPARENCY.default), 0);
	assert.equal(see(TRANSPARENCY.max), 1);
	for (const made of [0.92, 0.72, 1]) {
		close(paneAlpha(made, see(TRANSPARENCY.min)), 1, `solid at the bottom (${made})`);
		close(paneAlpha(made, see(TRANSPARENCY.max)), CLEAREST, `the clearest at the top (${made})`);
	}
});

test('each step up the slider makes a pane more see-through, never less', () => {
	for (const made of [0.92, 0.72, 1]) {
		let last = Infinity;
		for (let v = TRANSPARENCY.min; v <= TRANSPARENCY.max; v += TRANSPARENCY.step) {
			const a = paneAlpha(made, see(v));
			assert.ok(a <= last + 1e-12, `${made} at ${v}: ${a} after ${last}`);
			last = a;
		}
	}
});

test('the clearest panes still hold enough of themselves for text to read over a light patch of sky', () => {
	// worked out in the check over Saturn's brightest dither: the secondary ink stays above 4.5:1 down to 0.55
	assert.ok(CLEAREST >= 0.55, `${CLEAREST}`);
	assert.ok(CLEAREST <= 0.6, 'and the top of the slider is clearly see-through');
});

test('the variables follow both sliders', () => {
	assert.equal(glassVars(TRANSPARENCY.max, 0), '--dx-see: 1; --dx-backdrop: none');
	assert.equal(glassVars(TRANSPARENCY.min, 0), '--dx-see: -1; --dx-backdrop: none');
	assert.equal(glassVars(TRANSPARENCY.default, BLUR.max), `--dx-see: 0; --dx-backdrop: blur(${BLUR.max}px)`);
	assert.equal(glassVars(50, 6), `--dx-see: ${see(50)}; --dx-backdrop: blur(6px)`);
});

test('solid panes have nothing to see through, so nothing is blurred behind them', () => {
	assert.equal(glassVars(TRANSPARENCY.min, 12), '--dx-see: -1; --dx-backdrop: none');
});

test('the blur runs from none to frosted', () => {
	assert.equal(BLUR.min, 0);
	assert.equal(BLUR.default, 0);
	assert.ok(BLUR.max >= 12 && BLUR.max <= 32, `${BLUR.max}px`);
});

test('the system asking for less transparency makes panes solid until a transparency is chosen here', () => {
	assert.equal(transparencyNow(null, true), TRANSPARENCY.min);
	assert.equal(transparencyNow(null, false), TRANSPARENCY.default);
	assert.equal(transparencyNow(70, true), 70, 'the choice made here wins');
	assert.equal(transparencyNow(0, false), 0);
});

test('what is saved reads back as it was', () => {
	const saved = JSON.parse(JSON.stringify({ transparency: 60, blur: 8 }));
	assert.deepEqual(readGlass(saved), { transparency: 60, blur: 8 });
	assert.deepEqual(readGlass(JSON.parse(JSON.stringify({ transparency: null, blur: 0 }))), { transparency: null, blur: 0 });
	assert.deepEqual(readGlass({ transparency: 0, blur: BLUR.max }), { transparency: 0, blur: BLUR.max });
});

test('a saved value off the slider is pulled onto it', () => {
	assert.deepEqual(readGlass({ transparency: 140, blur: 99 }), { transparency: TRANSPARENCY.max, blur: BLUR.max });
	assert.deepEqual(readGlass({ transparency: -5, blur: -3 }), { transparency: TRANSPARENCY.min, blur: BLUR.min });
	assert.deepEqual(readGlass({ transparency: 33, blur: 7.4 }), { transparency: 35, blur: 7 }, 'onto the nearest step');
});

test('a saved value that is not a number is forgotten', () => {
	for (const bad of ['60', true, {}, [], Number.NaN, Infinity, undefined]) {
		assert.deepEqual(readGlass({ transparency: bad, blur: bad }), { transparency: null, blur: 0 }, String(bad));
	}
});
