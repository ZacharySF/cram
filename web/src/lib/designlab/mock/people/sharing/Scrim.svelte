<script lang="ts">
	import { levelTile } from '#lib/dx/dither.ts';
	import { ink } from '#lib/dx/theme.svelte.ts';

	/** `#lib/dx/Sheet.svelte`'s dithered scrim, filling the mock stage instead of the window. */
	const tile = $derived(levelTile(20, 2, ink.scrim));
</script>

<div class="scrim dx-scrim" style:--scrim-tile={`url(${tile.url})`} style:--scrim-size={`${tile.css}px`}></div>

<style>
	.scrim {
		position: absolute;
		inset: 0;
		z-index: 5;
	}
</style>
