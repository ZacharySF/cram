<script lang="ts">
	import type { Snippet } from 'svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';

	/**
	 * A ring that fills clockwise from the top to `value` (0–1): CRAM's dither in `tone` (the accent by default) over a
	 * hairline track, `children` centred inside.
	 */
	let { value, size = 160, thick = 14, tone, children }: { value: number; size?: number; thick?: number; tone?: string; children?: Snippet } = $props();

	const turn = $derived(Math.max(0, Math.min(1, value)));
	const mask = $derived(
		`radial-gradient(closest-side, transparent calc(100% - ${thick}px), #000 calc(100% - ${thick - 0.5}px)), conic-gradient(#000 ${turn}turn, transparent 0)`
	);
</script>

<span class="ring" style:inline-size={`${size}px`} style:block-size={`${size}px`} style:--thick={`${thick}px`}>
	<span class="track"></span>
	<span class="fill" style:mask-image={mask}><DitherFill ramp="flat" from={0} to={0.7} cell={2} colors={tone ? [tone] : undefined} /></span>
	{#if children}<span class="mid">{@render children()}</span>{/if}
</span>

<style>
	.ring {
		position: relative;
		display: inline-grid;
		place-items: center;
		flex: none;
	}
	.track {
		position: absolute;
		inset: 0;
		border-radius: 999px;
		border: var(--thick) solid var(--dx-line);
	}
	.fill {
		position: absolute;
		inset: 0;
		border-radius: 999px;
		mask-composite: intersect;
	}
	.mid {
		position: relative;
		display: grid;
		justify-items: center;
		text-align: center;
	}
</style>
