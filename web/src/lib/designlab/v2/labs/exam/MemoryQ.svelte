<script lang="ts">
	import Play from '@lucide/svelte/icons/play';
	import Button from '#lib/dx/Button.svelte';
	import Meter from '#lib/dx/Meter.svelte';
	import Forecast from '#lib/components/insights/Forecast.svelte';
	import Head from './Head.svelte';
	import ExamMeter from './Meter.svelte';
	import Road from './Road.svelte';
	import Shell from './Shell.svelte';
	import { INSIGHTS, RECALL_EXAM, RECALL_NOW, TARGET } from './data.ts';

	/**
	 * Question 4: where recall, the week's reviews, calibration and the recall-to-exam chart go once the folded line
	 * leaves: `gone` (nowhere on Exam prep), `review` (a section of the Review page), `header` (one small line in the
	 * header), `meter` (inside the meter's card). The chart is the real one on MATH 151's forecast.
	 */
	let { v }: { v: 'gone' | 'review' | 'header' | 'meter' } = $props();
	let picked = $state(-1);
	const sure = INSIGHTS.calibration.find((b) => b.confidence === 'sure')!;
	const sureRight = Math.round((sure.correct / sure.total) * 100);
</script>

{#snippet numbers()}
	<div class="nums">
		<div><span class="dx-label">Recall now</span><span class="fig dx-pixel">{RECALL_NOW}<small>%</small></span><span class="dx-soft">Target {TARGET}%</span></div>
		<div><span class="dx-label">Reviews this week</span><span class="fig dx-pixel">{INSIGHTS.dueWeek}</span><span class="dx-soft">About {Math.ceil(INSIGHTS.dueWeek / 7)} a day</span></div>
		<div><span class="dx-label">Calibration</span><span class="fig dx-pixel">{sureRight}<small>%</small></span><span class="dx-soft">Right when you’re sure</span></div>
	</div>
{/snippet}

{#if v === 'review'}
	<Shell here="Review">
		<div class="stack">
			<header class="rhead">
				<h1 class="dx-title">Review</h1>
				<span class="dx-soft">{INSIGHTS.dueWeek} reviews coming up this week</span>
			</header>
			<section class="start">
				<div><span class="big dx-pixel">5</span><span class="dx-soft">cards due now · about 4 minutes</span></div>
				<Button variant="primary">{#snippet icon()}<Play />{/snippet}Start reviewing</Button>
			</section>
			<section class="memory">
				<h2 class="dx-label">How memory is holding</h2>
				{@render numbers()}
				<div class="chart">
					<span class="dx-label">Recall to the exam, if you stopped reviewing today · {RECALL_NOW}% → {RECALL_EXAM}%</span>
					<Forecast points={INSIGHTS.forecast} target={TARGET / 100} exam />
				</div>
				<div class="cal">
					<span class="dx-label">How sure vs how right</span>
					<p>When you’re sure, you’re right {sureRight}% of the time. Trust it.</p>
					<Meter value={sure.correct / sure.total} mark={0.92} label={`sure: right ${sureRight}%`} />
				</div>
			</section>
		</div>
	</Shell>
{:else}
	<Shell>
		<div class="stack">
			{#if v === 'header'}
				<Head>
					{#snippet end()}<span class="dx-label">Memory · recall {RECALL_NOW}% · {INSIGHTS.dueWeek} reviews this week</span>{/snippet}
				</Head>
			{:else}
				<Head />
			{/if}
			{#if v === 'meter'}
				<section class="card">
					<div class="g"><ExamMeter v="gauge" scale={0.85} card={false} /></div>
					<div class="mem">
						<span class="dx-label">Memory</span>
						{@render numbers()}
						<div class="mini"><Forecast points={INSIGHTS.forecast} target={TARGET / 100} exam /></div>
					</div>
				</section>
			{:else}
				<ExamMeter v="bar" />
			{/if}
			<Road stopSize={52} labelSize={16} bind:picked />
		</div>
	</Shell>
{/if}

<style>
	.stack {
		display: grid;
		align-content: start;
		gap: 22px;
	}
	.rhead {
		display: flex;
		align-items: baseline;
		gap: 18px;
	}
	h1,
	h2,
	p {
		margin: 0;
	}
	.start {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 20px 22px;
		border: 1px solid var(--dx-line-2);
	}
	.start div {
		display: flex;
		align-items: baseline;
		gap: 12px;
	}
	.big {
		font-size: 44px;
		line-height: 1;
	}
	.memory {
		display: grid;
		gap: 18px;
		padding-block-start: 18px;
		border-block-start: 1px solid var(--dx-line);
	}
	.nums {
		display: flex;
		gap: 40px;
	}
	.nums > div {
		display: grid;
		gap: 4px;
	}
	.fig {
		font-size: 34px;
		line-height: 1;
	}
	.fig small {
		font-size: 16px;
	}
	.chart,
	.cal {
		display: grid;
		gap: 8px;
	}
	.cal {
		max-inline-size: 520px;
	}
	.card {
		display: grid;
		grid-template-columns: 240px minmax(0, 1fr);
		gap: 36px;
		align-items: center;
		padding: 18px 22px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane-solid);
	}
	.mem {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: center;
		gap: 10px 36px;
		padding-inline-start: 36px;
		border-inline-start: 1px solid var(--dx-line);
	}
	.mem > .dx-label {
		grid-column: 1 / -1;
	}
	.mini :global(.plot) {
		block-size: 120px;
	}
</style>
