/**
 * The map's module glows, painted once per layout into two small canvases instead of live SVG filters (which
 * re-rasterized every module on each pan and zoom frame). Each module's unit ellipses melt into one cloud (a Gaussian
 * blur of their union), a faint haze of the module's colour follows the cloud, and the cloud is ordered-dithered
 * against the 8×8 Bayer matrix into dots of the same colour: a dot wherever half the cloud's strength beats the cell's
 * threshold. Modules screen-blend where they meet. One canvas pixel is one dither cell (`GLOW_CELL` world units); the
 * dots canvas is scaled with `image-rendering: pixelated`, so panning and zooming only move two bitmaps. Painting
 * runs in a worker (glow.worker.ts) on transferred canvases, so dragging a card never waits on it.
 */
import { BAYER8 } from '../../dx/dither.ts';
import { GLOW_CELL } from './hues.ts';
import { NODE_H, NODE_W, type Band, type Box } from './layout.ts';

/** How strongly the glows show over the ground. */
const OPACITY = 0.22;
/** The haze's share of the cloud's strength. */
const HAZE = 0.7;
/** Each unit's ellipse, in world units. */
const RX = NODE_W * 1.3;
const RY = NODE_H * 2;
/** Blur of the union, in cells (36 world units). */
const SIGMA = 36 / GLOW_CELL;
/** Room around a module for its ellipses and the blur's tail, in cells. */
const PAD = Math.ceil(RX / GLOW_CELL + SIGMA * 3);
/** The dither tile in world units; the canvas starts on this grid so every module's dots line up. */
const TILE = GLOW_CELL * 8;
/** The dots canvas has SUB×SUB pixels per cell and a dot fills one of them, so dots stay apart like the lab's dither. */
const SUB = 2;
const STOPS: readonly [number, number][] = [
	[0, 1],
	[0.45, 0.8],
	[0.75, 0.35],
	[1, 0],
];

export type GlowFrame = { x: number; y: number; w: number; h: number };

function falloff(r: number): number {
	for (let i = 1; i < STOPS.length; i++) {
		const [r1, a1] = STOPS[i];
		if (r <= r1) {
			const [r0, a0] = STOPS[i - 1];
			return a0 + ((a1 - a0) * (r - r0)) / (r1 - r0);
		}
	}
	return 0;
}

export type Rgb = [number, number, number];
type Surface = HTMLCanvasElement | OffscreenCanvas;
type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Any CSS colour (oklch included) as sRGB bytes, resolved by the browser (main thread only). */
export function rgbOf(color: string): Rgb {
	const c = document.createElement('canvas');
	c.width = c.height = 1;
	const x = c.getContext('2d', { willReadFrequently: true })!;
	x.fillStyle = color;
	x.fillRect(0, 0, 1, 1);
	const d = x.getImageData(0, 0, 1, 1).data;
	return [d[0], d[1], d[2]];
}

/** Sizes a canvas only when it changes (resizing reallocates it); otherwise just clears it. */
function reset(c: Surface, x: Ctx, w: number, h: number) {
	if (c.width !== w || c.height !== h) {
		c.width = w;
		c.height = h;
	} else x.clearRect(0, 0, w, h);
	x.globalCompositeOperation = 'screen';
}

/** One box-blur pass of radius `r` along rows (`step` 1) or columns (`step` = width), in place via `tmp`. */
function boxPass(src: Float32Array, tmp: Float32Array, w: number, h: number, r: number, horizontal: boolean) {
	const lines = horizontal ? h : w;
	const len = horizontal ? w : h;
	const step = horizontal ? 1 : w;
	const inv = 1 / (2 * r + 1);
	for (let l = 0; l < lines; l++) {
		const base = horizontal ? l * w : l;
		let acc = 0;
		for (let i = -r; i <= r; i++) if (i >= 0 && i < len) acc += src[base + i * step];
		for (let i = 0; i < len; i++) {
			tmp[base + i * step] = acc * inv;
			const out = i - r;
			const inn = i + r + 1;
			if (out >= 0) acc -= src[base + out * step];
			if (inn < len) acc += src[base + inn * step];
		}
	}
	src.set(tmp);
}

/** Three box passes each way approximate the Gaussian (σ ≈ `SIGMA`). */
function blur(a: Float32Array, w: number, h: number) {
	const r = Math.round((Math.sqrt((12 * SIGMA * SIGMA) / 3 + 1) - 1) / 2);
	const tmp = new Float32Array(a.length);
	for (let n = 0; n < 3; n++) {
		boxPass(a, tmp, w, h, r, true);
		boxPass(a, tmp, w, h, r, false);
	}
}

/** Paints every module's glow into `haze` and `dots`; returns where the canvases sit in world units. */
export function paintGlows(haze: Surface, dots: Surface, bands: readonly Band[], colors: readonly Rgb[], bounds: Box): GlowFrame {
	const x0 = Math.floor((bounds.x - PAD * GLOW_CELL) / TILE) * TILE;
	const y0 = Math.floor((bounds.y - PAD * GLOW_CELL) / TILE) * TILE;
	const cw = Math.ceil((bounds.x + bounds.w - x0) / GLOW_CELL) + PAD;
	const ch = Math.ceil((bounds.y + bounds.h - y0) / GLOW_CELL) + PAD;
	const hx = haze.getContext('2d') as Ctx;
	const dx = dots.getContext('2d') as Ctx;
	reset(haze, hx, cw, ch);
	reset(dots, dx, cw * SUB, ch * SUB);
	const scratch = new OffscreenCanvas(1, 1);
	const sx = scratch.getContext('2d')!;

	bands.forEach((band, i) => {
		if (!band.units.length) return;
		// the module's region in cells, padded for its ellipses and the blur
		const ux = band.units.map((p) => (p.x - x0) / GLOW_CELL);
		const uy = band.units.map((p) => (p.y - y0) / GLOW_CELL);
		const left = Math.max(0, Math.floor(Math.min(...ux)) - PAD);
		const top = Math.max(0, Math.floor(Math.min(...uy)) - PAD);
		const w = Math.min(cw, Math.ceil(Math.max(...ux)) + PAD) - left;
		const h = Math.min(ch, Math.ceil(Math.max(...uy)) + PAD) - top;
		if (w <= 0 || h <= 0) return;

		// the union of the ellipses (alpha over alpha), then the blur
		const clear = new Float32Array(w * h).fill(1);
		const rx = RX / GLOW_CELL;
		const ry = RY / GLOW_CELL;
		band.units.forEach((_, u) => {
			const cx = ux[u] - left;
			const cy = uy[u] - top;
			const ya = Math.max(0, Math.floor(cy - ry));
			const yb = Math.min(h - 1, Math.ceil(cy + ry));
			const xa = Math.max(0, Math.floor(cx - rx));
			const xb = Math.min(w - 1, Math.ceil(cx + rx));
			for (let y = ya; y <= yb; y++) {
				const ny = (y + 0.5 - cy) / ry;
				for (let x = xa; x <= xb; x++) {
					const nx = (x + 0.5 - cx) / rx;
					const r = Math.sqrt(nx * nx + ny * ny);
					if (r < 1) clear[y * w + x] *= 1 - falloff(r);
				}
			}
		});
		const cloud = clear;
		for (let j = 0; j < cloud.length; j++) cloud[j] = 1 - cloud[j];
		blur(cloud, w, h);

		const [r, g, b] = colors[i];
		const hazeImg = new ImageData(w, h);
		const dotImg = new ImageData(w * SUB, h * SUB);
		// a dot covers a quarter of its cell, so it is drawn brighter than the haze to read as strongly as the old cells
		const on = Math.round(255 * Math.min(1, OPACITY * 1.4));
		for (let y = 0; y < h; y++) {
			const row = ((top + y) & 7) * 8;
			for (let x = 0; x < w; x++) {
				const j = y * w + x;
				const a = cloud[j];
				if (a <= 0.002) continue;
				const p = j * 4;
				hazeImg.data[p] = r;
				hazeImg.data[p + 1] = g;
				hazeImg.data[p + 2] = b;
				hazeImg.data[p + 3] = Math.round(255 * OPACITY * Math.min(1, HAZE * a));
				if (a * 0.5 > (BAYER8[row + ((left + x) & 7)] + 0.5) / 64) {
					const q = (y * SUB * w * SUB + x * SUB) * 4;
					dotImg.data[q] = r;
					dotImg.data[q + 1] = g;
					dotImg.data[q + 2] = b;
					dotImg.data[q + 3] = on;
				}
			}
		}
		scratch.width = w;
		scratch.height = h;
		sx.putImageData(hazeImg, 0, 0);
		hx.drawImage(scratch, left, top);
		scratch.width = w * SUB;
		scratch.height = h * SUB;
		sx.putImageData(dotImg, 0, 0);
		dx.drawImage(scratch, left * SUB, top * SUB);
	});

	return { x: x0, y: y0, w: cw * GLOW_CELL, h: ch * GLOW_CELL };
}
