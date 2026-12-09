<script lang="ts">
	import type { Component } from 'svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';

	/** A segmented choice in q3 D's pills: a hairline pill track, the chosen segment inverted with the accent dither. */
	let { options, value, size = 'md' }: { options: { value: string; label: string; icon?: Component }[]; value: string; size?: 'md' | 'lg' } = $props();
</script>

<span class="seg {size}">
	{#each options as o (o.value)}
		<span class="opt" class:on={o.value === value}>
			{#if o.value === value}<DitherFill ramp="up" from={-0.9} to={0.32} cell={3} colors={[ink.accent]} />{/if}
			<span class="in">{#if o.icon}{@const Icon = o.icon}<Icon />{/if}{o.label}</span>
		</span>
	{/each}
</span>

<style>
	.seg {
		display: inline-flex;
		gap: 2px;
		padding: 3px;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		background: var(--dx-sunk);
	}
	.opt {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		display: inline-flex;
		align-items: center;
		block-size: 30px;
		padding: 0 14px;
		border-radius: 999px;
		color: var(--dx-ink-2);
		font: 500 13.5px / 1 var(--pk-ui);
		white-space: nowrap;
	}
	.lg .opt {
		block-size: 38px;
		padding: 0 18px;
		font-size: 14.5px;
	}
	.opt.on {
		background: var(--dx-ink);
		color: var(--dx-ground);
		font-weight: 600;
	}
	.in {
		position: relative;
		z-index: 1;
		display: inline-flex;
		align-items: center;
		gap: 7px;
	}
	.in :global(svg) {
		inline-size: 15px;
		block-size: 15px;
	}
</style>
