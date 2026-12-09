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
	 * q22 E, two slides. Slide 1: the question alone, Flag at the top right, Answer (Enter). Slide 2: the question
	 * small with your answer, then one section holding the feedback (Right, the answer, the why) and, inside it,
	 * "How confident were you?" on the 1–10 sweep slider, then Next.
	 */
	const mine = ASK.choices[ASK.picked];
</script>

<AskScreen side={920}>
	<div class="frames">
		<PkPanel caption="1 · The question">
			{#snippet end()}<FlagButton />{/snippet}
			<Question />
			<div class="row">
				<PkButton variant="primary" size="lg">Answer <span class="pk-kbd key">Enter</span></PkButton>
				<span class="pk-faint hint">1–4 choose · Enter</span>
			</div>
			<span class="notyet"><span class="pk-kbd">0</span>I haven’t learned this yet</span>
		</PkPanel>

		<PkPanel caption="2 · Feedback and confidence">
			{#snippet end()}<FlagButton />{/snippet}
			<div class="yours">
				<p class="pk-label">From <span class="unit">{ASK.unit}</span></p>
				<div class="small"><Markdown text={ASK.prompt} /></div>
				<span class="mine"><span class="pk-label">Your answer</span><span class="pk-kbd">{ASK.picked + 1}</span><Markdown text={mine} inline /></span>
			</div>
			<section class="after">
				<div class="verdict">
					<span class="mark"><CircleCheck size={22} aria-hidden="true" />Right</span>
					<span class="answer">The answer is <Markdown text={ASK.choices[ASK.right]} inline /></span>
				</div>
				<div class="why"><Markdown text={ASK.why} /></div>
				<hr />
				<SweepSlider value={ASK.sure} label="How confident were you?" size="lg" />
			</section>
			<div class="row">
				<PkButton variant="primary" size="lg">Next <span class="pk-kbd key">Enter</span></PkButton>
				<span class="pk-faint hint">1–0 how confident · Enter next</span>
			</div>
		</PkPanel>
	</div>
</AskScreen>

<style>
	.frames {
		display: grid;
		grid-template-columns: 1fr 1fr;
		block-size: 100%;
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
	.notyet {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 12px;
		min-block-size: 52px;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		background: var(--dx-pane-solid);
		color: var(--dx-ink);
		font: 500 15px / 1 var(--pk-ui);
	}
	.yours {
		display: grid;
		gap: 6px;
	}
	.yours p {
		margin: 0;
	}
	.unit {
		color: var(--dx-ink-2);
		font-weight: 500;
	}
	.small {
		font: 400 15px / 1.4 var(--pk-ui);
	}
	.small :global(p) {
		margin: 0;
	}
	.mine {
		display: inline-flex;
		align-items: center;
		gap: 8px;
	}
	.after {
		display: grid;
		gap: 12px;
		padding: 16px 18px;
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
		gap: 8px;
		color: var(--dx-accent-ink);
		font: 600 20px / 1 var(--pk-ui);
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
</style>
