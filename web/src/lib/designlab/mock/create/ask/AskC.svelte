<script lang="ts">
	import Flag from '@lucide/svelte/icons/flag';
	import Markdown from '#lib/components/Markdown.svelte';
	import PkButton from '../../picked/PkButton.svelte';
	import AskScreen from './AskScreen.svelte';
	import FlagButton from './FlagButton.svelte';
	import PkPanel from './PkPanel.svelte';
	import Question from './Question.svelte';
	import SweepSlider from './SweepSlider.svelte';
	import { ASK, at10, sweepAt } from './ask.ts';

	/**
	 * q22 C, two frames side by side where the panel sits. 1, answering: the flag top right, already flagged; one pick,
	 * Answer (Enter), "I haven't learned this yet". 2, after Enter: your choice shown small, a big 1–10 slider, the
	 * chosen number large in the sweep's colour under the thumb, then Next.
	 */
	const mine = ASK.choices[ASK.picked];
</script>

<AskScreen side={920}>
	<div class="frames">
		<PkPanel caption="1 · Answering">
			{#snippet end()}<FlagButton flagged />{/snippet}
			<p class="note"><Flag size={13} aria-hidden="true" fill="currentColor" />Flagged. It won’t count, and omp will look at it.</p>
			<Question />
			<div class="row">
				<PkButton variant="primary" size="lg">Answer <span class="pk-kbd key">Enter</span></PkButton>
				<span class="pk-faint hint">{ASK.keys}</span>
			</div>
			<span class="notyet"><span class="pk-kbd">0</span>I haven’t learned this yet</span>
		</PkPanel>

		<PkPanel caption="2 · After Enter">
			{#snippet end()}<FlagButton />{/snippet}
			<div class="yours">
				<p class="pk-label">From <span class="unit">{ASK.unit}</span></p>
				<div class="small"><Markdown text={ASK.prompt} /></div>
				<span class="mine"><span class="pk-label">Your answer</span><span class="pk-kbd">{ASK.picked + 1}</span><Markdown text={mine} inline /></span>
			</div>
			<section class="sure">
				<h3 class="pk-h2">How sure were you?</h3>
				<p class="big"><b style:color={sweepAt(at10(ASK.sure))}>{ASK.sure}</b><span>/ 10</span></p>
				<SweepSlider value={ASK.sure} size="lg" readout={false} />
			</section>
			<div class="row">
				<PkButton variant="primary" size="lg">Next <span class="pk-kbd key">Enter</span></PkButton>
				<span class="pk-faint hint">{ASK.keys}</span>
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
	.note {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 0;
		padding: 8px 12px;
		border-radius: 8px;
		background: color-mix(in oklch, var(--dx-accent) 12%, var(--dx-sunk));
		color: var(--dx-accent-ink);
		font: 500 13px / 1.35 var(--pk-ui);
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
		font: 600 15px / 1 var(--pk-ui);
	}
	.yours {
		display: grid;
		gap: 8px;
		padding: 12px 14px;
		border: 1px solid var(--dx-line);
		border-radius: 8px;
		background: var(--dx-sunk);
	}
	.yours p {
		margin: 0;
	}
	.unit {
		color: var(--dx-ink-2);
	}
	.small {
		color: var(--dx-ink-2);
		font: 400 14px / 1.4 var(--pk-ui);
	}
	.small :global(p) {
		margin: 0;
	}
	.mine {
		display: flex;
		align-items: center;
		gap: 10px;
		font: 400 14px / 1.3 var(--pk-ui);
	}
	.sure {
		display: grid;
		gap: 6px;
		padding-block: 18px 8px;
	}
	.big {
		display: flex;
		align-items: baseline;
		justify-content: center;
		gap: 10px;
		margin: 0 0 10px;
		font: 300 112px / 1 var(--pk-ui);
		letter-spacing: -0.04em;
		font-variant-numeric: tabular-nums;
	}
	.big b {
		font-weight: 300;
	}
	.big span {
		color: var(--dx-ink-3);
		font-size: 22px;
		letter-spacing: 0;
	}
</style>
