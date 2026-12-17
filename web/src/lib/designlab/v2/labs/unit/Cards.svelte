<script lang="ts">
	import UnitCards from '#lib/components/unit/UnitCards.svelte';
	import { CARDS, STORE, UNIT } from './data.ts';

	/**
	 * The unit's real cards list (`#cards`), drawn once it first comes into sight: most previews never show it (it sits
	 * under the notes, clipped by the mock), and 24 cards of maths in each of 40 pictures would make the lab slow.
	 */
	let shown = $state(false);
	function watch(el: HTMLElement) {
		const io = new IntersectionObserver(([e]) => {
			if (!e.isIntersecting) return;
			shown = true;
			io.disconnect();
		});
		io.observe(el);
		return () => io.disconnect();
	}
</script>

<div id="cards" class="cards" {@attach watch}>
	{#if shown}<UnitCards store={STORE} unit={UNIT} />{:else}<div style:block-size="{60 + CARDS.length * 46}px"></div>{/if}
</div>

<style>
	.cards {
		min-inline-size: 0;
	}
</style>
