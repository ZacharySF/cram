/**
 * One colour per module for the map's glows, taken from the palette's sweep (a1 → a2 → a3), led by your accent when
 * you picked one. Modules are spread evenly along the sweep's hue path; when it is too short to keep them apart
 * (Ember's sweep spans ~70°), the path is extended past both ends by the same amount, so a big course still reads as
 * one family with distinct members. The glows are dithered through the same 8×8 Bayer matrix as everything else.
 */
import { BAYER8 } from '../../dx/dither.ts';

type Lch = { l: number; c: number; h: number };
export type ModuleHue = { glow: string; label: string };

/** least hue distance between neighbouring modules, in degrees */
const STEP = 40;
/** how far round the wheel a big course may spread */
const MAX_SPREAD = 300;

const parse = (s: string): Lch => {
	const m = /oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)/.exec(s);
	return m ? { l: +m[1], c: +m[2], h: +m[3] } : { l: 0.75, c: 0.1, h: 0 };
};

/** Map units (world px) per dither cell in a glow. */
export const GLOW_CELL = 3;

/**
 * The Bayer matrix as an SVG image for the glow filter's threshold: one `GLOW_CELL` square per cell, its opacity the
 * cell's threshold, so the filter can compare a glow's strength against it pixel by pixel.
 */
export const BAYER_TILE = (() => {
	const s = GLOW_CELL;
	const cells = BAYER8.map((v, i) => `<rect x="${(i % 8) * s}" y="${Math.floor(i / 8) * s}" width="${s}" height="${s}" fill-opacity="${((v + 0.5) / 64).toFixed(4)}"/>`).join('');
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${8 * s}" height="${8 * s}" shape-rendering="crispEdges">${cells}</svg>`;
	return `data:image/svg+xml,${encodeURIComponent(svg)}`;
})();

/** The sweep the glows walk: the world's own, or your accent first and then the world's stops at least 25° from it. */
export function glowSweep(sweep: readonly string[], accent: string | null): string[] {
	if (!accent) return [...sweep];
	const h = parse(accent).h;
	return [accent, ...sweep.filter((c) => Math.abs(((parse(c).h - h + 540) % 360) - 180) > 25)];
}

export function moduleHues(n: number, sweep: readonly string[]): ModuleHue[] {
	const stops = sweep.map(parse);
	// each leg of the sweep as a signed hue turn (the short way round) and its length along the path
	const legs = stops.slice(1).map((b, i) => ({ a: stops[i], b, turn: ((b.h - stops[i].h + 540) % 360) - 180 }));
	const span = legs.reduce((s, g) => s + Math.abs(g.turn), 0);
	const extra = Math.max(0, Math.min(MAX_SPREAD, (n - 1) * STEP) - span) / 2;

	/** the colour `d` degrees along the sweep from a1; before a1 and past a3 the end legs keep turning */
	const at = (d: number): Lch => {
		if (!legs.length) return stops[0] ?? parse('');
		if (d <= 0) return { ...legs[0].a, h: legs[0].a.h + Math.sign(legs[0].turn || 1) * d };
		for (const g of legs) {
			const len = Math.abs(g.turn);
			if (d <= len) {
				const t = len ? d / len : 0;
				return { l: g.a.l + (g.b.l - g.a.l) * t, c: g.a.c + (g.b.c - g.a.c) * t, h: g.a.h + g.turn * t };
			}
			d -= len;
		}
		const last = legs[legs.length - 1];
		return { ...last.b, h: last.b.h + Math.sign(last.turn || 1) * d };
	};

	return Array.from({ length: n }, (_, i) => {
		const p = at(n === 1 ? 0 : -extra + ((span + extra * 2) * i) / (n - 1));
		const h = (((p.h % 360) + 360) % 360).toFixed(1);
		// the sweep's pale ends (Tide's and Ember's a3) would glow grey, so every glow gets the same body
		const c = Math.min(0.16, Math.max(0.1, p.c * 1.1)).toFixed(3);
		return { glow: `oklch(0.72 ${c} ${h})`, label: `oklch(0.86 ${Math.min(0.1, Math.max(0.07, p.c)).toFixed(3)} ${h})` };
	});
}
