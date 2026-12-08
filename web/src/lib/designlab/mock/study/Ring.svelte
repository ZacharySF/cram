<script lang="ts">
	import type { Snippet } from 'svelte';

	/**
	 * A thin progress ring: `value` (0–1) of the circle in `tone` over a hairline track, `children` centred inside.
	 * `value = null` draws only a dashed track (nothing yet).
	 */
	let {
		value,
		size = 64,
		stroke = 4,
		tone = 'var(--dx-accent)',
		children
	}: { value: number | null; size?: number; stroke?: number; tone?: string; children?: Snippet } = $props();

	const r = $derived((size - stroke) / 2);
	const c = $derived(2 * Math.PI * r);
</script>

<span class="ring" style:inline-size={`${size}px`} style:block-size={`${size}px`}>
	<svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
		<circle cx={size / 2} cy={size / 2} {r} fill="none" stroke="var(--dx-line-2)" stroke-width={value === null ? 1.5 : stroke} stroke-dasharray={value === null ? '3 5' : undefined} />
		{#if value !== null}
			<circle
				cx={size / 2}
				cy={size / 2}
				{r}
				fill="none"
				stroke={tone}
				stroke-width={stroke}
				stroke-linecap="round"
				stroke-dasharray={`${c * value} ${c}`}
				transform={`rotate(-90 ${size / 2} ${size / 2})`}
			/>
		{/if}
	</svg>
	{#if children}<span class="in">{@render children()}</span>{/if}
</span>

<style>
	.ring {
		position: relative;
		display: inline-grid;
		place-items: center;
		flex: none;
	}
	svg {
		position: absolute;
		inset: 0;
		inline-size: 100%;
		block-size: 100%;
	}
	.in {
		position: relative;
		display: grid;
		justify-items: center;
		text-align: center;
	}
</style>
