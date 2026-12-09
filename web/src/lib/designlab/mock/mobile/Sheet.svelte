<script lang="ts">
	import type { Snippet } from 'svelte';
	import Scrim from '../people/sharing/Scrim.svelte';

	/**
	 * A phone bottom sheet: the raised pane with 16px top corners and a grab handle, `height` tall from the bottom
	 * edge (over the home indicator's safe area). `scrim` dims what is under it with CRAM's dithered scrim.
	 */
	let { height, scrim = true, children }: { height: string; scrim?: boolean; children: Snippet } = $props();
</script>

{#if scrim}<Scrim />{/if}
<section class="sheet pk-raised" style:block-size={height}>
	<i class="grab"></i>
	<div class="body">{@render children()}</div>
</section>

<style>
	.sheet {
		position: absolute;
		inset-inline: 0;
		inset-block-end: 0;
		z-index: 6;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		padding-block-end: 30px;
		border-block-end: 0;
		border-inline: 0;
		border-radius: 16px 16px 0 0;
		box-shadow: 0 -18px 48px -12px oklch(0 0 0 / 0.6);
	}
	.grab {
		justify-self: center;
		inline-size: 40px;
		block-size: 5px;
		margin-block: 8px 4px;
		border-radius: 3px;
		background: var(--dx-line-3);
	}
	.body {
		position: relative;
		min-block-size: 0;
		display: grid;
	}
</style>
