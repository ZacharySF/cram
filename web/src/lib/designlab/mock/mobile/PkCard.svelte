<script lang="ts">
	import type { Snippet } from 'svelte';
	import { CARD } from '../data.ts';

	/**
	 * The review card in the picked look: today's square pane with the unit, the question large, and once `revealed`
	 * the answer and why under a hairline. `children` sits at the card's foot (a hint). `fill` stretches it to its
	 * parent's height with the question centred.
	 */
	let { revealed = false, fill = false, children }: { revealed?: boolean; fill?: boolean; children?: Snippet } = $props();
</script>

<article class="card pk-pane" class:fill>
	<div class="main">
		<p class="pk-label">{CARD.unit}</p>
		<p class="front">{CARD.front}</p>
		{#if revealed}
			<div class="back">
				<p class="answer">{CARD.back}</p>
				<p class="why pk-soft">{CARD.why}</p>
			</div>
		{/if}
	</div>
	{#if children}<div class="foot">{@render children()}</div>{/if}
</article>

<style>
	.card {
		display: grid;
		grid-template-rows: auto auto;
		gap: 18px;
		padding: 22px 20px 20px;
		background: var(--dx-pane-solid);
	}
	.card.fill {
		block-size: 100%;
		grid-template-rows: minmax(0, 1fr) auto;
	}
	.fill .main {
		align-content: center;
	}
	.main {
		display: grid;
		align-content: start;
		gap: 12px;
	}
	p {
		margin: 0;
	}
	.front {
		font: 500 22px / 1.4 var(--pk-ui);
		letter-spacing: -0.01em;
	}
	.back {
		display: grid;
		gap: 12px;
		margin-block-start: 10px;
		padding-block-start: 18px;
		border-block-start: 1px solid var(--dx-line-2);
	}
	.answer {
		font: 500 19px / 1.45 var(--pk-ui);
		color: var(--dx-ink);
	}
	.why {
		font-size: 15px;
		line-height: 1.5;
	}
	.foot {
		display: flex;
		justify-content: center;
	}
</style>
