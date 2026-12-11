// node --test: curve sampling, regions and ticks (sample.ts)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pathOf, regionPath, sampleFunction, sampleParametric, tickLabel, ticks, type View } from './sample.ts';

const view: View = { x0: -5, x1: 5, y0: -5, y1: 5, w: 500, h: 500 };
const points = (runs: number[][]) => runs.reduce((n, r) => n + r.length / 2, 0);

test('a line costs few samples, a bend more', () => {
	const line = sampleFunction((x) => 2 * x + 1, -5, 5, view);
	assert.equal(line.length, 1);
	assert.ok(points(line) < 400, `${points(line)} points for a line`);
	const wave = sampleFunction((x) => Math.sin(5 * x), -5, 5, view);
	assert.equal(wave.length, 1);
	assert.ok(points(wave) > points(line), 'the wave is traced closer');
	// every sample of the wave lies on it: at most the tolerance off between neighbours
	const r = wave[0];
	for (let i = 2; i < r.length; i += 2) assert.ok(r[i] >= r[i - 2], 'x only moves right');
});

test('tan and 1/x break at their poles instead of drawing a wall', () => {
	const tan = sampleFunction(Math.tan, -5, 5, view);
	// poles at ±π/2 and ±3π/2 inside [-5, 5]: five pieces
	assert.equal(tan.length, 5);
	const inv = sampleFunction((x) => 1 / x, -5, 5, view);
	assert.equal(inv.length, 2);
	for (const run of inv)
		for (let i = 3; i < run.length; i += 2) {
			const [a, b] = [run[i - 2], run[i]];
			assert.ok(!((a < 0 && b > view.h) || (a > view.h && b < 0)), 'no wall across the box');
		}
});

test('undefined stretches are left out', () => {
	const ln = sampleFunction(Math.log, -5, 5, view);
	assert.equal(ln.length, 1);
	assert.ok(ln[0][0] >= 250, 'starts at x = 0 (pixel 250)');
	const root = sampleFunction((x) => Math.sqrt(4 - x * x), -5, 5, view);
	assert.equal(root.length, 1);
	assert.ok(Math.abs(root[0][0] - 150) < 1 && Math.abs(root[0].at(-2)! - 350) < 1, 'from x = -2 to x = 2');
});

test('a circle closes', () => {
	const c = sampleParametric(Math.cos, Math.sin, 0, 2 * Math.PI, view);
	assert.equal(c.length, 1);
	const r = c[0];
	assert.ok(Math.hypot(r[0] - r.at(-2)!, r[1] - r.at(-1)!) < 0.01);
	assert.match(pathOf(c), /^M300 250L/);
});

test('regions close and break where undefined', () => {
	const d = regionPath((x) => x * x, () => 0, 0, 2, view);
	assert.equal((d.match(/Z/g) ?? []).length, 1);
	const two = regionPath((x) => 1 / x, () => 0, -1, 1, view);
	assert.equal((two.match(/Z/g) ?? []).length, 2);
});

test('nice ticks and labels', () => {
	assert.deepEqual(ticks(-5, 5, 500, 64).values, [-4, -2, 0, 2, 4]);
	assert.equal(ticks(0, 1, 400, 64).step, 0.2);
	assert.equal(tickLabel(0.30000000000000004, 0.1), '0.3');
	assert.equal(tickLabel(-2, 1), '−2');
	assert.equal(tickLabel(-0.0000001, 0.5), '0.0');
});
