/*
 * The looks this section's chat boxes can be judged in, and which one is showing: one shared choice, so the switcher
 * beside any question's title changes every preview in the section.
 */
import { levelTile, rampTile } from '#lib/dx/dither.ts';
import { PALETTES, hueAccent, hueInk, neutral, paletteVars, tones, type Palette } from '#lib/dx/palettes.ts';

export type BoxTheme = { id: string; name: string; p: Palette; hue: number };

/** Four of the app's worlds, each with a chat colour beside it (Dusk with purple, as on his screen). */
export const THEMES: BoxTheme[] = [
	{ id: 'dusk', name: 'Dusk', p: PALETTES.dusk, hue: 310 },
	{ id: 'tide', name: 'Tide', p: PALETTES.tide, hue: 285 },
	{ id: 'ember', name: 'Ember', p: PALETTES.ember, hue: 190 },
	{ id: 'moss', name: 'Moss', p: PALETTES.moss, hue: 58 }
];

export const look = $state({ theme: 'dusk' });

export const themeOf = (id: string) => THEMES.find((t) => t.id === id) ?? THEMES[0];

/** The colours the sky is painted from, as CSS. */
export const skyColours = (t: BoxTheme) => {
	const n = tones(t.p);
	return { ground: n.ground, ink: n.ink, accent: t.p.accent, chat: hueAccent(t.hue) };
};

/**
 * The theme as variables for a `.dx` mock root, `hue` the chat colour's: the palette, the chat colour, `--on-chat` (a
 * dark ink that reads on the chat colour), the app's hover dither (`.dx-icon`), and white dither tiles for masks:
 * `--t8` … `--t48` uniform at that many 64ths, `--rise` a ramp densest at its foot.
 */
export function themeStyle(t: BoxTheme, hue = t.hue): string {
	const hover = rampTile(36, 0.34, neutral(t.p, 0.74, 1, 0.55));
	const flat = levelTile(5, 2, neutral(t.p, 0.74, 1, 0.5));
	const rise = rampTile(36, 1, '#fff');
	const tiles = [8, 16, 24, 32, 48].map((l) => {
		const tile = levelTile(l, 2);
		return `--t${l}: url(${tile.url}) 0 0 / ${tile.css}px ${tile.css}px`;
	});
	return [
		...paletteVars(t.p),
		`--dx-chat: ${hueAccent(hue)}`,
		`--dx-chat-ink: ${hueInk(hue)}`,
		`--on-chat: oklch(0.2 0.045 ${hue})`,
		`--dx-dot-hover: url(${hover.url})`,
		`--dx-dot-hover-size: ${hover.w}px ${hover.h}px`,
		`--dx-dot-hover-flat: url(${flat.url})`,
		`--dx-dot-flat-size: ${flat.css}px ${flat.css}px`,
		`--rise: url(${rise.url}) left bottom / ${rise.w}px ${rise.h}px repeat-x`,
		...tiles
	].join('; ');
}
