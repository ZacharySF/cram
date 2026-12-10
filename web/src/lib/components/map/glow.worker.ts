/// <reference lib="webworker" />
/**
 * Paints the map's glows off the main thread on the two canvases MapView transferred here. Only the newest request
 * is painted: requests that arrive while a paint runs replace each other, so a fast drag costs one paint at a time.
 */
import type { Band, Box } from './layout.ts';
import { paintGlows, type Rgb } from './glow.ts';

export type GlowMessage = { canvases: [OffscreenCanvas, OffscreenCanvas] } | { bands: Band[]; colors: Rgb[]; bounds: Box };

let haze: OffscreenCanvas | null = null;
let dots: OffscreenCanvas | null = null;
let next: { bands: Band[]; colors: Rgb[]; bounds: Box } | null = null;
let queued = false;

function run() {
	queued = false;
	const job = next;
	next = null;
	if (!job || !haze || !dots) return;
	self.postMessage(paintGlows(haze, dots, job.bands, job.colors, job.bounds));
}

self.onmessage = (e: MessageEvent<GlowMessage>) => {
	const m = e.data;
	if ('canvases' in m) [haze, dots] = m.canvases;
	else next = m;
	if (!queued) {
		queued = true;
		setTimeout(run, 0);
	}
};
