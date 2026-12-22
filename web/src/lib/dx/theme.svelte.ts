/**
 * CRAM's look, chosen (the palettes themselves are data in palettes.ts): one source for both sides. CSS reads it as
 * variables set on the `.dx` root (`cssVars`); canvases read `ink`, whose getters follow the palette in use, so every
 * dithered thing redraws when it changes. The world is one of Dusk, Ember, Tide, Moss, Plum and Cherry (grounds,
 * hairlines, the sweep, the field); the accent is the world's own or a colour the learner picks (a swatch or any hue),
 * and it only ever shows through the dither and the accent ink. Inside a course with a look of its own, that palette
 * (accent and all) stands in for the app's until you leave (`theme.course`). The chat colour tints your side of a chat.
 * All of it but the course's look, the dot style, reduced motion, how wide unit pages read, where their parts sit, how
 * see-through panes are and how blurred the sky behind them, and the Cat tutor easter egg (whose rainbow turns the
 * accent round the hue wheel) persist in localStorage.
 */

import { getContext, setContext } from 'svelte';
import { MediaQuery } from 'svelte/reactivity';
import type { PaletteId } from '../api/bindings.ts';
import { hexHue } from './colour.ts';
import { levelTile, rampTile } from './dither.ts';
import { readGlass, transparencyNow } from './glass.ts';
import { pageWidth, partsPlace, type PageWidth, type PartsPlace } from './width.ts';
import { PALETTES, SWATCHES, hueAccent, hueInk, hueOf, isPalette, markColours, neutral, paletteVars, resolvePalette, tones, wrap, type Palette, type SwatchId } from './palettes.ts';

/**
 * How a dithered fill draws its dots. `anchor`: every dot a fixed share of its cell (a visible mesh). `fine` (the
 * default): gapless dots; Bayer in big fields, blue noise at one device pixel in controls so short ramps stay smooth.
 */
export type DotStyle = 'anchor' | 'fine';
export const DOT_STYLES: readonly DotStyle[] = ['anchor', 'fine'];

/** `system` follows the OS setting; `reduce` makes every dissolve instant regardless. */
export type MotionPref = 'system' | 'reduce';

/** The accent: the world's own (`world`), a swatch, or `custom` (the hue in `theme.accentHue`). */
export type AccentId = 'world' | SwatchId | 'custom';
/** Your side of a chat: `match` (the accent), a swatch, or `custom` (the hue in `theme.chatHue`). */
export type ChatId = 'match' | SwatchId | 'custom';

const isSwatch = (v: unknown): v is SwatchId => SWATCHES.some((s) => s.id === v);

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
	width?: unknown;
	parts?: unknown;
	transparency?: unknown;
	blur?: unknown;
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
/** the system asks for less transparency: panes are solid until a transparency is chosen here */
const systemLess = new MediaQuery('(prefers-reduced-transparency: reduce)');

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
	/** how wide a unit page reads: the whole room, or a centred readable column */
	width = $state<PageWidth>('wide');
	/** where a unit page lists its parts: a bar on top of the notes, or down the margin on their left */
	parts = $state<PartsPlace>('top');
	/** how see-through panes are over the sky (glass.ts), chosen here; null follows the system */
	transparency = $state<number | null>(null);
	/** how much the sky behind panes is blurred, in CSS pixels */
	blur = $state(0);
	/** the transparency in use: the one chosen here or the system's */
	transparencyInUse = $derived(transparencyNow(this.transparency, systemLess.current));
	/** the Cat tutor easter egg is on: the accent turns through the rainbow and tutors are a cat at a whiteboard */
	cat = $state(false);
	/** the egg was found once: from then on it has a switch in Look and the palette */
	catFound = $state(false);
	/** the rainbow's hue while the cat is on: turned by `spinRainbow`, still under reduced motion */
	catHue = $state(0);
	/** the open course's own look, standing in for the world and the accent while you're in it; never saved here */
	course = $state<PaletteId | null>(null);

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
		this.width = pageWidth(s.width);
		this.parts = partsPlace(s.parts);
		({ transparency: this.transparency, blur: this.blur } = readGlass(s));
		this.cat = s.cat === true;
		this.catFound = s.catFound === true || this.cat;
		if (this.cat) this.catHue = this.hue;
	}

	/** the app's accent hue: a swatch's, the hand-picked one, or the world's own */
	appHue = $derived.by(() => {
		const a = this.accent;
		if (a === 'custom') return this.accentHue;
		if (a === 'world') return hueOf(PALETTES[this.world].accent);
		return SWATCHES.find((s) => s.id === a)?.hue ?? 0;
	});
	/** the accent's hue in use: the open course's look's own, or the app's */
	hue = $derived(this.course ? hueOf(PALETTES[this.course].accent) : this.appHue);
	/** a hand-picked accent is in use (not a palette's own) */
	ownAccent = $derived(this.course === null && this.accent !== 'world');

	/** what the world and accent choices say: no course's look, or the open one's */
	#resolve = (course: PaletteId | null) => resolvePalette({ world: this.world, accentHue: this.accent === 'world' ? null : this.appHue, course });
	/** the app's palette: the world with its accent swapped for the chosen one, whatever course is open */
	app = $derived(this.#resolve(null));
	/** the palette in use: the open course's look, or the app's */
	p = $derived(this.#resolve(this.course));
	/** its neutrals as colours, for canvases */
	neutrals = $derived(tones(this.p));

	/** your side of a chat: fill and readable text */
	chatColour = $derived.by(() => {
		const c = this.chat;
		if (c === 'match') return { fill: ink.accent, ink: ink.accentInk };
		const h = c === 'custom' ? this.chatHue : (SWATCHES.find((s) => s.id === c)?.hue ?? this.hue);
		return { fill: hueAccent(h), ink: hueInk(h) };
	});
	/** the chat colour for what is painted once (the sky, the logo): the palette's own accent when matching, never the Cat tutor's rainbow */
	chatStill = $derived(this.chat === 'match' ? this.p.accent : this.chatColour.fill);
	/** the logo mark's colours (Logo.svelte and the favicon): the main colour dissolving into the chat colour */
	mark = $derived(markColours(this.p, this.chatStill));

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
			const { world, accent, accentHue, chat, chatHue, dots, motion, width, parts, transparency, blur, cat, catFound } = this;
			localStorage.setItem(KEY, JSON.stringify({ world, accent, accentHue, chat, chatHue, dots, motion, width, parts, transparency, blur, cat, catFound }));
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

/** Canvas-side colours of the palette in use; the accent turns through the rainbow while the Cat tutor is on. */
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
		return theme.neutrals.ink;
	},
	get soft() {
		return theme.neutrals.soft;
	},
	get faint() {
		return theme.neutrals.faint;
	},
	get line() {
		return theme.neutrals.line;
	},
	/** a pane's colour, opaque, for screen-door tiles */
	get pane() {
		return theme.neutrals.pane;
	},
	get ground() {
		return theme.neutrals.ground;
	},
	/** what overlays darken the window with */
	get scrim() {
		return theme.neutrals.scrim;
	},
	get field() {
		return theme.p.field;
	}
};

const LOOK = Symbol('cram.look');

/**
 * Gives a component's insides a palette of their own (a course's pane on Home, in its course's look); null follows
 * the app. The scoped `.dx` element's CSS comes from `lookVars`; canvases inside find the accent with `accentHere`.
 */
export function provideLook(look: () => PaletteId | null) {
	setContext(LOOK, look);
}

/** The accent a canvas fills with: its `provideLook` palette's own, else `ink.accent`. Call while a component starts. */
export function accentHere(): () => string {
	const look = getContext<(() => PaletteId | null) | undefined>(LOOK);
	return () => {
		const id = look?.();
		return id ? PALETTES[id].accent : ink.accent;
	};
}

/**
 * The dither tiles behind `.dx-dith` and the controls' hover and selected states: a faint ink ramp for hover, a mask
 * for the current one (both rising from the foot; the accent shows through it as a plain colour, so a changing accent
 * never swaps an image and nothing flickers), and flat faint ink for small square controls.
 */
function ditherVars(p: Palette): string[] {
	const hover = rampTile(36, 0.34, neutral(p, 0.74, 1, 0.55));
	const on = rampTile(36, 0.5, '#fff');
	const flat = levelTile(5, 2, neutral(p, 0.74, 1, 0.5));
	return [
		`--dx-dot-hover: url(${hover.url})`,
		`--dx-dot-hover-size: ${hover.w}px ${hover.h}px`,
		`--dx-dot-on-mask: url(${on.url})`,
		`--dx-dot-on-size: ${on.w}px ${on.h}px`,
		`--dx-dot-hover-flat: url(${flat.url})`,
		`--dx-dot-flat-size: ${flat.css}px ${flat.css}px`
	];
}

/** The palette in use as CSS variables for the `.dx` root. */
export function cssVars(): string {
	return [
		...paletteVars(theme.p, ink.accent, ink.accentInk),
		`--dx-chat: ${theme.chatColour.fill}`,
		`--dx-chat-ink: ${theme.chatColour.ink}`,
		...ditherVars(theme.p)
	].join('; ');
}

/** One palette as CSS variables for a scoped `.dx` element inside the root (a preview, a course's pane). */
export function lookVars(p: Palette): string {
	return [...paletteVars(p), ...ditherVars(p)].join('; ');
}
