<script lang="ts">
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import Markdown from '#lib/components/Markdown.svelte';
	import PkButton from '../../picked/PkButton.svelte';
	import AskScreen from './AskScreen.svelte';
	import FlagButton from './FlagButton.svelte';
	import PkPanel from './PkPanel.svelte';
	import Question from './Question.svelte';
	import SweepSlider from './SweepSlider.svelte';
	import { ASK } from './ask.ts';

	/**
	 * q22 D, feedback and confidence together: after Enter the choices lock (yours marked right) and one section under
	 * them says Right, the correct answer and the short why, then, in the same section, "How confident were you?" on
	 * the 1–10 sweep slider, then Next. The flag stays at the head's top right.
	 */
</script>

<AskScreen>
	<PkPanel>
		{#snippet end()}<FlagButton />{/snippet}
		<Question reveal />
		<section class="after">
			<div class="verdict">
				<span class="mark"><CircleCheck size={20} aria-hidden="true" />Right</span>
				<span class="answer">The answer is <Markdown text={ASK.choices[ASK.right]} inline /></span>
			</div>
			<div class="why"><Markdown text={ASK.why} /></div>
			<hr />
			<SweepSlider value={ASK.sure} label="How confident were you?" />
			<div class="row">
				<PkButton variant="primary" size="lg">Next <span class="pk-kbd key">Enter</span></PkButton>
				<span class="pk-faint hint">{ASK.keys}</span>
			</div>
		</section>
	</PkPanel>
</AskScreen>

<style>
	.after {
		display: grid;
		gap: 10px;
		margin-block-start: 2px;
		padding: 14px 18px;
		border: 1px solid var(--dx-line-2);
		border-inline-start: 3px solid var(--dx-accent-ink);
		border-radius: 8px;
		background: var(--dx-pane-solid);
	}
	.verdict {
		display: flex;
		align-items: center;
		gap: 14px;
	}
	.mark {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		color: var(--dx-accent-ink);
		font: 600 18px / 1 var(--pk-ui);
	}
	.answer {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		color: var(--dx-ink-2);
		font: 400 14px / 1.3 var(--pk-ui);
	}
	.why {
		color: var(--dx-ink-2);
		font: 400 14px / 1.55 var(--pk-ui);
	}
	.why :global(p) {
		margin: 0;
	}
	hr {
		margin: 4px 0;
		border: 0;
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
