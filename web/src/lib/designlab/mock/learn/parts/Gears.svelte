<script lang="ts">
	/**
	 * The chain rule's picture, shared by the lab's screens: three meshed gears, $x$ turning $u$ turning $y$, with each gear ratio
	 * over its mesh. `ask` hides the answer (the driven gear $y$ ringed in the accent with a "?"); otherwise a bracket
	 * underneath reads off the product, ×6. `width` in px.
	 */
	let { ask = false, width = 260 }: { ask?: boolean; width?: number } = $props();

	const G = [
		{ id: 'x', cx: 62, r: 46, n: 14 },
		{ id: 'u', cx: 134, r: 30, n: 9 },
		{ id: 'y', cx: 182, r: 20, n: 6 }
	];
	const CY = 78;

	/** a gear outline: `n` trapezoid teeth 5 units deep around radius `r` */
	function gear(cx: number, r: number, n: number, phase: number) {
		const step = (Math.PI * 2) / n;
		const pts: string[] = [];
		for (let i = 0; i < n; i++) {
			const a = phase + i * step;
			for (const [t, rr] of [
				[0, r - 5],
				[0.18, r],
				[0.48, r],
				[0.66, r - 5]
			] as const) {
				const ang = a + t * step;
				pts.push(`${(cx + rr * Math.cos(ang)).toFixed(1)},${(CY + rr * Math.sin(ang)).toFixed(1)}`);
			}
		}
		return `M${pts.join('L')}Z`;
	}
	const paths = G.map((g, i) => gear(g.cx, g.r, g.n, i === 1 ? 0.2 : i === 2 ? 0.45 : 0));
</script>

<svg viewBox="0 0 250 168" width={width} height={(width * 168) / 250} class:ask role="img" aria-label="Gear x turns gear u twice as fast; gear u turns gear y three times as fast">
	<!-- ratios over each mesh -->
	<g class="ratio">
		<text x="106" y="20">×2</text>
		<text x="163" y="38">×3</text>
		<path d="M106 27 L106 58" />
		<path d="M163 45 L163 63" />
	</g>

	{#each G as g, i (g.id)}
		<path class="gear {g.id}" d={paths[i]} />
		<circle class="hub" cx={g.cx} cy={CY} r={g.id === 'x' ? 15 : g.id === 'u' ? 11 : 8.5} />
		<text class="name" x={g.cx} y={CY + 5}>{g.id}</text>
	{/each}

	{#if ask}
		<g class="q">
			<path d="M206 78 L222 78" />
			<text x="236" y="85">?</text>
		</g>
	{:else}
		<g class="sum">
			<path d="M16 138 L16 146 L202 146 L202 138" />
			<text x="109" y="162">×2 · ×3 = ×6</text>
		</g>
	{/if}
</svg>

<style>
	svg {
		display: block;
		overflow: visible;
	}
	.gear {
		fill: var(--dx-sunk);
		stroke: var(--dx-ink-2);
		stroke-width: 1.4;
		stroke-linejoin: round;
	}
	.hub {
		fill: var(--dx-pane-solid);
		stroke: var(--dx-line-3);
		stroke-width: 1;
	}
	.name {
		fill: var(--dx-ink);
		font: italic 500 15px / 1 'KaTeX_Math', 'Times New Roman', serif;
		text-anchor: middle;
	}
	.ratio text,
	.sum text {
		fill: var(--dx-ink-2);
		font: 500 12.5px / 1 var(--dx-mono);
		text-anchor: middle;
	}
	.ratio path,
	.sum path,
	.q path {
		fill: none;
		stroke: var(--dx-line-3);
		stroke-width: 1;
	}
	.sum text {
		fill: var(--dx-ink);
	}
	.ask .gear.y {
		stroke: var(--dx-accent);
		stroke-width: 1.8;
	}
	.q path {
		stroke: var(--dx-accent);
		stroke-dasharray: 2 3;
	}
	.q text {
		fill: var(--dx-accent-ink);
		font: 600 22px / 1 var(--pk-ui, system-ui);
		text-anchor: middle;
	}
</style>
