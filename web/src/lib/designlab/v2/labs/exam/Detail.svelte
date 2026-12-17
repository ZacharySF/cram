<script lang="ts">
	import Button from '#lib/dx/Button.svelte';
	import { BAND_LABEL, bandMask } from '#lib/components/exam/band.ts';
	import { dayStart, shortDate } from '#lib/format.ts';
	import { BANDS, GRAPH, INSIGHTS, PLAN, ROAD } from './data.ts';

	/**
	 * The road's panel for stop `i`, as the page draws it under the road, its buttons inert. `docked`: the tall version
	 * beside the road, which also says when the plan takes it up, its cards and its weakest objectives.
	 */
	let { i, docked = false }: { i: number; docked?: boolean } = $props();
	const s = $derived(ROAD.stops[i]);
	const ids = $derived(s.kind === 'unit' ? [s.unitId] : s.unitIds);
	const when = $derived(PLAN.days.find((d) => d.items.some((it) => it.unitId !== null && ids.includes(it.unitId))));
	const cards = $derived(GRAPH.states.filter((st) => ids.includes(st.unitId)).reduce((n, st) => n + st.cardsTotal, 0));
	const weak = $derived(INSIGHTS.weakObjectives.filter((o) => ids.includes(o.unitId)));
	const title = (id: string) => GRAPH.units.find((u) => u.id === id)?.title;
</script>

<section class="detail" class:docked>
	<header>
		<span class="t">{s.title}</span>
		<span class="dx-label">
			{s.chapter} · <i class="sw {s.state}" style:mask={bandMask(s.state)}></i>{BAND_LABEL[s.state]}{i === ROAD.you ? ' · you are here' : ''}
		</span>
	</header>
	{#if docked}
		<dl>
			<div><dt class="dx-label">In the plan</dt><dd>{when ? shortDate(dayStart(when.day)) : 'Not on a day yet'}</dd></div>
			<div><dt class="dx-label">Cards</dt><dd>{cards}</dd></div>
		</dl>
		{#if weak.length}
			<div class="weak">
				<span class="dx-label">Weakest objectives</span>
				{#each weak as o (o.objective)}<p>{o.objective}</p>{/each}
			</div>
		{/if}
	{/if}
	{#if s.kind === 'checkpoint'}
		<ul class="units">
			{#each s.unitIds as id (id)}
				<li><i class="sw {BANDS.get(id)}" style:mask={bandMask(BANDS.get(id) ?? 'notStarted')}></i>{title(id)}</li>
			{/each}
		</ul>
		<div class="acts">
			<Button variant="primary">Take the checkpoint</Button>
			<Button>Practice quiz</Button>
			<Button variant="quiet">Show on map</Button>
		</div>
	{:else}
		<div class="acts">
			<Button variant="primary">Learn with the tutor</Button>
			<Button>Open unit</Button>
			<Button>Notes</Button>
			<Button>Quiz it</Button>
			<Button>Practise</Button>
			<Button variant="quiet">Show on map</Button>
		</div>
	{/if}
</section>

<style>
	.detail {
		display: grid;
		align-content: start;
		gap: 12px;
		padding: 12px 14px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane-solid);
	}
	.docked {
		gap: 18px;
		padding: 18px;
	}
	header {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 4px 12px;
	}
	.docked header {
		display: grid;
		gap: 8px;
	}
	.t {
		font-size: 15px;
		font-weight: 600;
	}
	.docked .t {
		font-size: 20px;
		line-height: 1.25;
	}
	.dx-label {
		display: inline-flex;
		align-items: center;
		gap: 5px;
	}
	.sw {
		display: inline-block;
		flex: none;
		inline-size: 10px;
		block-size: 10px;
		background: var(--dx-accent);
	}
	.sw.notStarted {
		background: none;
		box-shadow: inset 0 0 0 1px var(--dx-line-3);
	}
	dl {
		display: flex;
		gap: 28px;
		margin: 0;
	}
	dd {
		margin: 2px 0 0;
		font-size: 16px;
	}
	.weak {
		display: grid;
		gap: 6px;
	}
	.weak p {
		margin: 0;
		padding-inline-start: 10px;
		border-inline-start: 2px solid var(--dx-line-3);
		font-size: 13px;
		color: var(--dx-ink-2);
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.units {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
		gap: 4px;
	}
	.docked .units {
		grid-template-columns: 1fr;
	}
	.units li {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 6px 8px;
		border: 1px solid var(--dx-line);
		background: var(--dx-sunk);
		font-size: 13px;
	}
</style>
