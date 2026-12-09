<script lang="ts">
	import type { Component, Snippet } from 'svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';

	/**
	 * q3 D's pill: secondary is a hairline pill on the sunk fill, quiet has no edge, primary is inverted ink
	 * with CRAM's accent dither inside, rising with `state` (static: the lab stage takes no pointer).
	 */
	let {
		variant = 'secondary',
		state = 'rest',
		size = 'md',
		wide = false,
		icon,
		children
	}: {
		variant?: 'primary' | 'secondary' | 'quiet';
		state?: 'rest' | 'hover' | 'pressed';
		size?: 'sm' | 'md' | 'lg';
		wide?: boolean;
		icon?: Component;
		children: Snippet;
	} = $props();
	const LIFT = { rest: 0, hover: 0.45, pressed: 1 };
</script>

<span class="btn {variant} {size} {state}" class:wide>
	{#if variant === 'primary'}<DitherFill ramp="up" from={-0.9} to={0.32} lift={LIFT[state]} cell={3} colors={[ink.accent]} />{/if}
	<span class="in">
		{#if icon}{@const Icon = icon}<Icon />{/if}
		{@render children()}
	</span>
</span>

<style>
	.btn {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex: none;
		block-size: 32px;
		padding: 0 14px;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		background: var(--dx-sunk);
		color: var(--dx-ink);
		font: 500 13.5px / 1 var(--pk-ui, system-ui);
		white-space: nowrap;
	}
	.sm {
		block-size: 28px;
		padding: 0 12px;
		font-size: 12.5px;
	}
	.lg {
		block-size: 44px;
		padding: 0 22px;
		font-size: 15px;
	}
	.wide {
		inline-size: 100%;
	}
	.in {
		position: relative;
		z-index: 1;
		display: inline-flex;
		align-items: center;
		gap: 7px;
	}
	.in :global(svg) {
		inline-size: 16px;
		block-size: 16px;
	}
	.primary {
		border-color: var(--dx-ink);
		background: var(--dx-ink);
		color: var(--dx-ground);
		font-weight: 600;
	}
	.primary.hover,
	.primary.pressed {
		border-color: var(--dx-accent-ink);
	}
	.quiet {
		border-color: transparent;
		background: transparent;
		color: var(--dx-ink-2);
	}
	.secondary.hover {
		border-color: var(--dx-line-3);
	}
	.quiet.hover {
		background: var(--dx-line);
		color: var(--dx-ink);
	}
</style>
