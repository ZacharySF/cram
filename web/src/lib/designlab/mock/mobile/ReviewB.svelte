<script lang="ts">
	import PkButton from '../picked/PkButton.svelte';
	import PkCard from './PkCard.svelte';
	import ReviewTop from './ReviewTop.svelte';

	/**
	 * q41 B: the card on top, the choice at the bottom where the thumb already is. Before the answer one big Show the
	 * answer; after it, Again and Good as two big buttons side by side, each saying when the card comes back.
	 */
	let { revealed = false }: { revealed?: boolean } = $props();
</script>

<div class="screen">
	<ReviewTop />
	<div class="card"><PkCard {revealed} /></div>
	<footer class="thumb" class:two={revealed}>
		{#if revealed}
			<PkButton variant="secondary" wide><span class="two-line"><b>Again</b><small>again soon</small></span></PkButton>
			<PkButton variant="primary" wide><span class="two-line"><b>Good</b><small>back in 3 days</small></span></PkButton>
		{:else}
			<PkButton variant="primary" wide>Show the answer</PkButton>
		{/if}
	</footer>
</div>

<style>
	.screen {
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr) auto;
	}
	.card {
		padding: 6px 14px 0;
	}
	.thumb {
		display: grid;
		gap: 10px;
		padding: 16px 14px 34px;
	}
	.thumb.two {
		grid-template-columns: 1fr 1fr;
	}
	.thumb :global(.btn) {
		block-size: 72px;
		font-size: 18px;
	}
	.two-line {
		display: grid;
		justify-items: center;
		gap: 3px;
	}
	.two-line b {
		font-weight: 600;
		font-size: 19px;
	}
	.two-line small {
		font-size: 12.5px;
		font-weight: 400;
		opacity: 0.7;
	}
</style>
