<script lang="ts">
	import { TODAY_D, dayCount, dow, md, plan, stepLabel, type PlanState } from './data.ts';

	/** The plan as a checklist agenda: yesterday's fate, today to tick off, the next days below, the rest as one count. */
	let { mode = 'behind', show = 5 }: { mode?: PlanState; show?: number } = $props();
	const p = $derived(plan(mode));
	const yesterday = $derived(p.days[TODAY_D - 1]);
	const later = $derived(p.days.slice(TODAY_D + show).reduce((s, d) => s + d.steps.filter((x) => x.kind !== 'practice').length, 0));
	let ticked = $state<string[]>([]);
	const toggle = (k: string) => (ticked = ticked.includes(k) ? ticked.filter((x) => x !== k) : [...ticked, k]);
</script>

<div class="agenda">
	<p class="yday soft">
		<span class="mono">{dow(yesterday.date)} {md(yesterday.date)}</span>
		{#if yesterday.missed}
			<span>Missed · moved to today</span>
		{:else}
			<span>Done · {yesterday.steps.filter((s) => s.tag === 'early').length} early</span><span class="tag acc">ahead by 2</span>
		{/if}
	</p>
	{#each p.days.slice(TODAY_D, TODAY_D + show) as d (d.d)}
		<section class:today={d.d === TODAY_D}>
			<p class="dh">
				<b>{d.d === TODAY_D ? 'Today' : d.d === TODAY_D + 1 ? 'Tomorrow' : dow(d.date)}</b>
				<span class="mono soft">{md(d.date)} · {dayCount(d)}</span>
			</p>
			{#each [{ name: `Review ${d.cards} cards`, tag: undefined }, ...d.steps.map((s) => ({ name: stepLabel(s), tag: s.tag }))] as row (row.name)}
				{@const k = `${d.d}:${row.name}`}
				<button class="row" class:done={ticked.includes(k)} onclick={() => toggle(k)}>
					<span class="box" class:on={ticked.includes(k)}></span>
					<span class="t">{row.name}</span>
					{#if row.tag === 'rolled'}<span class="tag acc">from Tue</span>{/if}
				</button>
			{/each}
		</section>
	{/each}
	<p class="later mono soft">Later · {later} steps · done by {md(p.end)}</p>
</div>

<style>
	.agenda {
		display: flex;
		flex-direction: column;
		gap: 14px;
		block-size: 100%;
		max-inline-size: 760px;
		margin-inline: auto;
		overflow: hidden;
	}
	.yday {
		display: flex;
		align-items: center;
		gap: 12px;
		padding-block-end: 10px;
		border-block-end: 1px dashed var(--dx-line-2);
	}
	section {
		display: grid;
	}
	.dh {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 12px;
		padding-block-end: 4px;
	}
	.dh b {
		font-weight: 600;
	}
	.today .dh b {
		font-family: var(--dx-pixel);
		font-size: 22px;
		font-weight: 400;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 7px 0;
		border: 0;
		border-block-end: 1px solid var(--dx-line);
		background: none;
		color: var(--dx-ink);
		font: inherit;
		text-align: start;
		cursor: pointer;
	}
	section:not(.today) .row {
		padding-block: 3px;
		color: var(--dx-ink-2);
		font-size: 13px;
	}
	.row .t {
		flex: 1;
	}
	.row.done .t {
		color: var(--dx-ink-3);
	}
	.later {
		margin-block-start: auto;
	}
</style>
