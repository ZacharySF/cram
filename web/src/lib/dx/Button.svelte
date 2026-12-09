<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import DitherFill from './DitherFill.svelte';
	import Loader from './Loader.svelte';
	import { ink } from './theme.svelte.ts';

	/**
	 * A pill. Primary (kitty's inverted ink): near-white on the dark ground; the accent dither inside it climbs from
	 * the bottom edge on hover and press, clipped to the pill. Secondary: a hairline pill that gathers a faint dither
	 * on hover. Quiet: text only. Busy shows the dot-matrix loader in place of the icon. One primary per screen.
	 */
	let {
		variant = 'secondary',
		busy = false,
		wide = false,
		size = 'md',
		children,
		icon,
		...rest
	}: HTMLButtonAttributes & {
		variant?: 'primary' | 'secondary' | 'quiet';
		busy?: boolean;
		wide?: boolean;
		size?: 'md' | 'lg';
		icon?: Snippet;
		children: Snippet;
	} = $props();

	let hot = $state(false);
	let pressed = $state(false);
	const lift = $derived(rest.disabled ? 0 : pressed ? 1 : hot ? 0.45 : 0);
</script>

<button
	type="button"
	class="btn {variant} {size}"
	class:wide
	aria-busy={busy || undefined}
	{...rest}
	onpointerenter={() => (hot = true)}
	onpointerleave={() => ((hot = false), (pressed = false))}
	onpointerdown={() => (pressed = true)}
	onpointerup={() => (pressed = false)}
	onfocus={() => (hot = true)}
	onblur={() => (hot = false)}
>
	{#if variant === 'primary'}
		<DitherFill ramp="up" from={-0.9} to={rest.disabled ? -0.4 : 0.32} {lift} cell={3} colors={[ink.accent]} />
	{:else if variant === 'secondary'}
		<DitherFill ramp="up" from={-0.2} to={0.3} {lift} cell={3} colors={[ink.soft]} opacity={hot && !rest.disabled ? 0.55 : 0} />
	{/if}
	<span class="in">
		{#if busy}<Loader kind="breathe" size={12} color={variant === 'primary' ? ink.ground : ink.ink} label="Working" />{:else if icon}{@render icon()}{/if}
		{@render children()}
	</span>
</button>

<style>
	.btn {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex: none;
		min-block-size: var(--dx-tap);
		padding: 0 14px;
		font-family: var(--dx-sans);
		font-size: 13.5px;
		font-weight: 500;
		line-height: 1;
		color: var(--dx-ink);
		background: transparent;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		cursor: pointer;
		overflow: hidden;
		isolation: isolate;
		white-space: nowrap;
		transition: border-color 160ms var(--dx-ease);
	}
	.btn.lg {
		min-block-size: 44px;
		padding: 0 22px;
		font-size: 15px;
	}
	.btn.wide {
		inline-size: 100%;
	}
	.in {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: 7px;
	}
	.in :global(svg) {
		inline-size: 16px;
		block-size: 16px;
	}
	.primary {
		color: var(--dx-ground);
		background: var(--dx-ink);
		border-color: var(--dx-ink);
		font-weight: 600;
	}
	.primary:hover {
		border-color: var(--dx-accent-ink);
	}
	.secondary {
		background: var(--dx-sunk);
	}
	.secondary .in {
		text-shadow: 0 1px 2px oklch(0 0 0 / 0.6);
	}
	.secondary:hover {
		border-color: var(--dx-line-3);
	}
	.quiet {
		border-color: transparent;
		color: var(--dx-ink-2);
	}
	.quiet:hover {
		color: var(--dx-ink);
		background: var(--dx-line);
	}
	.btn:disabled {
		cursor: not-allowed;
		color: var(--dx-ink-3);
		border-color: var(--dx-line);
	}
	.primary:disabled {
		background: var(--dx-line-2);
		color: var(--dx-ink-3);
	}
	.btn[aria-busy='true'] {
		cursor: progress;
	}
</style>
