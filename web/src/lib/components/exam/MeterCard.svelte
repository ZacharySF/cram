<script lang="ts">
	import Loader from '#lib/dx/Loader.svelte';
	import Forecast from '#lib/components/insights/Forecast.svelte';
	import type { CourseStore } from '#lib/api/events.svelte.ts';
	import type { ReadinessBand } from '#lib/api/bindings.ts';
	import { daysUntil, pct } from '#lib/format.ts';
	import { BAND_LABEL, bandMask } from './band.ts';
	import { memory, readinessBar } from './meter.ts';

	/**
	 * The Exam prep page's meter: readiness as one bar of a cell per unit on the exam (dense dither strong, sparse
	 * shaky, an outline not started, filling from the left) with ready now before it and the counts after it; under
	 * it, how memory is holding: recall now, the week's reviews, right when sure, and a small recall-to-the-exam chart.
	 */
	let { store }: { store: CourseStore } = $props();
	const g = $derived(store.graph.value!);
	const ins = $derived(store.insights);
	$effect(() => {
		void ins.load();
	});
	const bar = $derived(readinessBar(g.units, g.readiness));
	const target = $derived(g.course.settings.targetRetention);
	const exam = $derived(g.course.examAt !== null && daysUntil(g.course.examAt) >= 0);
	const BANDS: ReadinessBand[] = ['strong', 'shaky', 'notStarted'];
</script>

<div class="meter">
	<section class="ready" aria-label="Readiness">
		<div class="big">
			{#if bar.ready === null}
				<span class="dx-soft">No units yet</span>
			{:else}
				<span class="fig dx-pixel">{bar.ready}<small>%</small></span>
				<span class="dx-label">ready now</span>
			{/if}
		</div>
		<div class="track">
			<div
				class="cells"
				role="img"
				aria-label={`${bar.counts.strong} strong, ${bar.counts.shaky} shaky, ${bar.counts.notStarted} not started`}
			>
				{#each bar.cells as c (c.unitId)}<i class="cell {c.band}" style:mask={bandMask(c.band)} title={`${c.title} · ${BAND_LABEL[c.band]}`}></i>{/each}
			</div>
			<span class="dx-label">{bar.cells.length} {bar.cells.length === 1 ? 'unit' : 'units'} on the exam</span>
		</div>
		<ul class="counts">
			{#each BANDS as b (b)}
				<li>
					<span class="n dx-pixel">{bar.counts[b]}</span>
					<span class="dx-label"><i class="sw {b}" style:mask={bandMask(b)}></i>{BAND_LABEL[b].toLowerCase()}</span>
				</li>
			{/each}
		</ul>
	</section>

	<section class="memory" aria-label="Memory">
		{#if ins.error && !ins.value}
			<div class="dx-error" role="alert"><span>Couldn’t load memory: {ins.error}</span><button type="button" class="dx-link" onclick={() => ins.load()}>Try again</button></div>
		{:else if !ins.value}
			<Loader kind="breathe" size={18} label="Loading memory" />
		{:else}
			{@const m = memory(ins.value)}
			<div class="nums">
				<div>
					<span class="dx-label">Recall now</span>
					<span class="fig dx-pixel">{#if m.recall === null}—{:else}{Math.round(m.recall * 100)}<small>%</small>{/if}</span>
					<span class="dx-soft">{m.recall === null ? 'After your first reviews' : `Target ${pct(target)}`}</span>
				</div>
				<div>
					<span class="dx-label">Reviews this week</span>
					<span class="fig dx-pixel">{m.reviews}</span>
					<span class="dx-soft">{m.reviews ? `About ${m.perDay} a day` : 'None coming up'}</span>
				</div>
				<div>
					<span class="dx-label">Calibration</span>
					<span class="fig dx-pixel">{#if m.sureRight === null}—{:else}{Math.round(m.sureRight * 100)}<small>%</small>{/if}</span>
					<span class="dx-soft">Right when you’re sure</span>
				</div>
			</div>
			{#if ins.value.forecast.length > 1}
				<div class="chart"><Forecast points={ins.value.forecast} {target} {exam} /></div>
			{/if}
		{/if}
	</section>
</div>

<style>
	.meter {
		container-type: inline-size;
		display: grid;
		gap: 16px;
		min-inline-size: 0;
	}
	.ready {
		display: flex;
		align-items: center;
		gap: 24px;
	}
	.big,
	.nums > div {
		display: grid;
		gap: 6px;
	}
	.fig {
		font-size: 44px;
		line-height: 1;
	}
	.fig small {
		font-size: 20px;
	}
	.dx-label {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		white-space: nowrap;
	}
	.track {
		flex: 1;
		display: grid;
		gap: 8px;
		min-inline-size: 0;
	}
	.cells {
		display: flex;
		gap: 3px;
	}
	.cell {
		flex: 1;
		block-size: 30px;
		background: var(--dx-accent);
	}
	.sw {
		flex: none;
		inline-size: 11px;
		block-size: 11px;
		background: var(--dx-accent);
	}
	.cell.notStarted,
	.sw.notStarted {
		background: none;
		box-shadow: inset 0 0 0 1px var(--dx-line-3);
	}
	.counts {
		display: flex;
		gap: 18px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.counts li {
		display: grid;
		gap: 6px;
	}
	.counts .n {
		font-size: 26px;
		line-height: 1;
	}
	.memory {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: center;
		gap: 12px 32px;
		padding-block-start: 16px;
		border-block-start: 1px solid var(--dx-line);
	}
	.memory > .dx-error {
		grid-column: 1 / -1;
	}
	.nums {
		display: flex;
		gap: 28px;
	}
	.nums .fig {
		font-size: 32px;
	}
	.nums .fig small {
		font-size: 15px;
	}
	.chart :global(.plot) {
		block-size: 96px;
	}
	/* this short, the target's label would sit on the exam's at the right: it goes left, after the 100% tick */
	.chart :global(.target .dx-label) {
		inset-inline: 44px auto;
	}
	/* a narrow card: the bar on a line of its own under the figures, the chart under the numbers */
	@container (max-width: 640px) {
		.ready {
			flex-wrap: wrap;
			justify-content: space-between;
			row-gap: 14px;
		}
		.track {
			order: 1;
			flex-basis: 100%;
		}
		.memory {
			grid-template-columns: minmax(0, 1fr);
		}
		.nums {
			justify-content: space-between;
			gap: 16px;
		}
		.chart :global(.plot) {
			block-size: 72px;
		}
	}
	@container (max-width: 380px) {
		.counts {
			gap: 12px;
		}
		.nums {
			flex-wrap: wrap;
		}
	}
</style>
