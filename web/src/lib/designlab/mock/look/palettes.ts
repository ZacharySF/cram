import { PALETTES } from '#lib/dx/theme.svelte.ts';

/** A palette in theme.svelte.ts's shape (only what a mock needs). */
export type Pal = { id: string; name: string; about: string; h: number; c: number; a1: string; a2: string; a3: string; accent: string; accentInk: string };

/** Today's three plus two new ones (q44 B), same oklch shape. */
export const ALL_PALETTES: Pal[] = [
	...Object.entries(PALETTES).map(([id, p]) => ({ id, ...p })),
	{ id: 'moss', name: 'Moss', about: 'pine to fern to lichen, on green-black', h: 150, c: 0.012, a1: 'oklch(0.6 0.11 155)', a2: 'oklch(0.78 0.12 130)', a3: 'oklch(0.92 0.08 105)', accent: 'oklch(0.78 0.12 130)', accentInk: 'oklch(0.87 0.09 130)' },
	{ id: 'plum', name: 'Plum', about: 'plum to orchid to lilac, on violet-black', h: 310, c: 0.016, a1: 'oklch(0.58 0.15 345)', a2: 'oklch(0.72 0.13 315)', a3: 'oklch(0.86 0.07 285)', accent: 'oklch(0.72 0.13 315)', accentInk: 'oklch(0.85 0.08 315)' }
];

/** The palette as `--dx-*` inline variables (like cssVars) for one scoped `.dx` element. */
export function palVars(p: Pal): string {
	return `--dx-h: ${p.h}; --dx-c: ${p.c}; --dx-a1: ${p.a1}; --dx-a2: ${p.a2}; --dx-a3: ${p.a3}; --dx-accent: ${p.accent}; --dx-accent-ink: ${p.accentInk}`;
}

/** lab.css's dark formulas with the lightness inverted: paper ground, ink panes and text, accent text darkened. */
export const LIGHT = [
	'--dx-ground: oklch(0.965 calc(var(--dx-c) * 0.9) var(--dx-h))',
	'--dx-pane: oklch(0.995 calc(var(--dx-c) * 0.5) var(--dx-h) / 0.92)',
	'--dx-pane-solid: oklch(0.99 calc(var(--dx-c) * 0.6) var(--dx-h))',
	'--dx-pane-2: oklch(0.985 calc(var(--dx-c) * 0.7) var(--dx-h) / 0.98)',
	'--dx-sunk: oklch(0.94 var(--dx-c) var(--dx-h) / 0.92)',
	'--dx-line: oklch(0.2 calc(var(--dx-c) * 2) var(--dx-h) / 0.1)',
	'--dx-line-2: oklch(0.2 calc(var(--dx-c) * 2) var(--dx-h) / 0.18)',
	'--dx-line-3: oklch(0.2 calc(var(--dx-c) * 2) var(--dx-h) / 0.32)',
	'--dx-ink: oklch(0.18 calc(var(--dx-c) * 2) var(--dx-h))',
	'--dx-ink-2: oklch(0.36 calc(var(--dx-c) * 1.6) var(--dx-h))',
	'--dx-ink-3: oklch(0.52 calc(var(--dx-c) * 1.4) var(--dx-h))',
	'--dx-accent-ink: oklch(from var(--dx-accent) calc(l - 0.17) c h)'
].join('; ');
