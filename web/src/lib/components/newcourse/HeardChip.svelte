<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Pencil from '@lucide/svelte/icons/pencil';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';

	/**
	 * One thing omp heard, as a small square tag: the tick (kept or not), the label in mono, the value, and a pencil to
	 * fix it. Kept, the accent dither rises from its foot; `fresh` is one that just arrived, a dither wash crossing it;
	 * unticked it turns to a dotted outline with the value struck through.
	 */
	let {
		label,
		value,
		on,
		fresh = false,
		size = 'md',
		ontoggle,
		onedit
	}: { label: string; value: string; on: boolean; fresh?: boolean; size?: 'sm' | 'md' | 'lg'; ontoggle: () => void; onedit?: () => void } = $props();
</script>

<span class="hc {size}" class:on>
	{#if fresh}<DitherFill ramp="left" from={-0.4} to={0.5} cell={3} colors={[ink.accent]} opacity={0.45} />{/if}
	<button type="button" class="tick" role="checkbox" aria-checked={on} aria-label={`Keep ${label ? `${label}: ` : ''}${value}`} onclick={ontoggle}>
		{#if on}<Check />{/if}
	</button>
	{#if label}<span class="lab">{label}</span>{/if}
	<span class="val">{value}</span>
	{#if onedit}<button type="button" class="pen" aria-label={`Fix ${label || value}`} onclick={onedit}><Pencil /></button>{/if}
</span>

<style>
	.hc {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		display: inline-flex;
		align-items: center;
		gap: 8px;
		max-inline-size: 100%;
		block-size: 36px;
		padding: 0 6px 0 6px;
		border: 1px dotted var(--dx-line-3);
		border-radius: var(--dx-r-sm);
		color: var(--dx-ink-3);
		font: 400 14px / 1 var(--dx-sans);
		white-space: nowrap;
	}
	.hc > :not(:global(canvas)) {
		position: relative;
		z-index: 1;
	}
	.sm {
		block-size: 30px;
		gap: 6px;
		padding: 0 4px;
		font-size: 13px;
	}
	.lg {
		block-size: 42px;
		gap: 10px;
		padding: 0 8px;
		font-size: 15.5px;
	}
	.on {
		border: 1px solid color-mix(in oklch, var(--dx-accent) 50%, transparent);
		background: var(--dx-sunk);
		color: var(--dx-ink);
	}
	/* kept: the accent dither rising from the foot, low enough that the words stay clear */
	.on::after {
		content: '';
		position: absolute;
		inset: auto 0 0;
		block-size: 9px;
		background: var(--dx-accent);
		mask: var(--dx-dot-on-mask) left bottom / var(--dx-dot-on-size) repeat-x;
		image-rendering: pixelated;
		pointer-events: none;
	}
	button {
		display: grid;
		place-items: center;
		flex: none;
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
		cursor: pointer;
	}
	.tick {
		inline-size: 24px;
		block-size: 24px;
		border: 1.5px solid var(--dx-line-3);
		border-radius: var(--dx-r-sm);
	}
	.sm .tick {
		inline-size: 20px;
		block-size: 20px;
	}
	.lg .tick {
		inline-size: 26px;
		block-size: 26px;
	}
	.on .tick {
		border-color: var(--dx-accent);
		background: var(--dx-accent);
		color: var(--dx-ground);
	}
	.tick :global(svg) {
		inline-size: 62%;
		block-size: 62%;
		stroke-width: 3;
	}
	.lab {
		color: var(--dx-ink-3);
		font: 400 11px / 1 var(--dx-mono);
	}
	.val {
		overflow: hidden;
		text-overflow: ellipsis;
		font-weight: 550;
	}
	.on .val {
		color: var(--dx-ink);
	}
	.hc:not(.on) .val {
		text-decoration: line-through;
		text-decoration-color: var(--dx-line-3);
	}
	.pen {
		inline-size: 26px;
		block-size: 26px;
		border-radius: var(--dx-r-sm);
		color: var(--dx-ink-3);
	}
	.pen:hover {
		color: var(--dx-ink);
		background: var(--dx-line);
	}
	.pen :global(svg) {
		inline-size: 13px;
		block-size: 13px;
	}
	@media (pointer: coarse) {
		.pen,
		.tick {
			min-inline-size: 30px;
			min-block-size: 30px;
		}
	}
</style>
