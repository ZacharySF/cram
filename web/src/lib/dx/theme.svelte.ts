/**
 * CRAM's palettes (ported from Puppy's dither lab): one source for both sides. CSS reads them as variables set on
 * the `.dx` root (`cssVars`); canvases read `ink`, whose getters follow the chosen palette, so every dithered thing
 * redraws when it changes. The world is one of Dusk, Ember and Tide (grounds, hairlines, the sweep); the accent is the
 * world's own or a colour the learner picks (a swatch or any hue), and it only ever shows through the dither and the
 * accent ink. The chat colour tints your side of a chat. All of it, the dot style, reduced motion and the Cat tutor
 * easter egg (whose rainbow turns the accent round the hue wheel) persist in localStorage.
 */

import { hexHue } from './colour.ts';
import { levelTile, rampTile } from './dither.ts';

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
export const PALETTE_IDS = Object.keys(PALETTES) as PaletteId[];

/**
 * How a dithered fill draws its dots. `anchor`: every dot a fixed share of its cell (a visible mesh). `fine` (the
 * default): gapless dots; Bayer in big fields, blue noise at one device pixel in controls so short ramps stay smooth.
 */
export type DotStyle = 'anchor' | 'fine';
export const DOT_STYLES: readonly DotStyle[] = ['anchor', 'fine'];

/** `system` follows the OS setting; `reduce` makes every dissolve instant regardless. */
export type MotionPref = 'system' | 'reduce';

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

/** The accent: the world's own (`world`), a swatch, or `custom` (the hue in `theme.accentHue`). */
export type AccentId = 'world' | SwatchId | 'custom';
/** Your side of a chat: `match` (the accent), a swatch, or `custom` (the hue in `theme.chatHue`). */
export type ChatId = 'match' | SwatchId | 'custom';

const isPalette = (v: unknown): v is PaletteId => typeof v === 'string' && v in PALETTES;
const isSwatch = (v: unknown): v is SwatchId => SWATCHES.some((s) => s.id === v);
const wrap = (h: number) => Math.round((((h % 360) + 360) % 360) * 10) / 10;

/** The colour at a hue as an accent fill and as readable text. */
export const hueAccent = (h: number) => `oklch(0.72 0.15 ${wrap(h)})`;
const hueInk = (h: number) => `oklch(0.85 0.09 ${wrap(h + 8)})`;
const hueOf = (oklch: string) => +(/oklch\(\s*[\d.]+\s+[\d.]+\s+([\d.]+)/.exec(oklch)?.[1] ?? 0);

/** Least distance between two hues, in degrees. */
const apart = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

/** Quiz feedback hues: right is purple and wrong orange, unless the accent is purple too; then right is green. */
const RIGHT = 300;
const RIGHT_NEAR_PURPLE = 150;
const WRONG = 55;

const KEY = 'cram.look';

/**
 * What is saved. Earlier versions kept `id` (a palette), then `main` (a palette, a swatch or `custom`, which grew a
 * whole palette from one hue) with `mainHue`; both are read into the world and the accent.
 */
type Saved = {
	world?: unknown;
	accent?: unknown;
	accentHue?: unknown;
	main?: unknown;
	mainHue?: unknown;
	chat?: unknown;
	chatHue?: unknown;
	id?: unknown;
	dots?: DotStyle;
	motion?: MotionPref;
	cat?: unknown;
	catFound?: unknown;
};

function load(): Saved {
	try {
		const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(KEY);
		const v: unknown = raw ? JSON.parse(raw) : {};
		return typeof v === 'object' && v !== null ? (v as Saved) : {};
	} catch {
		return {};
	}
}

const DEFAULT_WORLD: PaletteId = 'dusk';
const DEFAULT_ACCENT_HUE = 310;
const DEFAULT_CHAT_HUE = 190;
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

class Theme {
	world = $state<PaletteId>(DEFAULT_WORLD);
	accent = $state<AccentId>('world');
	/** the hand-picked accent hue, in use while `accent` is `custom` */
	accentHue = $state(DEFAULT_ACCENT_HUE);
	chat = $state<ChatId>('match');
	/** the hand-picked chat hue, in use while `chat` is `custom` */
	chatHue = $state(DEFAULT_CHAT_HUE);
	dots = $state<DotStyle>('fine');
	motion = $state<MotionPref>('system');
	/** the Cat tutor easter egg is on: the accent turns through the rainbow and tutors are a cat at a whiteboard */
	cat = $state(false);
	/** the egg was found once: from then on it has a switch in Look and the palette */
	catFound = $state(false);
	/** the rainbow's hue while the cat is on: turned by `spinRainbow`, still under reduced motion */
	catHue = $state(0);

	constructor() {
		const s = load();
		const world = s.world ?? s.main ?? s.id;
		if (isPalette(world)) this.world = world;
		// a swatch or custom colour saved as `main` is an accent now, on Dusk
		const accent = s.accent ?? (isPalette(s.main) ? undefined : s.main);
		if (accent === 'world' || accent === 'custom' || isSwatch(accent)) this.accent = accent;
		const hue = s.accentHue ?? s.mainHue;
		if (finite(hue)) this.accentHue = wrap(hue);
		if (isSwatch(s.chat) || s.chat === 'match' || s.chat === 'custom') this.chat = s.chat;
		if (finite(s.chatHue)) this.chatHue = wrap(s.chatHue);
		if (s.dots && DOT_STYLES.includes(s.dots)) this.dots = s.dots;
		if (s.motion === 'reduce' || s.motion === 'system') this.motion = s.motion;
		this.cat = s.cat === true;
		this.catFound = s.catFound === true || this.cat;
		if (this.cat) this.catHue = this.hue;
	}

	/** the accent's hue: a swatch's, the hand-picked one, or the world's own */
	hue = $derived.by(() => {
		const a = this.accent;
		if (a === 'custom') return this.accentHue;
		if (a === 'world') return hueOf(PALETTES[this.world].accent);
		return SWATCHES.find((s) => s.id === a)?.hue ?? 0;
	});

	/** the palette in use: the world, its accent swapped for the chosen one */
	p = $derived.by((): Palette => {
		const w = PALETTES[this.world];
		if (this.accent === 'world') return w;
		return { ...w, accent: hueAccent(this.hue), accentInk: hueInk(this.hue) };
	});

	/** your side of a chat: fill and readable text */
	chatColour = $derived.by(() => {
		const c = this.chat;
		if (c === 'match') return { fill: ink.accent, ink: ink.accentInk };
		const h = c === 'custom' ? this.chatHue : (SWATCHES.find((s) => s.id === c)?.hue ?? this.hue);
		return { fill: hueAccent(h), ink: hueInk(h) };
	});

	/** quiz feedback hues, kept apart from the accent */
	feedback = $derived({ right: apart(this.hue, RIGHT) < 45 ? RIGHT_NEAR_PURPLE : RIGHT, wrong: WRONG });

	/** Takes a hand-picked `#rrggbb` as the custom accent or chat colour; false for a grey, which has no hue. */
	pick(which: 'accent' | 'chat', hex: string): boolean {
		const h = hexHue(hex);
		if (h === null) return false;
		if (which === 'accent') {
			this.accentHue = h;
			this.accent = 'custom';
		} else {
			this.chatHue = h;
			this.chat = 'custom';
		}
		this.save();
		return true;
	}

	/** Back to Dusk with its own accent and the chat matching it. */
	reset() {
		this.world = DEFAULT_WORLD;
		this.accent = 'world';
		this.accentHue = DEFAULT_ACCENT_HUE;
		this.chat = 'match';
		this.chatHue = DEFAULT_CHAT_HUE;
		this.save();
	}

	/** Turns the Cat tutor on or off; the rainbow starts from the accent it replaces. */
	setCat(on: boolean) {
		this.cat = on;
		if (on) {
			this.catFound = true;
			this.catHue = this.hue;
		}
		this.save();
	}

	save() {
		try {
			const { world, accent, accentHue, chat, chatHue, dots, motion, cat, catFound } = this;
			localStorage.setItem(KEY, JSON.stringify({ world, accent, accentHue, chat, chatHue, dots, motion, cat, catFound }));
		} catch {
			// storage full or disabled: the choice lasts for this tab
		}
	}
}
export const theme = new Theme();

/** The rainbow: once round the hue wheel in 150 steps of a fifteenth of a second (ten seconds). */
const RAINBOW_STEPS = 150;
const RAINBOW_FPS = 15;
/** how long the rainbow holds after the last wheel turn or drag */
const RAINBOW_HOLD_MS = 400;

/**
 * Turns the Cat tutor's rainbow: the accent's hue goes round the wheel every ten seconds, a step 15 times a second.
 * Only the accent's CSS variables and the canvases that paint in it follow; the map's baked glows keep the chosen
 * accent. A step restyles the whole page (the accent lives on the root), so the rainbow holds its breath while a
 * pointer is down or the wheel turns: panning, zooming, dragging and scrolling never wait on it. Returns the stop.
 */
export function spinRainbow(): () => void {
	let step = Math.round((theme.catHue / 360) * RAINBOW_STEPS);
	let down = false;
	let until = 0;
	const hold = () => (until = performance.now() + RAINBOW_HOLD_MS);
	const press = () => (down = true);
	const release = () => {
		down = false;
		hold();
	};
	const opts = { capture: true, passive: true };
	addEventListener('pointerdown', press, opts);
	addEventListener('pointerup', release, opts);
	addEventListener('pointercancel', release, opts);
	addEventListener('wheel', hold, opts);
	addEventListener('blur', release);
	const id = setInterval(() => {
		if (down || performance.now() < until) return;
		step = (step + 1) % RAINBOW_STEPS;
		theme.catHue = (step * 360) / RAINBOW_STEPS;
	}, 1000 / RAINBOW_FPS);
	return () => {
		clearInterval(id);
		removeEventListener('pointerdown', press, opts);
		removeEventListener('pointerup', release, opts);
		removeEventListener('pointercancel', release, opts);
		removeEventListener('wheel', hold, opts);
		removeEventListener('blur', release);
	};
}

const n = (l: number, cScale = 1, a?: number) =>
	`oklch(${l} ${(theme.p.c * cScale).toFixed(4)} ${theme.p.h}${a === undefined ? '' : ` / ${a}`})`;

/** Canvas-side colours of the current palette; the accent turns through the rainbow while the Cat tutor is on. */
export const ink = {
	get accent() {
		return theme.cat ? hueAccent(theme.catHue) : theme.p.accent;
	},
	get accentInk() {
		return theme.cat ? hueInk(theme.catHue) : theme.p.accentInk;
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

/**
 * The dither tiles behind `.dx-dith` and the controls' hover and selected states: a faint ink ramp for hover, a mask
 * for the current one (both rising from the foot; the accent shows through it as a plain colour, so a changing accent
 * never swaps an image and nothing flickers), and flat faint ink for small square controls.
 */
function ditherVars(): string[] {
	const hover = rampTile(36, 0.34, n(0.74, 1, 0.55));
	const on = rampTile(36, 0.5, '#fff');
	const flat = levelTile(5, 2, n(0.74, 1, 0.5));
	return [
		`--dx-dot-hover: url(${hover.url})`,
		`--dx-dot-hover-size: ${hover.w}px ${hover.h}px`,
		`--dx-dot-on-mask: url(${on.url})`,
		`--dx-dot-on-size: ${on.w}px ${on.h}px`,
		`--dx-dot-hover-flat: url(${flat.url})`,
		`--dx-dot-flat-size: ${flat.css}px ${flat.css}px`
	];
}

/** The palette as CSS variables for the `.dx` root. */
export function cssVars(): string {
	const p = theme.p;
	return [
		`--dx-h: ${p.h}`,
		`--dx-c: ${p.c}`,
		`--dx-a1: ${p.a1}`,
		`--dx-a2: ${p.a2}`,
		`--dx-a3: ${p.a3}`,
		`--dx-accent: ${ink.accent}`,
		`--dx-accent-ink: ${ink.accentInk}`,
		`--dx-chat: ${theme.chatColour.fill}`,
		`--dx-chat-ink: ${theme.chatColour.ink}`,
		`--dx-right-h: ${theme.feedback.right}`,
		`--dx-wrong-h: ${theme.feedback.wrong}`,
		...ditherVars()
	].join('; ');
}
