/* Rika's themes as `--rk-*` tokens for the lab's mocks, copied from kitty!/web/src/lib/themes/catalog.ts
   and themes/kitty/kitty.css. A mock puts `style={rkVars(look)}` on a `.rk` element; rk.css draws from them. */

export type Look = {
	id: string;
	label: string;
	void: string;
	panel: string;
	inset: string;
	raised: string;
	line: string;
	hot: string;
	ink: string;
	mute: string;
	dim: string;
	structure: string;
	accent: string;
	onAccent: string;
	danger: string;
	graph: string[];
	tiles: string[];
	radius: number;
	/** Panel fill opacity, 100 = flat. */
	alpha: number;
	glass: boolean;
	backdrop: 'plain' | 'nebula';
	fontUi: string;
};

const HEROS = '"TeX Gyre Heros", "Helvetica Neue", Helvetica, Arial, sans-serif';
const INTER = '"Inter Variable", -apple-system, "Segoe UI", sans-serif';
const TILES = ['#ff7eb6', '#6cc8ff', '#5ee6a8', '#b18cff', '#ffc15e', '#ff8a65'];

export const LOOKS: Look[] = [
	{
		id: 'black',
		label: 'Black (Rika default)',
		void: '#000000', panel: '#161617', inset: '#0b0b0c', raised: '#1d1d1f', line: '#2c2c2e', hot: '#f5f5f7',
		ink: '#f5f5f7', mute: '#a1a1a6', dim: '#86868b', structure: '#d2d2d7', accent: '#f5f5f7', onAccent: '#000000',
		danger: '#ff6961',
		graph: ['#f5f5f7', '#d2d2d7', '#a1a1a6', '#86868b', '#6e6e73', '#48484a'],
		tiles: TILES, radius: 12, alpha: 100, glass: false, backdrop: 'plain', fontUi: HEROS
	},
	{
		id: 'blossom',
		label: 'Blossom',
		void: '#1a1319', panel: '#33262f', inset: '#1f171d', raised: '#3d2e39', line: '#6e5263', hot: '#f29fb8',
		ink: '#f5e8ee', mute: '#d9bdca', dim: '#cfb3c1', structure: '#b896a8', accent: '#f29fb8', onAccent: '#1a1319',
		danger: '#f7766f',
		graph: ['#f29fb8', '#b9a4ec', '#94c4f0', '#9fd8b8', '#f5b08a', '#ecd77e'],
		tiles: ['#f29fb8', '#b9a4ec', '#94c4f0', '#9fd8b8', '#f5b08a', '#ecd77e'],
		radius: 16, alpha: 56, glass: true, backdrop: 'nebula', fontUi: INTER
	},
	{
		id: 'harness',
		label: 'Harness',
		void: '#141414', panel: '#1c1c1c', inset: '#111111', raised: '#262626', line: '#434343', hot: '#8d8d8d',
		ink: '#e6e6e6', mute: '#b4b4b4', dim: '#8d8d8d', structure: '#deb2c3', accent: '#e4bdcc', onAccent: '#141414',
		danger: '#ee928c',
		graph: ['#deb2c3', '#c9b3e6', '#b3bfe8', '#e8c4d3', '#d6c1ea', '#e6dce1'],
		tiles: TILES, radius: 10, alpha: 100, glass: false, backdrop: 'plain', fontUi: INTER
	}
];

export const lookById = (id: string): Look => LOOKS.find((l) => l.id === id) ?? LOOKS[0];

/** Inline CSS variables for one look; `extra` overrides any of them (e.g. a square option). */
export function rkVars(look: Look, extra: Record<string, string | number> = {}): string {
	const a = look.alpha;
	const fill = (hex: string) => (a >= 100 ? hex : `color-mix(in srgb, ${hex} ${a}%, transparent)`);
	const vars: Record<string, string | number> = {
		'--rk-void': look.void,
		'--rk-panel': fill(look.panel),
		'--rk-panel-solid': look.panel,
		'--rk-inset': look.inset,
		'--rk-raised': fill(look.raised),
		'--rk-line': look.line,
		'--rk-hot': look.hot,
		'--rk-ink': look.ink,
		'--rk-mute': look.mute,
		'--rk-dim': look.dim,
		'--rk-structure': look.structure,
		'--rk-accent': look.accent,
		'--rk-on-accent': look.onAccent,
		'--rk-danger': look.danger,
		'--rk-r-panel': `${look.radius}px`,
		'--rk-blur': look.glass ? 'blur(22px) saturate(150%)' : 'none',
		'--rk-lit': look.glass ? `inset 0 1px 0 color-mix(in srgb, ${look.ink} 12%, transparent)` : 'none',
		'--rk-font-ui': look.fontUi,
		'--rk-backdrop':
			look.backdrop === 'nebula'
				? look.graph
						.slice(0, 4)
						.map((c, i) => `radial-gradient(42% 46% at ${[18, 82, 30, 74][i]}% ${[22, 18, 84, 78][i]}%, color-mix(in srgb, ${c} ${[14, 10, 9, 8][i]}%, transparent), transparent 70%)`)
						.join(', ')
				: `radial-gradient(80% 40% at 50% 0%, color-mix(in srgb, ${look.ink} 4%, transparent), transparent 80%)`
	};
	look.graph.forEach((c, i) => (vars[`--rk-c${i + 1}`] = c));
	look.tiles.forEach((c, i) => (vars[`--rk-tile-${i + 1}`] = c));
	Object.assign(vars, extra);
	return Object.entries(vars)
		.map(([k, v]) => `${k}: ${v}`)
		.join('; ');
}
