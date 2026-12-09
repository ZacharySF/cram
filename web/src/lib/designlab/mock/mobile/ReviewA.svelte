<script lang="ts">
	import Pointer from '@lucide/svelte/icons/pointer';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import PkCard from './PkCard.svelte';
	import ReviewTop from './ReviewTop.svelte';

	/**
	 * q41 A: the card fills the screen. `ask`: tap anywhere to show the answer. `shown`: the answer, with the two ways
	 * out at the card's foot (left Again, right Good). `swipe`: dragged right, the card tilts off with a Good stamp
	 * while the next card waits under it.
	 */
	let { step = 'ask' }: { step?: 'ask' | 'shown' | 'swipe' } = $props();
</script>

<div class="screen">
	<ReviewTop />
	<div class="deck">
		{#if step === 'swipe'}
			<div class="next pk-pane">
				<p class="pk-label">Partial derivatives</p>
				<p class="q">What does ∂f/∂x hold fixed?</p>
			</div>
			<i class="glow"></i>
		{/if}
		<div class="top" class:gone={step === 'swipe'}>
			<PkCard revealed={step !== 'ask'} fill>
				{#if step === 'ask'}
					<span class="hint"><Pointer />Tap to show the answer</span>
				{:else if step === 'shown'}
					<span class="ways">
						<span class="again"><ArrowLeft />Again</span>
						<span class="good">Good<ArrowRight /></span>
					</span>
				{/if}
			</PkCard>
			{#if step === 'swipe'}<span class="stamp">Good</span>{/if}
		</div>
	</div>
	{#if step === 'swipe'}<p class="after pk-soft">Back in 3 days</p>{/if}
</div>

<style>
	.screen {
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr) auto;
		padding-block-end: 34px;
	}
	.deck {
		position: relative;
		margin: 6px 14px 0;
	}
	.top,
	.next {
		position: absolute;
		inset: 0;
	}
	.next {
		display: grid;
		align-content: center;
		gap: 12px;
		padding: 22px 20px;
		background: var(--dx-pane-solid);
		scale: 0.94;
		opacity: 0.7;
	}
	.next p {
		margin: 0;
	}
	.q {
		font: 500 22px / 1.4 var(--pk-ui);
		color: var(--dx-ink-2);
	}
	.top.gone {
		translate: 150px 18px;
		rotate: 9deg;
		box-shadow: 0 30px 60px -20px oklch(0 0 0 / 0.8);
	}
	.glow {
		position: absolute;
		inset-block: 10%;
		inset-inline-end: -14px;
		inline-size: 90px;
		background: radial-gradient(closest-side at 100% 50%, color-mix(in oklch, var(--dx-accent) 40%, transparent), transparent);
	}
	.stamp {
		position: absolute;
		inset-block-start: 28px;
		inset-inline-start: 22px;
		padding: 4px 16px;
		border: 2px solid var(--dx-accent);
		border-radius: 999px;
		color: var(--dx-accent-ink);
		font: 700 22px / 1.2 var(--pk-ui);
		rotate: -12deg;
		background: color-mix(in oklch, var(--dx-accent) 14%, var(--dx-pane-solid));
	}
	.hint,
	.ways span {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		font-size: 14px;
	}
	.hint {
		color: var(--dx-ink-3);
	}
	.ways {
		display: flex;
		justify-content: space-between;
		inline-size: 100%;
	}
	.again {
		color: var(--dx-a2);
	}
	.good {
		color: var(--dx-accent-ink);
	}
	.screen :global(svg) {
		inline-size: 16px;
		block-size: 16px;
	}
	.after {
		margin: 0;
		padding-block-start: 14px;
		text-align: center;
		font-size: 14px;
	}
</style>
