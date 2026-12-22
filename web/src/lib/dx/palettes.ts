/**
 * CRAM's palettes as plain data (theme.svelte.ts holds the choice): each is a world (the neutral hue and chroma that
 * grounds, panes, hairlines and ink lean, the sweep the dither runs through, the backdrop field's hue) with its own
 * accent. Which one is in use: a course's own look inside that course, else the app's world with its accent or a
 * picked one. `tones` and `paletteVars` give a palette's colours to canvases and to a scoped `.dx` element.
 */

import type { PaletteId } from '../api/bindings.ts';

export type Palette = {
	name: string;
	about: string;
	/** neutral hue and chroma: grounds, panes, lines and ink lean this way */
	h: number;
	c: number;
	/** the sweep, first to last; a2 also marks what is fading */
	a1: string;
	a2: string;
	a3: string;
	/** fills: the chosen row, checks, mastery */
	accent: string;
	/** accent as readable text: links, tags */
	accentInk: string;
	/** the backdrop field's hue */
	field: number;
};

export const PALETTES: Record<PaletteId, Palette> = {
	dusk: {
		name: 'Dusk',
		about: 'coral to apricot to evening sky, on ink-blue',
		h: 255,
		c: 0.014,
		a1: 'oklch(0.72 0.15 32)',
		a2: 'oklch(0.83 0.11 68)',
		a3: 'oklch(0.78 0.09 228)',
		accent: 'oklch(0.72 0.15 32)',
		accentInk: 'oklch(0.85 0.09 45)',
		field: 250
	},
	ember: {
		name: 'Ember',
		about: 'rust to amber to straw, on warm black',
		h: 55,
		c: 0.012,
		a1: 'oklch(0.6 0.17 30)',
		a2: 'oklch(0.77 0.15 62)',
		a3: 'oklch(0.92 0.09 98)',
		accent: 'oklch(0.77 0.15 62)',
		accentInk: 'oklch(0.87 0.11 75)',
		field: 40
	},
	tide: {
		name: 'Tide',
		about: 'deep teal to seafoam to pale, on blue-black',
		h: 225,
		c: 0.014,
		a1: 'oklch(0.64 0.11 215)',
		a2: 'oklch(0.8 0.1 178)',
		a3: 'oklch(0.93 0.05 120)',
		accent: 'oklch(0.8 0.1 178)',
		accentInk: 'oklch(0.87 0.08 185)',
		field: 210
	},
	moss: {
		name: 'Moss',
		about: 'pine to fern to lichen, on green-black',
		h: 150,
		c: 0.012,
		a1: 'oklch(0.6 0.11 155)',
		a2: 'oklch(0.78 0.12 130)',
		a3: 'oklch(0.92 0.08 105)',
		accent: 'oklch(0.78 0.12 130)',
		accentInk: 'oklch(0.87 0.09 130)',
		field: 140
	},
	plum: {
		name: 'Plum',
		about: 'plum to orchid to lilac, on violet-black',
		h: 310,
		c: 0.016,
		a1: 'oklch(0.58 0.15 345)',
		a2: 'oklch(0.72 0.13 315)',
		a3: 'oklch(0.86 0.07 285)',
		accent: 'oklch(0.72 0.13 315)',
		accentInk: 'oklch(0.85 0.08 315)',
		field: 300
	},
	cherry: {
		name: 'Cherry',
		about: 'garnet to crimson to blush, on red-black',
		h: 20,
		c: 0.016,
		a1: 'oklch(0.52 0.19 18)',
		a2: 'oklch(0.65 0.21 20)',
		a3: 'oklch(0.9 0.05 10)',
		accent: 'oklch(0.65 0.21 20)',
		accentInk: 'oklch(0.85 0.08 20)',
		field: 10
	}
};
export const PALETTE_IDS = Object.keys(PALETTES) as PaletteId[];

export const isPalette = (v: unknown): v is PaletteId => typeof v === 'string' && Object.hasOwn(PALETTES, v);

/** The accent and chat colours on offer, by oklch hue. */
export type SwatchId = 'orange' | 'coral' | 'pink' | 'purple' | 'violet' | 'blue' | 'teal' | 'green';
export const SWATCHES: readonly { id: SwatchId; name: string; hue: number }[] = [
	{ id: 'orange', name: 'Orange', hue: 58 },
	{ id: 'coral', name: 'Coral', hue: 28 },
	{ id: 'pink', name: 'Pink', hue: 355 },
	{ id: 'purple', name: 'Purple', hue: 310 },
	{ id: 'violet', name: 'Violet', hue: 285 },
	{ id: 'blue', name: 'Blue', hue: 250 },
	{ id: 'teal', name: 'Teal', hue: 190 },
	{ id: 'green', name: 'Green', hue: 145 }
];

export const wrap = (h: number) => Math.round((((h % 360) + 360) % 360) * 10) / 10;

/** The colour at a hue as an accent fill and as readable text. */
export const hueAccent = (h: number) => `oklch(0.72 0.15 ${wrap(h)})`;
export const hueInk = (h: number) => `oklch(0.85 0.09 ${wrap(h + 8)})`;
/** an `oklch(…)` colour's hue */
export const hueOf = (oklch: string) => +(/oklch\(\s*[\d.]+\s+[\d.]+\s+([\d.]+)/.exec(oklch)?.[1] ?? 0);

/** A course's own look from its settings; none (or one this build doesn't know) follows the app. */
export function lookOf(settings: { look?: unknown } | null | undefined): PaletteId | null {
	const look = settings?.look;
	return isPalette(look) ? look : null;
}

/**
 * The palette in use: a course's look whole (its own accent too), else the world with its accent swapped for the
 * picked hue (`accentHue`; null keeps the world's own).
 */
export function resolvePalette(o: { world: PaletteId; accentHue: number | null; course: PaletteId | null }): Palette {
	if (o.course) return PALETTES[o.course];
	const w = PALETTES[o.world];
	if (o.accentHue === null) return w;
	return { ...w, accent: hueAccent(o.accentHue), accentInk: hueInk(o.accentHue) };
}

/** A neutral of the palette at lightness `l`, its chroma scaled by `cScale`, optionally see-through. */
export const neutral = (p: Palette, l: number, cScale = 1, a?: number) =>
	`oklch(${l} ${(p.c * cScale).toFixed(4)} ${p.h}${a === undefined ? '' : ` / ${a}`})`;

/** The palette's neutrals for canvases (lab.css's tokens, as colours). */
export function tones(p: Palette) {
	return {
		ink: neutral(p, 0.95, 0.6),
		soft: neutral(p, 0.74),
		faint: neutral(p, 0.5),
		line: neutral(p, 0.9, 2, 0.18),
		/** a pane's colour, opaque, for screen-door tiles */
		pane: neutral(p, 0.12),
		ground: neutral(p, 0.07, 0.9),
		/** what overlays darken the window with */
		scrim: neutral(p, 0.05, 0.7)
	};
}

/**
 * The CRAM mark's colours (Logo.svelte, the favicon): the solid C in the palette's main colour, its dither dissolving
 * into the chat colour `chat`, and the exam dot in the chat colour too. With the chat matching, all one colour.
 */
export function markColours(p: Palette, chat: string): { stops: [string, string, string]; dot: string } {
	return { stops: [p.accent, p.accent, chat], dot: chat };
}

/**
 * Words and icons on an accent fill (Send, a chosen key): a near-black of the palette, dark enough for 4.5:1 or more
 * against any accent or chat colour on offer (all of them light, at 0.65 lightness or more).
 */
export const onAccent = (p: Palette) => neutral(p, 0.17, 2);

/** The palette as `--dx-*` variables: lab.css derives every neutral token from `--dx-h` and `--dx-c` on a `.dx`. */
export function paletteVars(p: Palette, accent = p.accent, accentInk = p.accentInk): string[] {
	return [
		`--dx-h: ${p.h}`,
		`--dx-c: ${p.c}`,
		`--dx-a1: ${p.a1}`,
		`--dx-a2: ${p.a2}`,
		`--dx-a3: ${p.a3}`,
		`--dx-accent: ${accent}`,
		`--dx-accent-ink: ${accentInk}`,
		`--dx-on-accent: ${onAccent(p)}`
	];
}
