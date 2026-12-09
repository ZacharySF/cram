<script lang="ts">
	import Forecast from '#lib/components/insights/Forecast.svelte';
	import { capital, pct, recallWords } from '#lib/format.ts';
	import { COURSE } from '../data.ts';
	import { CALIBRATION, EXAM, FORECAST, TARGET } from './insight.ts';

	/** q27 A: three big number tiles (recall, cards due this week, calibration) over one forecast chart to the exam. */
	const sure = CALIBRATION.find((b) => b.confidence === 'sure')!;
	const TILES = [
		{ label: 'Recall now', figure: pct(COURSE.recall), words: `${capital(recallWords(COURSE.recall))}. Your target is ${pct(TARGET)}.` },
		{ label: 'Cards due this week', figure: '112', words: 'About 16 a day.' },
		{ label: 'Calibration', figure: pct(sure.correct / sure.total), words: 'Right when you’re sure. A little less than it feels.' }
	];
</script>

<div class="wrap">
	<header class="head">
		<h1 class="pk-title">Insights</h1>
		<span class="pk-soft">{EXAM.label} on {EXAM.date}, in {COURSE.daysLeft} days</span>
	</header>

	<div class="tiles">
		{#each TILES as t (t.label)}
			<section class="tile">
				<h2 class="pk-label">{t.label}</h2>
				<span class="pk-figure">{t.figure}</span>
				<p class="pk-soft">{t.words}</p>
			</section>
		{/each}
	</div>

	<section class="tile graph">
		<h2 class="pk-h3">Recall to the exam, if you stopped reviewing today</h2>
		<Forecast points={FORECAST} target={TARGET} exam />
		<p class="pk-faint">Your plan brings each unit back before it drops under the target.</p>
	</section>
</div>

<style>
	.wrap {
		block-size: 100%;
		display: grid;
		grid-template-rows: auto auto minmax(0, 1fr);
		gap: 16px;
		padding: 32px 36px 36px;
	}
	.head {
		display: flex;
		align-items: baseline;
		gap: 18px;
		margin-block-end: 8px;
	}
	.tiles {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 16px;
	}
	.tile {
		display: grid;
		align-content: start;
		gap: 12px;
		padding: 22px 24px 24px;
		border: 1px solid var(--dx-line);
		background: var(--dx-pane-solid);
	}
	.tile p {
		margin: 0;
		font-size: 14px;
	}
	.tile .pk-figure {
		font-size: 64px;
	}
	.graph {
		grid-template-rows: auto minmax(0, 1fr) auto;
		gap: 16px;
	}
	/* the real Forecast, in the picked type and grown to the space */
	.graph :global(.chart) {
		grid-template-rows: minmax(0, 1fr) auto;
		block-size: 100%;
	}
	.graph :global(.chart .plot) {
		block-size: auto;
		min-block-size: 0;
	}
	.graph :global(.dx-label) {
		font: 500 12px / 1.3 var(--pk-ui);
	}
</style>
