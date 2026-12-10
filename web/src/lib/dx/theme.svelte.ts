/**
 * CRAM's palettes (ported from Puppy's dither lab): one source for both sides. CSS reads them as variables set on
 * the `.dx` root (`cssVars`); canvases read `ink`, whose getters follow the chosen palette, so every dithered thing
 * redraws when it changes. The palette is one of the three as made, or grown from one main colour (a swatch or a hue
 * picked by hand); the chat colour tints your side of a chat. All of it, the dot style and reduced motion persist in
 * localStorage.
 */

import { hexHue } from './colour.ts';

export type PaletteId = 'dusk' | 'ember' | 'tide';

type Palette = {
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
	}
};

/**
 * How a dithered fill draws its dots. `anchor`: every dot a fixed share of its cell (a visible mesh). `fine` (the
 * default): gapless dots; Bayer in big fields, blue noise at one device pixel in controls so short ramps stay smooth.
 */
export type DotStyle = 'anchor' | 'fine';
export const DOT_STYLES: readonly DotStyle[] = ['anchor', 'fine'];

/** `system` follows the OS setting; `reduce` makes every dissolve instant regardless. */
export type MotionPref = 'system' | 'reduce';

/** The main and chat colours on offer, by oklch hue. */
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

/** The main colour: a palette as made, a swatch, or `custom` (the hue in `theme.mainHue`). */
export type MainId = PaletteId | SwatchId | 'custom';
/** Your side of a chat: `match` (the main colour), a swatch, or `custom` (the hue in `theme.chatHue`). */
export type ChatId = 'match' | SwatchId | 'custom';

const isPalette = (v: unknown): v is PaletteId => typeof v === 'string' && v in PALETTES;
const isSwatch = (v: unknown): v is SwatchId => SWATCHES.some((s) => s.id === v);
const wrap = (h: number) => Math.round((((h % 360) + 360) % 360) * 10) / 10;

/** The colour at a hue as an accent fill (the main colour's own swatch) and as readable text. */
export const hueAccent = (h: number) => `oklch(0.72 0.15 ${wrap(h)})`;
const hueInk = (h: number) => `oklch(0.85 0.09 ${wrap(h + 8)})`;

/**
 * A palette grown from one hue: the accent is that hue, the sweep turns on through its neighbours (about 60°, so
 * the map's modules still spread), and the grounds lean faintly toward it, as each made palette's do.
 */
export function paletteFromHue(h: number, name: string): Palette {
	return {
		name,
		about: `${name}, from its deep shade through the neighbouring hues to a pale one`,
		h: wrap(h),
		c: 0.012,
		a1: `oklch(0.66 0.16 ${wrap(h)})`,
		a2: `oklch(0.79 0.13 ${wrap(h + 28)})`,
		a3: `oklch(0.89 0.08 ${wrap(h + 62)})`,
		accent: hueAccent(h),
		accentInk: hueInk(h),
		field: wrap(h)
	};
}

/** Least distance between two hues, in degrees. */
const apart = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

/** Quiz feedback hues: right is purple and wrong orange, unless the main colour is purple too; then right is green. */
const RIGHT = 300;
const RIGHT_NEAR_PURPLE = 150;
const WRONG = 55;

const KEY = 'cram.look';

/** What is saved. Before main colours there was only `id` (a palette); it is read as `main`. */
type Saved = { main?: unknown; mainHue?: unknown; chat?: unknown; chatHue?: unknown; id?: unknown; dots?: DotStyle; motion?: MotionPref };

function load(): Saved {
	try {
		const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(KEY);
		const v: unknown = raw ? JSON.parse(raw) : {};
		return typeof v === 'object' && v !== null ? (v as Saved) : {};
	} catch {
		return {};
	}
}

const DEFAULT_MAIN: MainId = 'dusk';
const DEFAULT_MAIN_HUE = 310;
const DEFAULT_CHAT_HUE = 190;

class Theme {
	main = $state<MainId>(DEFAULT_MAIN);
	/** the hand-picked main hue, in use while `main` is `custom` */
	mainHue = $state(DEFAULT_MAIN_HUE);
	chat = $state<ChatId>('match');
	/** the hand-picked chat hue, in use while `chat` is `custom` */
	chatHue = $state(DEFAULT_CHAT_HUE);
	dots = $state<DotStyle>('fine');
	motion = $state<MotionPref>('system');

	constructor() {
		const s = load();
		const main = s.main ?? s.id;
		if (isPalette(main) || isSwatch(main) || main === 'custom') this.main = main;
		if (typeof s.mainHue === 'number' && Number.isFinite(s.mainHue)) this.mainHue = wrap(s.mainHue);
		if (isSwatch(s.chat) || s.chat === 'match' || s.chat === 'custom') this.chat = s.chat;
		if (typeof s.chatHue === 'number' && Number.isFinite(s.chatHue)) this.chatHue = wrap(s.chatHue);
		if (s.dots && DOT_STYLES.includes(s.dots)) this.dots = s.dots;
		if (s.motion === 'reduce' || s.motion === 'system') this.motion = s.motion;
	}

	/** the main colour's hue: a swatch's, the hand-picked one, or a made palette's accent */
	hue = $derived.by(() => {
		const m = this.main;
		if (m === 'custom') return this.mainHue;
		if (isPalette(m)) return +(/oklch\(\s*[\d.]+\s+[\d.]+\s+([\d.]+)/.exec(PALETTES[m].accent)?.[1] ?? 0);
		return SWATCHES.find((s) => s.id === m)?.hue ?? 0;
	});

	/** the palette in use: one as made, or grown from the main colour */
	p = $derived.by((): Palette => {
		const m = this.main;
		if (isPalette(m)) return PALETTES[m];
		return paletteFromHue(this.hue, SWATCHES.find((s) => s.id === m)?.name ?? 'Your colour');
	});

	/** your side of a chat: fill and readable text */
	chatColour = $derived.by(() => {
		const c = this.chat;
		if (c === 'match') return { fill: this.p.accent, ink: this.p.accentInk };
		const h = c === 'custom' ? this.chatHue : (SWATCHES.find((s) => s.id === c)?.hue ?? this.hue);
		return { fill: hueAccent(h), ink: hueInk(h) };
	});

	/** quiz feedback hues, kept apart from the main colour */
	feedback = $derived({ right: apart(this.hue, RIGHT) < 45 ? RIGHT_NEAR_PURPLE : RIGHT, wrong: WRONG });

	/** Takes a hand-picked `#rrggbb` as the custom main or chat colour; false for a grey, which has no hue. */
	pick(which: 'main' | 'chat', hex: string): boolean {
		const h = hexHue(hex);
		if (h === null) return false;
		if (which === 'main') {
			this.mainHue = h;
			this.main = 'custom';
		} else {
			this.chatHue = h;
			this.chat = 'custom';
		}
		this.save();
		return true;
	}

	/** Back to Dusk with the chat matching it. */
	reset() {
		this.main = DEFAULT_MAIN;
		this.mainHue = DEFAULT_MAIN_HUE;
		this.chat = 'match';
		this.chatHue = DEFAULT_CHAT_HUE;
		this.save();
	}

	save() {
		try {
			const { main, mainHue, chat, chatHue, dots, motion } = this;
			localStorage.setItem(KEY, JSON.stringify({ main, mainHue, chat, chatHue, dots, motion }));
		} catch {
			// storage full or disabled: the choice lasts for this tab
		}
	}
}
export const theme = new Theme();

const n = (l: number, cScale = 1, a?: number) =>
	`oklch(${l} ${(theme.p.c * cScale).toFixed(4)} ${theme.p.h}${a === undefined ? '' : ` / ${a}`})`;

/** Canvas-side colours of the current palette. */
export const ink = {
	get accent() {
		return theme.p.accent;
	},
	get accentInk() {
		return theme.p.accentInk;
	},
	get a1() {
		return theme.p.a1;
	},
	get a2() {
		return theme.p.a2;
	},
	get a3() {
		return theme.p.a3;
	},
	get sweep(): string[] {
		return [theme.p.a1, theme.p.a2, theme.p.a3];
	},
	get ink() {
		return n(0.95, 0.6);
	},
	get soft() {
		return n(0.74);
	},
	get faint() {
		return n(0.5);
	},
	get line() {
		return n(0.9, 2, 0.18);
	},
	/** a pane's colour, opaque, for screen-door tiles */
	get pane() {
		return n(0.12);
	},
	get ground() {
		return n(0.07, 0.9);
	},
	/** what overlays darken the window with */
	get scrim() {
		return n(0.05, 0.7);
	},
	get field() {
		return theme.p.field;
	}
};

/** The palette as CSS variables for the `.dx` root. */
export function cssVars(): string {
	const p = theme.p;
	return [
		`--dx-h: ${p.h}`,
		`--dx-c: ${p.c}`,
		`--dx-a1: ${p.a1}`,
		`--dx-a2: ${p.a2}`,
		`--dx-a3: ${p.a3}`,
		`--dx-accent: ${p.accent}`,
		`--dx-accent-ink: ${p.accentInk}`,
		`--dx-chat: ${theme.chatColour.fill}`,
		`--dx-chat-ink: ${theme.chatColour.ink}`,
		`--dx-right-h: ${theme.feedback.right}`,
		`--dx-wrong-h: ${theme.feedback.wrong}`
	].join('; ');
}
