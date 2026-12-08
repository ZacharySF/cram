<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import X from '@lucide/svelte/icons/x';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Markdown from '#lib/components/Markdown.svelte';
	import PkButton from '../picked/PkButton.svelte';
	import ResultsFrame from './ResultsFrame.svelte';
	import { RESULT, pct } from './study.ts';

	/**
	 * q26 A: a big score, then every question as one row you can open (mark, prompt, chevron). The first miss, the
	 * tangent plane, is open: your answer, the right one, and why.
	 */
	const OPEN = 3;
</script>

<ResultsFrame>
	<div class="col">
		<header class="score">
			<span class="pk-figure big">{pct(RESULT.score)}</span>
			<div class="said">
				<p class="pk-h2">{RESULT.right} of {RESULT.questions.length} right</p>
				<p class="pk-soft">Below the pass mark of {pct(RESULT.passMark)} this time. Open a miss to see why.</p>
			</div>
			<div class="acts">
				<PkButton variant="primary">Make cards from my misses</PkButton>
				<PkButton variant="quiet">Retake</PkButton>
			</div>
		</header>

		<ol class="rows pk-pane">
			{#each RESULT.questions as q, i (i)}
				<li class:open={i === OPEN} class:miss={!q.right}>
					<div class="row">
						<span class="n pk-faint">{i + 1}</span>
						<span class="mark">{#if q.right}<Check />{:else}<X />{/if}</span>
						<span class="prompt"><Markdown text={q.prompt} inline /></span>
						<span class="chev"><ChevronDown /></span>
					</div>
					{#if i === OPEN}
						<div class="detail">
							<div><span class="pk-label">Your answer</span><Markdown text={q.you} /></div>
							<div><span class="pk-label">The right one</span><Markdown text={q.answer} /></div>
							<div class="why"><span class="pk-label">Why</span><Markdown text={q.why} /></div>
						</div>
					{/if}
				</li>
			{/each}
		</ol>
	</div>
</ResultsFrame>

<style>
	.col {
		display: grid;
		gap: 28px;
	}
	p {
		margin: 0;
	}
	.score {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: center;
		gap: 10px 28px;
	}
	.big {
		font-size: 96px;
		grid-row: span 2;
	}
	.said {
		display: grid;
		gap: 4px;
		align-self: end;
	}
	.acts {
		display: flex;
		gap: 8px;
		align-self: start;
	}
	.rows {
		list-style: none;
		margin: 0;
		padding: 0;
		background: var(--dx-pane-solid);
	}
	.rows li + li {
		border-block-start: 1px solid var(--dx-line);
	}
	.row {
		display: grid;
		grid-template-columns: 18px 24px minmax(0, 1fr) 18px;
		align-items: center;
		gap: 14px;
		min-block-size: 52px;
		padding: 0 18px;
		font-size: 14.5px;
	}
	.n {
		font-size: 13px;
		font-variant-numeric: tabular-nums;
	}
	.mark {
		display: inline-grid;
		place-items: center;
		inline-size: 24px;
		block-size: 24px;
		border-radius: 999px;
		background: var(--dx-accent);
		color: var(--dx-ground);
	}
	.miss .mark {
		background: transparent;
		border: 1.5px solid var(--dx-line-3);
		color: var(--dx-ink);
	}
	.mark :global(svg) {
		inline-size: 14px;
		block-size: 14px;
		stroke-width: 2.5;
	}
	.prompt {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.chev {
		color: var(--dx-ink-3);
	}
	.chev :global(svg) {
		inline-size: 16px;
		block-size: 16px;
	}
	.open .chev {
		transform: rotate(180deg);
		color: var(--dx-ink);
	}
	.open {
		background: color-mix(in oklch, var(--dx-ink) 4%, transparent);
	}
	.detail {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 16px 24px;
		padding: 4px 18px 20px 74px;
		font-size: 15px;
	}
	.detail > div {
		display: grid;
		gap: 4px;
		align-content: start;
	}
	.why {
		grid-column: 1 / -1;
		color: var(--dx-ink-2);
		font-size: 14.5px;
	}
</style>
