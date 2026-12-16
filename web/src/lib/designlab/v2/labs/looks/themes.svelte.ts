/*
 * The themes this section's mocks can be judged in, and which one is showing. One shared choice: the switcher on
 * "Which background?" (ThemeBar.svelte) changes every background and motion preview at once.
 */
import { PALETTES, hueAccent, hueInk, paletteVars, tones, type Palette } from '#lib/dx/palettes.ts';

export type LabTheme = { id: string; name: string; p: Palette; chat: string; chatInk: string };

/** Three of the app's worlds, each with a chat colour a learner might pick beside it. */
export const THEMES: LabTheme[] = [
	{ id: 'dusk', name: 'Dusk', p: PALETTES.dusk, chat: hueAccent(250), chatInk: hueInk(250) },
	{ id: 'tide', name: 'Tide', p: PALETTES.tide, chat: hueAccent(285), chatInk: hueInk(285) },
	{ id: 'ember', name: 'Ember', p: PALETTES.ember, chat: hueAccent(190), chatInk: hueInk(190) }
];

export const look = $state({ theme: 'dusk' });

export const themeOf = (id: string) => THEMES.find((t) => t.id === id) ?? THEMES[0];

/** The theme as `--dx-*` variables for a `.dx` mock root. */
export const themeStyle = (t: LabTheme) => [...paletteVars(t.p), `--dx-chat: ${t.chat}`, `--dx-chat-ink: ${t.chatInk}`].join('; ');

/** The colours a background is painted from, as CSS. */
export type PaintCss = { ground: string; ink: string; accent: string; chat: string; a2: string; a3: string };

export function paintColours(t: LabTheme): PaintCss {
	const n = tones(t.p);
	return { ground: n.ground, ink: n.ink, accent: t.p.accent, chat: t.chat, a2: t.p.a2, a3: t.p.a3 };
}
