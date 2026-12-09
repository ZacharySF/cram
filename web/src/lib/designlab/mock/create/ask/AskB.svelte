<script lang="ts">
	import PkButton from '../../picked/PkButton.svelte';
	import AskScreen from './AskScreen.svelte';
	import FlagButton from './FlagButton.svelte';
	import PkPanel from './PkPanel.svelte';
	import Question from './Question.svelte';
	import SweepSlider from './SweepSlider.svelte';
	import { ASK } from './ask.ts';

	/**
	 * q22 B: the flag at the top left, right after "From <unit>", its tiny reason menu open. Drawn after Enter: the
	 * choices locked with yours marked, and the confidence step where the Answer row was: the 1–10 slider with
	 * ticks as the keys 1–0, "Guessing" and "Certain" at its ends, then Next.
	 */
</script>

<AskScreen>
	<PkPanel>
		<Question locked>
			{#snippet aside()}
				<span class="flagged">
					<FlagButton menu open />
					<span class="menu pk-raised" role="menu" aria-label="What’s wrong with it?">
						{#each ASK.reasons as r, i (r)}<span class="item" class:hover={i === 1} role="menuitem">{r}</span>{/each}
					</span>
				</span>
			{/snippet}
		</Question>
		<section class="step">
			<SweepSlider value={ASK.sure} label="How sure were you?" keys ends={['Guessing', 'Certain']} />
			<div class="row">
				<PkButton variant="primary" size="lg">Next <span class="pk-kbd key">Enter</span></PkButton>
				<span class="pk-faint hint">{ASK.keys}</span>
			</div>
		</section>
	</PkPanel>
</AskScreen>

<style>
	.flagged {
		position: relative;
		flex: none;
	}
	.menu {
		position: absolute;
		inset-block-start: calc(100% + 6px);
		inset-inline-start: 0;
		z-index: 4;
		display: grid;
		min-inline-size: 180px;
		padding: 4px;
		border-radius: 8px;
	}
	.item {
		padding: 7px 10px;
		border-radius: 6px;
		color: var(--dx-ink-2);
		font: 500 13.5px / 1.2 var(--pk-ui);
		white-space: nowrap;
	}
	.item.hover {
		background: color-mix(in oklch, var(--dx-ink) 9%, transparent);
		color: var(--dx-ink);
	}
	.step {
		display: grid;
		gap: 16px;
		padding-block-start: 16px;
		border-block-start: 1px solid var(--dx-line);
	}
	.row {
		display: flex;
		align-items: center;
		gap: 14px;
	}
	.hint {
		font-size: 12.5px;
	}
	.key {
		block-size: 18px;
		border-color: color-mix(in oklch, var(--dx-ground) 30%, transparent);
		color: inherit;
		opacity: 0.7;
	}
</style>
