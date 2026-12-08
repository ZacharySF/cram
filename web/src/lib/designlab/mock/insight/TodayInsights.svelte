<script lang="ts">
	import Button from '#lib/dx/Button.svelte';
	import Meter from '#lib/dx/Meter.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import Forecast from '#lib/components/insights/Forecast.svelte';
	import Activity from '#lib/components/insights/Activity.svelte';
	import type { CalibrationBin } from '#lib/api/bindings.ts';
	import { date, pct } from '#lib/format.ts';
	import TodayShell from '../TodayShell.svelte';
	import { ACTIVITY, CALIBRATION, FORECAST, MISTAKES, TARGET, WEAK, unitTitle } from './insight.ts';

	/**
	 * CRAM's Insights today, static (routes/c/[id]/(shell)/insights/+page.svelte in the course shell): the real
	 * Forecast and Activity components and the Meter over the fixture. `end` scrolls the page to its foot, where the
	 * 30 activity squares sit.
	 */
	let { end = false }: { end?: boolean } = $props();

	const CLAIM = { guess: 0.33, unsure: 0.6, sure: 0.92 } as const;
	const sentence = (b: CalibrationBin) => {
		const r = b.correct / b.total;
		const p = pct(r);
		if (b.confidence === 'sure') return r >= 0.85 ? `When you’re sure, you’re right ${p} of the time. Trust it.` : `When you’re sure, you’re right ${p} of the time: a little less than it feels.`;
		if (b.confidence === 'unsure') return `When you’re unsure, you’re right ${p} of the time.`;
		return r > 0.45 ? `When you guess, you’re right ${p} of the time: you know more than you think.` : `When you guess, you’re right ${p} of the time.`;
	};

	let page = $state<HTMLElement>();
	$effect(() => {
		if (end && page) page.scrollTop = page.scrollHeight;
	});
</script>

<TodayShell active="insights">
	<section class="page dx-pane" bind:this={page}>
		<h1 class="dx-title">Insights</h1>
		<div class="grid">
			<section class="block wide">
				<h2 class="dx-label">Recall, if you stopped reviewing today</h2>
				<Forecast points={FORECAST} target={TARGET} exam />
				<p class="dx-hint">Reviews lift this line back above the target right before it would cross. That’s what the plan schedules.</p>
			</section>

			<section class="block">
				<h2 class="dx-label">How sure vs how right</h2>
				{#each CALIBRATION as b (b.confidence)}
					<div class="cal">
						<p>{sentence(b)}</p>
						<div class="bar">
							<Meter value={b.correct / b.total} mark={CLAIM[b.confidence]} label={`${b.confidence}: right ${pct(b.correct / b.total)}`} />
							<span class="dx-label num">{b.total}×</span>
						</div>
					</div>
				{/each}
				<p class="dx-hint">The tick is what that word usually means; the bar is you.</p>
			</section>

			<section class="block">
				<h2 class="dx-label">Weakest objectives</h2>
				<ul class="weak">
					{#each WEAK as o (o.unitId + o.objective)}
						<li>
							<span><Markdown text={o.objective} inline /> <span class="dx-label">· {unitTitle(o.unitId)}</span></span>
							<Meter value={o.score} label={`${o.objective}: ${pct(o.score)}`} />
						</li>
					{/each}
				</ul>
			</section>

			<section class="block wide">
				<div class="row">
					<h2 class="dx-label">Mistakes, confident ones first</h2>
					<span class="grow"></span>
					<Button variant="quiet">Ask the tutor about the sure ones</Button>
				</div>
				<ul class="mistakes">
					{#each MISTAKES as m, i (i)}
						<li class:sure={m.confident}>
							<div class="q"><Markdown text={m.prompt} /></div>
							<div class="pair">
								<div><span class="dx-label">You{m.confident ? ', sure' : ''}</span><Markdown text={m.response || '—'} /></div>
								<div><span class="dx-label">Answer</span><Markdown text={m.correct} /></div>
							</div>
							<div class="meta">
								<span class="dx-label">{unitTitle(m.unitId)} · {date(m.at)}</span>
								<span class="grow"></span>
								{#if !m.cardId}<span class="dx-link">Make a card</span>{/if}
								<span class="dx-link">Ask the tutor</span>
							</div>
						</li>
					{/each}
				</ul>
			</section>

			<section class="block wide">
				<h2 class="dx-label">The last 30 days</h2>
				<Activity days={ACTIVITY} />
			</section>
		</div>
	</section>
</TodayShell>

<style>
	.page {
		position: absolute;
		inset: 0;
		overflow: hidden;
		padding: 22px 24px 40px;
		display: grid;
		align-content: start;
		gap: 18px;
	}
	.grid {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: var(--dx-gap);
	}
	.block {
		display: grid;
		gap: 12px;
		align-content: start;
		padding: 16px 18px;
		border: 1px solid var(--dx-line);
		background: var(--dx-pane-solid);
	}
	.wide {
		grid-column: 1 / -1;
	}
	.cal {
		display: grid;
		gap: 6px;
		font-size: 14px;
	}
	.cal p {
		margin: 0;
	}
	.bar {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 5ch;
		align-items: center;
		gap: 10px;
	}
	.weak,
	.mistakes {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 10px;
	}
	.weak li {
		display: grid;
		gap: 6px;
		font-size: 14px;
	}
	.mistakes li {
		display: grid;
		gap: 8px;
		padding: 12px;
		border: 1px solid var(--dx-line);
		background: var(--dx-sunk);
	}
	.mistakes li.sure {
		border-color: color-mix(in oklch, var(--dx-a2) 40%, var(--dx-line));
	}
	.q {
		font-size: 14.5px;
	}
	.pair {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 12px;
		font-size: 13.5px;
		color: var(--dx-ink-2);
	}
	.pair > div {
		display: grid;
		gap: 2px;
	}
	.row,
	.meta {
		display: flex;
		align-items: center;
		gap: 12px;
		flex-wrap: wrap;
	}
	.grow {
		flex: 1;
	}
</style>
