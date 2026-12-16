// node --test: the night sky behind every page (sky.ts): where its stars fall and how bright, and its glow
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SKY_CELL, dotGrid, dust, glowAt, stars } from './sky.ts';

const key = (s: { x: number; y: number }) => `${s.x.toFixed(3)},${s.y.toFixed(3)}`;

test('the same window and seed give the same sky', () => {
	assert.deepEqual(stars(1400, 900, 7), stars(1400, 900, 7));
});

test('another seed gives another sky', () => {
	const a = new Set(stars(1400, 900, 7).map(key));
	const b = stars(1400, 900, 8).map(key);
	assert.ok(b.filter((k) => a.has(k)).length < b.length / 10);
});

test('every star is inside the window', () => {
	for (const [w, h] of [
		[1400, 900],
		[1920, 1080],
		[2560, 1440],
		[333, 777]
	])
		for (const s of stars(w, h, 1)) {
			assert.ok(s.x >= 0 && s.x < w && s.y >= 0 && s.y < h, `${s.x},${s.y} in ${w}×${h}`);
			assert.ok(s.a > 0 && s.a <= 1);
		}
});

test('resizing keeps every star that is still on screen where it was', () => {
	const big = new Set(stars(2560, 1440, 3).map(key));
	for (const s of stars(1400, 900, 3)) assert.ok(big.has(key(s)), key(s));
});

test('sparse: about the same few stars per screenful at any size, never a dense field', () => {
	for (const [w, h] of [
		[1400, 900],
		[1920, 1080],
		[2560, 1440]
	]) {
		const per = stars(w, h, 5).length / ((w * h) / 1e6);
		assert.ok(per > 80 && per < 260, `${per.toFixed(0)} stars per megapixel at ${w}×${h}`);
	}
});

test('irregular, not a grid: stars are not evenly spread across cells', () => {
	const cols = Math.floor(2560 / SKY_CELL);
	const rows = Math.floor(1440 / SKY_CELL);
	const counts = new Array(cols * rows).fill(0);
	for (const s of stars(cols * SKY_CELL, rows * SKY_CELL, 11)) counts[Math.floor(s.y / SKY_CELL) * cols + Math.floor(s.x / SKY_CELL)]++;
	assert.ok(new Set(counts).size >= 3, 'cells hold different numbers of stars');
	assert.ok(counts.includes(0), 'some cells are empty');
	// and within a cell positions are not snapped to a lattice
	const xs = new Set(stars(2560, 1440, 11).map((s) => Math.round(s.x % SKY_CELL)));
	assert.ok(xs.size > SKY_CELL / 2);
});

test('mostly faint, a few bright ones with a halo', () => {
	const all = stars(2560, 1440, 2);
	const faint = all.filter((s) => s.a < 0.55).length;
	const halos = all.filter((s) => s.halo > 0);
	assert.ok(faint > all.length * 0.7, `${faint} of ${all.length} faint`);
	assert.ok(halos.length >= 3 && halos.length < all.length * 0.06, `${halos.length} halos of ${all.length}`);
	for (const s of halos) assert.ok(s.a >= 0.6, 'only bright stars get a halo');
});

test('most stars are plain ink; some take the main colour and fewer the chat colour', () => {
	const all = stars(2560, 1440, 4);
	const n = [0, 1, 2].map((t) => all.filter((s) => s.tint === t).length);
	assert.ok(n[0] > n[1] && n[1] > n[2] && n[2] > 0, n.join(' / '));
});

test('the glow stays faint everywhere and fades to nothing in the middle', () => {
	for (const [x, y] of [
		[0, 0],
		[1400, 900],
		[700, 0],
		[0, 900]
	]) {
		const [a, c] = glowAt(x, y, 1400, 900);
		assert.ok(a >= 0 && a <= 1 && c >= 0 && c <= 1);
	}
	const [a, c] = glowAt(700, 450, 1400, 900);
	assert.ok(a < 0.15 && c < 0.15);
	assert.ok(glowAt(0, 0, 1400, 900)[0] > glowAt(700, 450, 1400, 900)[0], 'the main colour glows from the top left');
	assert.ok(glowAt(1400, 900, 1400, 900)[1] > glowAt(700, 450, 1400, 900)[1], 'the chat colour from the bottom right');
});

test('the glow’s dust threshold is even and never repeats like a tile', () => {
	let sum = 0;
	let same = 0;
	const n = 256;
	for (let y = 0; y < n; y++)
		for (let x = 0; x < n; x++) {
			const t = dust(x, y);
			assert.ok(t >= 0 && t < 1);
			sum += t;
			for (const p of [8, 32, 64, 128]) if (Math.abs(t - dust(x + p, y)) < 1e-9 || Math.abs(t - dust(x, y + p)) < 1e-9) same++;
		}
	assert.ok(Math.abs(sum / (n * n) - 0.5) < 0.01);
	assert.equal(same, 0);
	assert.equal(dust(5, 9), dust(5, 9));
});

test('every dot is the same whole number of device pixels at any screen scale', () => {
	// a fractional scale stretched 1 CSS px dots into a mix of 1 and 2 device px: stripes and blotches
	for (const [W, H, ratio, k] of [
		[1400, 900, 1, 1],
		[1750, 1125, 1.25, 1],
		[2100, 1350, 1.5, 2],
		[2450, 1575, 1.75, 2],
		[2800, 1800, 2, 2],
		[4200, 2700, 3, 3]
	]) {
		const g = dotGrid(W, H, ratio);
		assert.equal(g.k, k, `scale ${ratio}`);
		assert.ok(Number.isInteger(g.w) && Number.isInteger(g.h));
		// the grid covers the canvas, overshooting by less than one dot
		assert.ok(g.w * g.k >= W && (g.w - 1) * g.k < W);
		assert.ok(g.h * g.k >= H && (g.h - 1) * g.k < H);
	}
	assert.equal(dotGrid(800, 600, 0.5).k, 1, 'never under a device pixel');
});
