<script lang="ts">
	import Head from './Head.svelte';
	import Meter, { type MeterV } from './Meter.svelte';
	import Road from './Road.svelte';
	import { READY } from './data.ts';

	/**
	 * Question 3: the top of the page with the meter as `v`, set apart above the real road; `ring` draws it instead as a
	 * ring round the you stop, filled as far as you are ready.
	 */
	let { v }: { v: MeterV | 'ring' } = $props();
	let picked = $state(-1);
</script>

<div class="page" style:--ready={`${READY}%`} style:--ready-label={`"${READY}% ready"`}>
	{#if v === 'chip'}
		<Head>
			{#snippet end()}<Meter v="chip" card={false} />{/snippet}
		</Head>
	{:else}
		<Head />
	{/if}
	{#if v === 'gauge'}
		<div class="apart"><Meter v="gauge" scale={1.5} /></div>
	{:else if v === 'ring'}
		<p class="dx-label legend"><i class="mini"></i>The ring round you fills as you get ready: {READY}% now</p>
	{:else if v !== 'chip'}
		<Meter {v} />
	{/if}
	<div class="road" class:ring={v === 'ring'}><Road stopSize={52} labelSize={16} bind:picked /></div>
</div>

<style>
	.page {
		display: grid;
		align-content: start;
		gap: 22px;
		box-sizing: border-box;
		block-size: 100%;
		overflow: auto;
		padding: 24px 28px;
		background: var(--dx-pane-solid);
		color: var(--dx-ink);
		font-family: var(--dx-sans);
		font-size: 14px;
	}
	.apart {
		inline-size: 460px;
	}
	.legend {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		margin: 0;
	}
	.mini {
		inline-size: 14px;
		block-size: 14px;
		border-radius: 50%;
		background: conic-gradient(var(--dx-accent) 0 var(--ready), var(--dx-line-3) 0);
		mask: radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 3px));
	}
	/* the meter as a ring round the you stop: filled clockwise to how ready you are, its figure beside it */
	.ring :global(.stop.you) {
		z-index: 1;
	}
	.ring :global(.stop.you .node) {
		position: relative;
		overflow: visible;
	}
	.ring :global(.stop.you .node::after) {
		content: '';
		position: absolute;
		inset: -18px;
		border-radius: 50%;
		background: conic-gradient(var(--dx-accent) 0 var(--ready), var(--dx-line-2) 0);
		mask: radial-gradient(farthest-side, transparent calc(100% - 7px), #000 calc(100% - 7px));
	}
	.ring :global(.stop.you .node::before) {
		content: var(--ready-label);
		position: absolute;
		inset-inline-start: calc(100% + 26px);
		padding: 2px 8px;
		border: 1px solid var(--dx-accent);
		background: var(--dx-pane-solid);
		font-family: var(--dx-mono);
		font-size: 12px;
		white-space: nowrap;
		color: var(--dx-accent-ink);
	}
	.ring :global(.stop.you .me) {
		inset-block-start: -40px;
	}
</style>
