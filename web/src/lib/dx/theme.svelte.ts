/**
 * CRAM's palettes (ported from Puppy's dither lab): one source for both sides. CSS reads them as variables set on
 * the `.dx` root (`cssVars`); canvases read `ink`, whose getters follow the chosen palette, so every dithered thing
 * redraws when it changes. The choice, the dot style and reduced motion persist in localStorage.
 */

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

const KEY = 'cram.look';

type Saved = { id?: PaletteId; dots?: DotStyle; motion?: MotionPref };

function load(): Saved {
	try {
		const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(KEY);
		const v: unknown = raw ? JSON.parse(raw) : {};
		return typeof v === 'object' && v !== null ? (v as Saved) : {};
	} catch {
		return {};
	}
}

class Theme {
	id = $state<PaletteId>('dusk');
	dots = $state<DotStyle>('fine');
	motion = $state<MotionPref>('system');

	constructor() {
		const s = load();
		if (s.id && s.id in PALETTES) this.id = s.id;
		if (s.dots && DOT_STYLES.includes(s.dots)) this.dots = s.dots;
		if (s.motion === 'reduce' || s.motion === 'system') this.motion = s.motion;
	}

	get p() {
		return PALETTES[this.id];
	}

	save() {
		try {
			localStorage.setItem(KEY, JSON.stringify({ id: this.id, dots: this.dots, motion: this.motion }));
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
		`--dx-accent-ink: ${p.accentInk}`
	].join('; ');
}
