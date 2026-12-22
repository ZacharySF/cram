/// <reference lib="webworker" />
/**
 * Bakes the map's glows (glow.ts) off the main thread and posts each bake back as an ImageBitmap with its grid, so
 * MapView shows it without copying a pixel. Only the newest job is baked: jobs that arrive while one bakes replace each
 * other, so dragging a card costs one bake at a time.
 */
import type { Rgb } from '../../dx/sky.ts';
import { paintGlow, type Cloud, type GlowJob } from './glow.ts';

const surface = new OffscreenCanvas(1, 1);
/** the modules' clouds from the last bake, so dragging a card works out only its own module's again */
const clouds = new Map<string, Cloud>();
const g = surface.getContext('2d', { willReadFrequently: true })!;
let next: GlowJob | null = null;
let queued = false;

/** a CSS colour (oklch included) as RGB */
function rgb(css: string): Rgb {
	g.clearRect(0, 0, 1, 1);
	g.fillStyle = css;
	g.fillRect(0, 0, 1, 1);
	const d = g.getImageData(0, 0, 1, 1).data;
	return [d[0], d[1], d[2]];
}

function bake() {
	queued = false;
	const job = next;
	next = null;
	if (!job) return;
	const { grid } = job;
	const d = paintGlow(grid, job.bands, job.colours.map(rgb), rgb(job.ink), clouds);
	surface.width = grid.w;
	surface.height = grid.h;
	g.putImageData(new ImageData(d, grid.w, grid.h), 0, 0);
	const bitmap = surface.transferToImageBitmap();
	self.postMessage({ grid, bitmap }, [bitmap]);
}

self.onmessage = (e: MessageEvent<GlowJob>) => {
	next = e.data;
	if (!queued) {
		queued = true;
		setTimeout(bake, 0);
	}
};
