<script lang="ts">
	import PkButton from '../../picked/PkButton.svelte';
	import AskScreen from './AskScreen.svelte';
	import FlagButton from './FlagButton.svelte';
	import PkPanel from './PkPanel.svelte';
	import Question from './Question.svelte';
	import SweepSlider from './SweepSlider.svelte';
	import { ASK } from './ask.ts';

	/**
	 * q22 A: Flag at the head's top right. Drawn just after Enter: the choices locked with yours marked, and "How sure
	 * were you?" risen under them as a card, the 1–10 slider on the theme sweep at 7, then Next.
	 */
</script>

<AskScreen>
	<PkPanel>
		{#snippet end()}<FlagButton />{/snippet}
		<Question locked />
		<section class="rise">
			<SweepSlider value={ASK.sure} label="How sure were you?" />
			<div class="row">
				<PkButton variant="primary" size="lg">Next <span class="pk-kbd key">Enter</span></PkButton>
				<span class="pk-faint hint">{ASK.keys}</span>
			</div>
		</section>
	</PkPanel>
</AskScreen>

<style>
	.rise {
		display: grid;
		gap: 16px;
		margin-block-start: 4px;
		padding: 18px 18px 16px;
		border: 1px solid var(--dx-line-2);
		border-radius: 8px;
		background: var(--dx-pane-solid);
		box-shadow: 0 -14px 36px -22px oklch(0 0 0 / 0.9);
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
