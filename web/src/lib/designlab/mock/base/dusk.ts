import { PALETTES } from '#lib/dx/theme.svelte.ts';

/* q1 C: Rika's structure (flat opaque panels, 12px corners, a soft top-centre glow) in CRAM's Dusk hues. The
   neutrals follow lab.css's formulas at Dusk's hue and chroma; the glow is Dusk's evening-sky end, where today the
   dithered field would be. Passed as `extra` over the Black look. */
const p = PALETTES.dusk;
const n = (l: number, scale = 1, a?: number) => `oklch(${l} ${(p.c * scale).toFixed(4)} ${p.h}${a === undefined ? '' : ` / ${a}`})`;

export const DUSK_EXTRA: Record<string, string> = {
	'--rk-void': n(0.07, 0.9),
	'--rk-panel': n(0.135, 1.1),
	'--rk-panel-solid': n(0.135, 1.1),
	'--rk-inset': n(0.09),
	'--rk-raised': n(0.155, 1.15),
	'--rk-line': n(0.9, 2, 0.32),
	'--rk-hot': n(0.68, 1.2),
	'--rk-ink': n(0.95, 0.6),
	'--rk-mute': n(0.82),
	'--rk-dim': n(0.68, 1.2),
	'--rk-structure': n(0.82),
	'--rk-accent': p.accent,
	'--rk-on-accent': n(0.07, 0.9),
	'--rk-c1': p.a1,
	'--rk-c2': p.a2,
	'--rk-c3': p.a3,
	'--rk-r-panel': '12px',
	'--rk-blur': 'none',
	'--rk-lit': 'none',
	'--rk-backdrop': `radial-gradient(80% 40% at 50% 0%, color-mix(in oklch, ${p.a3} 9%, transparent), transparent 80%)`
};
