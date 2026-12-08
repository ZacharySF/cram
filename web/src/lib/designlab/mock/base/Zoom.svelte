<script lang="ts">
	import type { Snippet } from 'svelte';

	/**
	 * Draws `children` at their natural size scaled up by `max` (2×), or less when the room is narrower; `scale`
	 * reports the factor used, for a caption.
	 */
	let { max = 2, scale = $bindable(max), children }: { max?: number; scale?: number; children: Snippet } = $props();

	let room = $state(0);
	let w = $state(0);
	let h = $state(0);
	const k = $derived(w && room ? Math.min(max, room / w) : max);
	$effect(() => {
		scale = k;
	});
</script>

<div class="zoom" bind:clientWidth={room} style:block-size={`${h * k}px`}>
	<div class="inner" bind:clientWidth={w} bind:clientHeight={h} style:transform={`scale(${k})`}>
		{@render children()}
	</div>
</div>

<style>
	.zoom {
		position: relative;
		inline-size: 100%;
	}
	.inner {
		position: absolute;
		inset-block-start: 0;
		inset-inline-start: 0;
		inline-size: max-content;
		transform-origin: 0 0;
	}
</style>
