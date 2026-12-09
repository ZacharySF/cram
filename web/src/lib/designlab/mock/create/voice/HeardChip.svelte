<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Pencil from '@lucide/svelte/icons/pencil';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';

	/**
	 * One thing omp heard, as a pill: a tick (on = kept), the faint label, the value and a pencil to fix it.
	 * `editing` turns it into a little field with a caret; `fresh` is the chip still arriving, a dither wash
	 * crossing it; off is a dotted outline.
	 */
	let {
		label,
		value,
		on = true,
		editing = false,
		fresh = false,
		size = 'md'
	}: { label: string; value: string; on?: boolean; editing?: boolean; fresh?: boolean; size?: 'sm' | 'md' | 'lg' } = $props();
</script>

<span class="hc {size}" class:on class:editing class:fresh>
	{#if fresh}<DitherFill ramp="left" from={-0.4} to={0.5} cell={3} colors={[ink.accent]} opacity={0.45} />{/if}
	<span class="tick">{#if on}<Check />{/if}</span>
	{#if label}<span class="lab">{label}</span>{/if}
	<span class="val">{value}{#if editing}<i class="caret"></i>{/if}</span>
	{#if !editing}<span class="pen"><Pencil /></span>{/if}
</span>

<style>
	.hc {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		display: inline-flex;
		align-items: center;
		gap: 8px;
		block-size: 36px;
		padding: 0 12px 0 6px;
		border: 1px dotted var(--dx-line-3);
		border-radius: 999px;
		color: var(--dx-ink-3);
		font: 400 14px / 1 var(--pk-ui);
		white-space: nowrap;
	}
	.hc > :not(canvas) {
		position: relative;
		z-index: 1;
	}
	.sm {
		block-size: 30px;
		gap: 6px;
		padding: 0 10px 0 4px;
		font-size: 13px;
	}
	.lg {
		block-size: 42px;
		gap: 10px;
		padding: 0 16px 0 8px;
		font-size: 15.5px;
	}
	.on {
		border: 1px solid color-mix(in oklch, var(--dx-accent) 50%, transparent);
		background: color-mix(in oklch, var(--dx-accent) 11%, var(--dx-sunk));
		color: var(--dx-ink);
	}
	.editing {
		border-color: var(--dx-accent);
		background: var(--dx-sunk);
		box-shadow: 0 0 0 3px color-mix(in oklch, var(--dx-accent) 22%, transparent);
	}
	.tick {
		display: grid;
		place-items: center;
		inline-size: 24px;
		block-size: 24px;
		flex: none;
		border: 1.5px solid var(--dx-line-3);
		border-radius: 999px;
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
	}
	.val {
		display: inline-flex;
		align-items: center;
		font-weight: 550;
	}
	.caret {
		inline-size: 2px;
		block-size: 1.2em;
		margin-inline-start: 2px;
		background: var(--dx-accent);
	}
	.pen {
		display: grid;
		color: var(--dx-ink-3);
		opacity: 0.7;
	}
	.pen :global(svg) {
		inline-size: 13px;
		block-size: 13px;
	}
</style>
