<script lang="ts">
	import Mic from '@lucide/svelte/icons/mic';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';

	/**
	 * The big round mic: the picked primary pill made round (ink with CRAM's accent dither rising inside). `live` (or
	 * `held`, pressed under the thumb) lifts the dither and rings it with a halo of round dots in the accent sweep.
	 */
	let { size = 104, state = 'rest' }: { size?: number; state?: 'rest' | 'live' | 'held' } = $props();
	const LIFT = { rest: 0, live: 0.55, held: 1 };
</script>

<span class="mic {state}" style:--s={`${size}px`}>
	{#if state !== 'rest'}<span class="halo" aria-hidden="true"><DitherFill ramp="center" from={-0.1} to={state === 'held' ? 1.1 : 0.85} cell={3} colors={ink.sweep} round /></span>{/if}
	<span class="disc">
		<DitherFill ramp="up" from={-0.9} to={0.4} lift={LIFT[state]} cell={3} colors={[ink.accent]} />
		<span class="ic"><Mic /></span>
	</span>
</span>

<style>
	.mic {
		position: relative;
		display: inline-grid;
		place-items: center;
		inline-size: var(--s);
		block-size: var(--s);
		flex: none;
	}
	.halo {
		position: absolute;
		inset: calc(var(--s) * -0.55);
		border-radius: 999px;
		overflow: hidden;
		mask: radial-gradient(circle closest-side, transparent 52%, #000 64%, transparent 100%);
	}
	.disc {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		display: grid;
		place-items: center;
		inline-size: 100%;
		block-size: 100%;
		border: 1px solid var(--dx-ink);
		border-radius: 999px;
		background: var(--dx-ink);
		color: var(--dx-ground);
		box-shadow: 0 16px 40px -14px oklch(0 0 0 / 0.7);
	}
	.live .disc,
	.held .disc {
		border-color: var(--dx-accent-ink);
	}
	.held .disc {
		transform: scale(0.96);
	}
	.ic {
		position: relative;
		z-index: 1;
		display: grid;
	}
	.ic :global(svg) {
		inline-size: calc(var(--s) * 0.36);
		block-size: calc(var(--s) * 0.36);
		stroke-width: 1.75;
	}
</style>
