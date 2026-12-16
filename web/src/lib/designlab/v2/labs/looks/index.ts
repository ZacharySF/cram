// Background & settings: a new background (his friend calls the old one ugly), whether it moves, the logo in the
// theme's colours, and the course settings page without "Time each day".
import type { LabOption, LabSection } from '../../types.ts';
import Home from './Home.svelte';
import Logos from './Logos.svelte';
import Motion from './Motion.svelte';
import Settings from './Settings.svelte';
import type { BackdropKind } from './paint.ts';

const bg = (id: string, name: string, kind: BackdropKind, why: string, extra: Partial<LabOption> = {}): LabOption => ({
	id,
	name,
	why,
	preview: Home,
	props: { kind, switcher: id === 'A' },
	...extra
});

const section: LabSection = {
	id: 'looks',
	title: 'Background & settings',
	blurb: 'The sky behind every page, the logo, and course settings.',
	order: 3,
	questions: [
		{
			id: 'background',
			title: 'Which background?',
			ask: 'Pick the one behind every page; switch theme beside this title.',
			layout: 'full',
			options: [
				bg('A', 'Night sky (now)', 'sky', 'What ships today: sparse stars, faint colour in two corners.'),
				bg('B', 'Dense stars', 'dense', 'Three times the stars, no haze.', { recommended: true }),
				bg('C', 'Milky Way', 'milkyway', 'A faint band of dust and tiny stars across the sky.'),
				bg('D', 'Constellations', 'constellations', 'Real star shapes joined by dotted lines in your colour.'),
				bg('E', 'Star trails', 'trails', 'A long-exposure photo: stars drawn as arcs.'),
				bg('F', 'Rising planet', 'planet', 'A big dithered planet in the corner, lit in your colour.'),
				bg('G', 'Aurora', 'aurora', 'Dithered curtains of light across the top.'),
				bg('H', 'Nebula', 'nebula', 'Soft clouds in your two colours, stars between them.'),
				bg('I', 'Dusk horizon', 'horizon', 'Sky warming toward dark hills at the bottom.'),
				bg('J', 'Plain with grain', 'grain', 'Leaves the star look: just dark with fine grain.'),
				bg('K', 'Glow behind content', 'glow', 'Leaves the star look: plain, one soft glow in the middle.'),
				bg('L', 'Fading grid', 'grid', 'Leaves the star look: graph paper dissolving downward.'),
				bg('M', 'Colour mesh', 'mesh', 'Leaves the star look: four pools of theme colour in coarse dither.')
			]
		},
		{
			id: 'motion',
			title: 'Should it move?',
			ask: 'Pick how the sky behaves while you study.',
			options: [
				{ id: 'A', name: 'Still', why: 'Never moves; nothing to notice.', preview: Motion, props: { mode: 'still' } },
				{ id: 'B', name: 'Slow twinkle', why: 'Stars breathe softly in place.', preview: Motion, props: { mode: 'twinkle' }, recommended: true },
				{ id: 'C', name: 'Drift', why: 'The sky slides slowly sideways, near stars faster.', preview: Motion, props: { mode: 'drift' } },
				{ id: 'D', name: 'Follows the pointer', why: 'Leans a little toward your mouse; try it in Look closer.', preview: Motion, props: { mode: 'pointer' } },
				{ id: 'E', name: 'Shooting star', why: 'Still, with one shooting star every few minutes.', preview: Motion, props: { mode: 'shooting' } }
			]
		},
		{
			id: 'logo',
			title: 'Logo in your theme colours',
			ask: 'Pick how the CRAM mark takes on your theme.',
			options: [
				{ id: 'A', name: 'Keep Dusk', why: 'Same coral mark in every theme, as now.', preview: Logos, props: { treatment: 'ship' } },
				{ id: 'B', name: 'Theme sweep', why: 'The C runs through the theme’s three colours.', preview: Logos, props: { treatment: 'sweep' }, recommended: true },
				{ id: 'C', name: 'Accent and chat', why: 'Solid accent C, dissolving into your chat colour.', preview: Logos, props: { treatment: 'accent' } },
				{ id: 'D', name: 'White, accent tail', why: 'Quiet white C; only the dissolve and dot take the accent.', preview: Logos, props: { treatment: 'ink' } },
				{ id: 'E', name: 'Accent tile', why: 'The rounded tile in your accent, white C on it.', preview: Logos, props: { treatment: 'tile' } }
			]
		},
		{
			id: 'settings',
			title: 'How should course settings be laid out?',
			ask: 'Pick the settings page you find things fastest in.',
			layout: 'full',
			canvas: { width: 1280, height: 800 },
			options: [
				{ id: 'A', name: 'Grouped cards', why: 'Everything on one screen in five cards.', preview: Settings, props: { layout: 'cards' }, recommended: true },
				{ id: 'B', name: 'Left index', why: 'Pick a section on the left; only that one shows.', preview: Settings, props: { layout: 'index' } },
				{ id: 'C', name: 'One column, sticky index', why: 'Scroll one page; the index beside it marks where you are.', preview: Settings, props: { layout: 'sticky' } },
				{ id: 'D', name: 'Tabs', why: 'A tab per section along the top.', preview: Settings, props: { layout: 'tabs' } },
				{ id: 'E', name: 'Folded with summaries', why: 'One line per section says what it’s set to; click to open.', preview: Settings, props: { layout: 'accordion' } }
			]
		}
	]
};
export default section;
