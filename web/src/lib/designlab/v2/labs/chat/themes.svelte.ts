/*
 * The looks this section's mocks can be judged in, and which one is showing. One shared choice: the switcher beside
 * each question's title (ThemeBar.svelte) changes every chat preview at once.
 */
import { PALETTES, hueAccent, hueInk, paletteVars, tones, type Palette } from '#lib/dx/palettes.ts';

export type LabTheme = { id: string; name: string; p: Palette; chat: string; chatInk: string };

/** Three of the app's worlds, each with a chat colour a learner might pick beside it. */
export const THEMES: LabTheme[] = [
	{ id: 'dusk', name: 'Dusk', p: PALETTES.dusk, chat: hueAccent(300), chatInk: hueInk(300) },
	{ id: 'tide', name: 'Tide', p: PALETTES.tide, chat: hueAccent(285), chatInk: hueInk(285) },
	{ id: 'ember', name: 'Ember', p: PALETTES.ember, chat: hueAccent(190), chatInk: hueInk(190) }
];

export const look = $state({ theme: 'dusk' });

export const themeOf = (id: string) => THEMES.find((t) => t.id === id) ?? THEMES[0];

/** The theme as `--dx-*` variables for a `.dx` mock root. */
export const themeStyle = (t: LabTheme) => [...paletteVars(t.p), `--dx-chat: ${t.chat}`, `--dx-chat-ink: ${t.chatInk}`].join('; ');

/** The colours the sky is painted from, as CSS. */
export function skyColours(t: LabTheme) {
	const n = tones(t.p);
	return { ground: n.ground, ink: n.ink, accent: t.p.accent, chat: t.chat };
}
