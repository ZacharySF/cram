// node --test: reading figure specs (figure.ts): the prompts' examples draw, bad specs say why, sliders move things
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { draw, drawLine, fit, load, type Model } from './figure.ts';
import type { View } from './sample.ts';

const common = readFileSync(new URL('../../../../../crates/cram-server/prompts/common.md', import.meta.url), 'utf8');

const view = (m: Model, w = 400): View => {
	const f = fit(m);
	return { x0: f.x0, x1: f.x1, y0: f.y0, y1: f.y1, w, h: w / f.aspect };
};
const err = (src: string) => {
	try {
		load(src);
	} catch (e) {
		return (e as Error).message;
	}
	return 'loaded';
};

test("every figure the agents' prompt shows draws", () => {
	const blocks = [...common.matchAll(/^```figure\n([\s\S]*?)\n```$/gm)].map((b) => b[1]);
	assert.equal(blocks.length, 4);
	for (const src of blocks) {
		const m = load(src);
		const v = view(m);
		const d = m.kind === 'numberline' ? drawLine(m, v, m.sliders.map((s) => s.value), 30) : draw(m, v, m.sliders.map((s) => s.value));
		assert.ok(d.prims.length > 0);
		assert.ok(d.prims.every((p) => p.k === 'dot' || p.d.length > 0));
	}
});

test('bad specs say what and where, like the server', () => {
	assert.equal(
		err('{"items": [{"type": "function", "fn": "x"}, {"type": "point", "at": [0, 0]}, {"type": "function", "fn": "sinx"}]}'),
		'item 3 `function`: `fn` = "sinx": unknown name `sinx` at column 1; did you mean sin(x)?'
	);
	assert.match(err('{"items": [{"type": "fucntion"}]}'), /^item 1 `fucntion`: unknown type `fucntion`/);
	assert.equal(err('{"items": [{"type": "function", "f": "x"}]}'), 'item 1 `function`: unknown field `f`; `function` takes fn, domain, label, color, dashed');
	assert.equal(err('{"items": []}'), 'a figure needs at least one item in `items`');
	assert.match(err('{"items": [}'), /^not valid JSON/);
	assert.equal(err('[1]'), 'a figure is one JSON object, like {"items": [{"type": "function", "fn": "x^2"}]}');
	assert.match(err('{"items": [{"type": "point", "at": [0, 0]}], "sliders": [{"name": "x", "min": 0, "max": 1}]}'), /`x` is taken/);
});

test('the window fits the items; geometry gets equal scales', () => {
	const m = load('{"items": [{"type": "vector", "to": [3, 4]}, {"type": "circle", "center": [0, 0], "r": 1}]}');
	const f = fit(m);
	assert.ok(f.x0 < -1 && f.x1 > 3 && f.y0 < -1 && f.y1 > 4);
	assert.ok(Math.abs((f.x1 - f.x0) / (f.y1 - f.y0) - f.aspect) < 1e-9, 'one unit is as wide as it is tall');
	const plot = fit(load('{"items": [{"type": "function", "fn": "1/x"}]}'));
	assert.deepEqual([plot.x0, plot.x1], [-5, 5]);
	assert.ok(plot.y1 - plot.y0 < 30, 'the pole does not flatten the window');
});

test('a slider moves what uses it', () => {
	const m = load('{"x": [0, 3], "items": [{"type": "secant", "fn": "x^2", "at": [1, "1 + h"]}], "sliders": [{"name": "h", "min": 0.1, "max": 1, "value": 1}]}');
	const v = view(m);
	const dot = (h: number) => draw(m, v, [h]).prims.filter((p) => p.k === 'dot')[1];
	const a = dot(1);
	const b = dot(0.1);
	assert.ok(a.k === 'dot' && b.k === 'dot' && b.x < a.x, 'the second point slides in as h shrinks');
});
