<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import { CARD } from '../data.ts';
	import { SURE, at10, sweepAt } from './data.ts';
	import PkCard from './PkCard.svelte';
	import ReviewTop from './ReviewTop.svelte';
	import Sure from './Sure.svelte';

	/**
	 * q41 C: after the answer, the 1–10 confidence slider sits at the bottom under the thumb (`sure`, held at 8). On
	 * letting go (`away`) the card slides off to the left, the next one is already in its place, and a quiet line
	 * says what the slide saved.
	 */
	let { step = 'sure' }: { step?: 'sure' | 'away' } = $props();
</script>

<div class="screen">
	<ReviewTop done={step === 'away' ? CARD.done + 1 : CARD.done} />
	<div class="deck">
		{#if step === 'away'}
			<article class="next pk-pane">
				<p class="pk-label">Partial derivatives</p>
				<p class="q">What does ∂f/∂x hold fixed?</p>
			</article>
			<div class="leaving"><PkCard revealed /></div>
		{:else}
			<PkCard revealed />
		{/if}
	</div>
	<footer class="thumb pk-raised">
		{#if step === 'sure'}
			<Sure value={SURE} held />
			<p class="pk-faint let">Let go to move on</p>
		{:else}
			<p class="saved"><span class="ok" style:background={sweepAt(at10(SURE))}><Check /></span><span><b>{SURE} of 10</b> · back in 4 days</span></p>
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
	.deck {
		position: relative;
		padding: 6px 14px 0;
	}
	p {
		margin: 0;
	}
	.next {
		display: grid;
		gap: 12px;
		padding: 22px 20px;
		background: var(--dx-pane-solid);
	}
	.q {
		font: 500 22px / 1.4 var(--pk-ui);
	}
	.leaving {
		position: absolute;
		inset-block-start: 6px;
		inset-inline: 14px;
		translate: -322px 8px;
		rotate: -6deg;
		box-shadow: 0 30px 60px -20px oklch(0 0 0 / 0.8);
	}
	.thumb {
		display: grid;
		gap: 12px;
		padding: 20px 22px 38px;
		border-inline: 0;
		border-block-end: 0;
		border-radius: 16px 16px 0 0;
	}
	.let {
		text-align: center;
		font-size: 13px;
	}
	.saved {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 10px;
		min-block-size: 60px;
		color: var(--dx-ink-2);
		font-size: 15px;
	}
	.saved b {
		color: var(--dx-ink);
		font-weight: 600;
	}
	.ok {
		display: inline-grid;
		place-items: center;
		inline-size: 26px;
		block-size: 26px;
		border-radius: 999px;
		color: var(--dx-ground);
	}
	.ok :global(svg) {
		inline-size: 15px;
		block-size: 15px;
		stroke-width: 3;
	}
</style>
