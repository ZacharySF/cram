<script lang="ts">
	import Flag from '@lucide/svelte/icons/flag';
	import { EXAM, TODAY_D, dayCount, dow, md, plan, stepLabel, type PlanState } from './data.ts';

	/** The plan as a timeline from Dec 14 to the exam: a column of squares per day (one per step), a now line, today below. */
	let { mode = 'behind' }: { mode?: PlanState } = $props();
	const p = $derived(plan(mode));
	let pick = $state(TODAY_D);
	const day = $derived(p.days[pick]);
</script>

<div class="tl">
	<div class="strip" style:--n={p.days.length + 1}>
		{#each p.days as d (d.d)}
			<button class="col" class:past={d.past} class:sel={pick === d.d} onclick={() => (pick = d.d)} aria-label={`${dow(d.date)} ${md(d.date)}`}>
				<span class="stack">
					{#each d.steps as s (s.name)}
						<span class="sq dz" class:solid={d.past && !d.missed} class:new={d.missed} class:shaky={!d.past && s.kind === 'practice'} class:mark={!!s.tag}></span>
					{/each}
				</span>
				{#if d.date.getDay() === 1}<span class="mono wk">{md(d.date)}</span>{/if}
			</button>
		{/each}
		<span class="col examcol"><span class="stack"><Flag size={16} /></span><span class="mono wk">{md(EXAM)}</span></span>
		<span class="now" style:inset-inline-start={`calc(${TODAY_D} * 100% / var(--n))`}><span class="lbl">now</span></span>
		<span class="end" style:inset-inline-start={`calc(${p.days.findIndex((d) => d.date.getTime() === p.end.getTime()) + 1} * 100% / var(--n))`}
			><span class="lbl">done {md(p.end)}</span></span
		>
	</div>
	<div class="detail pane">
		<p class="head"><span class="lbl">{pick === TODAY_D ? 'Today' : dow(day.date)} · {md(day.date)}</span>
			<span class="mono soft">{day.missed ? 'missed · moved to today' : dayCount(day)}</span></p>
		<div class="items">
			{#each day.steps as s (s.name)}
				<span class="item"><span class="box" class:on={day.past && !day.missed}></span>{stepLabel(s)}{#if s.tag}<span class="tag acc">{s.tag === 'rolled' ? 'from Tue' : 'done early'}</span>{/if}</span>
			{/each}
		</div>
	</div>
</div>

<style>
	.tl {
		display: grid;
		grid-template-rows: auto auto;
		align-content: center;
		gap: 40px;
		block-size: 100%;
	}
	.strip {
		position: relative;
		block-size: 240px;
		display: grid;
		grid-template-columns: repeat(var(--n), 1fr);
		padding-block: 28px 22px;
		border-block-end: 1px solid var(--dx-line-3);
	}
	.col {
		position: relative;
		display: grid;
		padding: 0 2px;
		border: 0;
		background: none;
		color: var(--dx-ink-3);
		cursor: pointer;
	}
	.col.sel {
		background: color-mix(in oklch, var(--dx-ink) 6%, transparent);
	}
	.stack {
		display: flex;
		flex-direction: column-reverse;
		justify-content: flex-start;
		align-items: center;
		gap: 3px;
	}
	.sq {
		inline-size: 100%;
		max-inline-size: 18px;
		aspect-ratio: 1;
	}
	.sq.mark {
		outline: 1.5px solid var(--dx-chat);
		outline-offset: 1px;
	}
	.wk {
		position: absolute;
		inset-block-end: -20px;
		inset-inline-start: 0;
		font-size: 10px;
		white-space: nowrap;
	}
	.examcol {
		color: var(--dx-accent);
	}
	.now,
	.end {
		position: absolute;
		inset-block: 0;
		border-inline-start: 1px solid var(--dx-ink);
	}
	.end {
		border-inline-start: 1px dashed var(--dx-line-3);
	}
	.now .lbl,
	.end .lbl {
		position: absolute;
		inset-block-start: 4px;
		inset-inline-start: 6px;
		white-space: nowrap;
		color: var(--dx-ink);
	}
	.end .lbl {
		color: var(--dx-ink-3);
	}
	.head {
		display: flex;
		justify-content: space-between;
		margin-block-end: 10px;
	}
	.items {
		display: flex;
		flex-wrap: wrap;
		gap: 10px 24px;
	}
	.item {
		display: inline-flex;
		align-items: center;
		gap: 8px;
	}
</style>
