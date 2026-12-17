/// <reference lib="webworker" />
/**
 * Paints Saturn's turn (saturn.ts) off the main thread and posts the sheet of frames back as an ImageBitmap with its
 * layout, so Sky.svelte shows it without copying a pixel. Only the newest job is painted: jobs that arrive while one
 * paints (a window being resized, a colour being picked) replace each other.
 */
import { saturnSheet, type SaturnJob } from './saturn.ts';

const surface = new OffscreenCanvas(1, 1);
const g = surface.getContext('2d')!;
let next: SaturnJob | null = null;
let queued = false;

function paint() {
	queued = false;
	const job = next;
	next = null;
	if (!job) return;
	const { d, ...sheet } = saturnSheet(job.R, job.c, job.still);
	surface.width = sheet.w;
	surface.height = sheet.h;
	g.putImageData(new ImageData(d, sheet.w, sheet.h), 0, 0);
	const bitmap = surface.transferToImageBitmap();
	self.postMessage({ job, sheet, bitmap }, [bitmap]);
}

self.onmessage = (e: MessageEvent<SaturnJob>) => {
	next = e.data;
	if (!queued) {
		queued = true;
		setTimeout(paint, 0);
	}
};
