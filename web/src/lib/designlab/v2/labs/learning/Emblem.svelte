<script lang="ts">
	/** CRAM's dither mark: a square of Bayer dots, dense at the top and thinning down, with an optional glyph over it. */
	let { size = 20, glyph = '', cells = 8 }: { size?: number; glyph?: string; cells?: number } = $props();
	const B = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
	const dots = $derived(
		Array.from({ length: cells * cells }, (_, i) => ({ x: i % cells, y: Math.floor(i / cells) })).filter(
			(d) => B[(d.y % 8) * 8 + (d.x % 8)] / 64 < 1.05 - (d.y + 0.5) / cells
		)
	);
</script>

<span class="em" style:--s={`${size}px`}>
	<svg viewBox={`0 0 ${cells} ${cells}`} shape-rendering="crispEdges" aria-hidden="true">
		{#each dots as d (d.x + d.y * cells)}<rect x={d.x} y={d.y} width="1" height="1" />{/each}
	</svg>
	{#if glyph}<b>{glyph}</b>{/if}
</span>

<style>
	.em {
		position: relative;
		display: inline-grid;
		place-items: center;
		flex: none;
		inline-size: var(--s);
		block-size: var(--s);
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r-sm);
		overflow: hidden;
		background: var(--dx-ground);
	}
	svg {
		position: absolute;
		inset: 0;
		inline-size: 100%;
		block-size: 100%;
		fill: var(--dx-accent);
		opacity: 0.85;
	}
	b {
		position: relative;
		font-family: var(--dx-pixel);
		font-size: calc(var(--s) * 0.42);
		color: var(--dx-ink);
		text-shadow: 0 0 3px var(--dx-ground);
	}
</style>
