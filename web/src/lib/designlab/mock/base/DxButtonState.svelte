<script lang="ts">
	import type { Snippet } from 'svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';

	/**
	 * `#lib/dx/Button.svelte` held in its hover or pressed state for the states strip: the lab stage is inert, so the
	 * real button's pointer state never fires. Same markup, dither parameters and styles; only the state is given.
	 */
	let {
		variant,
		state,
		icon,
		children
	}: { variant: 'primary' | 'secondary' | 'quiet'; state: 'hover' | 'pressed'; icon?: Snippet; children: Snippet } = $props();

	const lift = $derived(state === 'pressed' ? 1 : 0.45);
</script>

<span class="btn {variant}">
	{#if variant === 'primary'}
		<DitherFill ramp="up" from={-0.9} to={0.32} {lift} cell={3} colors={[ink.accent]} />
	{:else if variant === 'secondary'}
		<DitherFill ramp="up" from={-0.2} to={0.3} {lift} cell={3} colors={[ink.soft]} opacity={0.55} />
	{/if}
	<span class="in">
		{#if icon}{@render icon()}{/if}
		{@render children()}
	</span>
</span>

<style>
	.btn {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex: none;
		min-block-size: var(--dx-tap);
		padding: 0 14px;
		font-family: var(--dx-mono);
		font-size: 12px;
		font-weight: 500;
		color: var(--dx-ink);
		background: transparent;
		border: 1px solid var(--dx-line-2);
		overflow: hidden;
		isolation: isolate;
		white-space: nowrap;
	}
	.in {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: 8px;
	}
	.in :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}
	.primary {
		color: var(--dx-ground);
		background: var(--dx-ink);
		border-color: var(--dx-accent-ink);
		font-weight: 600;
	}
	.secondary {
		background: var(--dx-sunk);
		border-color: var(--dx-line-3);
	}
	.secondary .in {
		text-shadow: 0 1px 2px oklch(0 0 0 / 0.6);
	}
	.quiet {
		border-color: transparent;
		color: var(--dx-ink);
		background: var(--dx-line);
	}
</style>
