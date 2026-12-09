<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import { CARD } from '../data.ts';
	import { sweepGradient } from './data.ts';

	/** The picked review's top row on a phone: leave, a pill progress line in the theme's sweep, and "14 of 38". */
	let { done = CARD.done }: { done?: number } = $props();
</script>

<header class="top">
	<span class="icon"><X /></span>
	<span class="track"><i style:inline-size={`${(done / CARD.total) * 100}%`} style:background={sweepGradient()}></i></span>
	<span class="count">{done} of {CARD.total}</span>
</header>

<style>
	.top {
		display: flex;
		align-items: center;
		gap: 12px;
		min-block-size: 52px;
		padding: 0 18px 0 10px;
	}
	.icon {
		display: inline-grid;
		place-items: center;
		inline-size: 40px;
		block-size: 40px;
		flex: none;
		color: var(--dx-ink-2);
	}
	.icon :global(svg) {
		inline-size: 20px;
		block-size: 20px;
	}
	.track {
		position: relative;
		flex: 1;
		block-size: 6px;
		border-radius: 999px;
		background: var(--dx-line);
		overflow: hidden;
	}
	.track i {
		position: absolute;
		inset-block: 0;
		inset-inline-start: 0;
		border-radius: 999px;
	}
	.count {
		color: var(--dx-ink-3);
		font-size: 13px;
		font-variant-numeric: tabular-nums;
	}
</style>
