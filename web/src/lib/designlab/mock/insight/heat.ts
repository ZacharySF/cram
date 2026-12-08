import { ink } from '#lib/dx/theme.svelte.ts';

/**
 * The colour `t` of the way along the theme's sweep, read cool to hot: 0 is its last stop (a3: Dusk's evening sky,
 * Ember's straw, Tide's pale), 1 its first (a1: coral, rust, deep teal). Mixed in oklch, hue the short way round,
 * as a plain `oklch()` string so canvases can paint it too.
 */
export function sweepAt(t: number): string {
	const stops = [...ink.sweep].reverse().map((s) => s.match(/[\d.]+/g)!.map(Number));
	const f = Math.max(0, Math.min(1, t)) * (stops.length - 1);
	const i = Math.min(stops.length - 2, Math.floor(f));
	const u = f - i;
	const [l0, c0, h0] = stops[i];
	const [l1, c1, h1] = stops[i + 1];
	const dh = ((h1 - h0 + 540) % 360) - 180;
	return `oklch(${(l0 + (l1 - l0) * u).toFixed(3)} ${(c0 + (c1 - c0) * u).toFixed(3)} ${((h0 + dh * u + 360) % 360).toFixed(1)})`;
}

/** How hot a countdown runs: 12 or more days out is cool (0), 2 or fewer is hot (1). */
export const warmth = (days: number) => Math.max(0, Math.min(1, (12 - days) / 10));
