<script lang="ts" module>
	export type MeterV = 'gauge' | 'bar' | 'numbers' | 'chapters' | 'chip' | 'altitude';
</script>

<script lang="ts">
	import Gauge from '#lib/components/exam/Gauge.svelte';
	import { BAND_LABEL, bandMask } from '#lib/components/exam/band.ts';
	import type { ReadinessBand } from '#lib/api/bindings.ts';
	import { ticks } from '#lib/exam.ts';
	import { BANDS, COUNTS, GRAPH, READY, ROAD } from './data.ts';

	/**
	 * Readiness for the exam as an element of its own, in one of six forms: the real gauge (at `scale`), one bar of a
	 * cell per unit, the numbers alone, a row per chapter, a chip small enough for the header line, or an altitude bar
	 * for the climb. `card` sets it on a pane of its own.
	 */
	let { v, scale = 1, card = true }: { v: MeterV; scale?: number; card?: boolean } = $props();

	const ORDER: ReadinessBand[] = ['strong', 'shaky', 'notStarted'];
	const cells = ticks(GRAPH.readiness).map((t) => t.band);
	const chapters = ROAD.stops.flatMap((s) => (s.kind === 'checkpoint' ? [{ name: s.chapter, bands: s.unitIds.map((id) => BANDS.get(id) ?? 'notStarted') }] : []));
</script>

{#snippet cell(b: ReadinessBand, cls = 'cell')}<i class="{cls} {b}" style:mask={bandMask(b)} title={BAND_LABEL[b]}></i>{/snippet}
{#snippet counts()}
	<ul class="counts">
		{#each ORDER as b (b)}
			<li><span class="n dx-pixel">{COUNTS[b]}</span><span class="dx-label">{@render cell(b, 'sw')}{BAND_LABEL[b].toLowerCase()}</span></li>
		{/each}
	</ul>
{/snippet}

<section class="meter {v}" class:card aria-label="Readiness">
	{#if v === 'gauge'}
		<Gauge readiness={GRAPH.readiness} units={GRAPH.units} {scale} />
	{:else if v === 'bar'}
		<div class="big"><span class="fig dx-pixel">{READY}<small>%</small></span><span class="dx-label">ready now</span></div>
		<div class="track">
			<div class="cells">{#each cells as b, i (i)}{@render cell(b)}{/each}</div>
			<span class="dx-label">{GRAPH.readiness.unitsTotal} units on the exam, one cell each</span>
		</div>
		{@render counts()}
	{:else if v === 'numbers'}
		<div class="big"><span class="fig dx-pixel">{READY}<small>%</small></span><span class="dx-label">ready now</span></div>
		{#each ORDER as b (b)}
			<div class="big"><span class="fig dx-pixel">{COUNTS[b]}</span><span class="dx-label">{@render cell(b, 'sw')}{BAND_LABEL[b].toLowerCase()}</span></div>
		{/each}
	{:else if v === 'chapters'}
		<div class="big"><span class="fig dx-pixel">{READY}<small>%</small></span><span class="dx-label">ready now</span></div>
		<ul class="rows">
			{#each chapters as c (c.name)}
				<li>
					<span class="name">{c.name}</span>
					<span class="cells">{#each c.bands as b, i (i)}{@render cell(b)}{/each}</span>
					<span class="dx-label">{c.bands.filter((b) => b === 'strong').length}/{c.bands.length} strong</span>
				</li>
			{/each}
		</ul>
	{:else if v === 'chip'}
		<span class="fig dx-pixel">{READY}<small>%</small></span>
		<span class="dx-label">ready</span>
		<span class="cells">{#each cells as b, i (i)}{@render cell(b)}{/each}</span>
		<span class="dx-label">{COUNTS.strong} strong · {COUNTS.shaky} shaky · {COUNTS.notStarted} not started</span>
	{:else}
		<div class="big"><span class="fig dx-pixel">{READY}<small>%</small></span><span class="dx-label">of the way up</span></div>
		<div class="cells">{#each cells as b, i (i)}{@render cell(b)}{/each}</div>
		{@render counts()}
	{/if}
</section>

<style>
	.meter {
		display: flex;
		align-items: center;
		gap: 28px;
		min-inline-size: 0;
	}
	.card {
		padding: 18px 22px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane-solid);
	}
	.gauge,
	.chapters,
	.altitude {
		flex-direction: column;
		align-items: stretch;
	}
	.chapters {
		gap: 16px;
	}
	.fig {
		font-size: 44px;
		line-height: 1;
	}
	.fig small {
		font-size: 20px;
	}
	.big {
		display: grid;
		gap: 6px;
	}
	.numbers {
		gap: 0;
	}
	.numbers .big {
		flex: 1;
		padding-inline: 22px;
		border-inline-start: 1px solid var(--dx-line);
	}
	.numbers .big:first-child {
		padding-inline-start: 0;
		border: 0;
	}
	.numbers .fig {
		font-size: 56px;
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
	.cell.notStarted,
	.sw.notStarted {
		background: none;
		box-shadow: inset 0 0 0 1px var(--dx-line-3);
	}
	.sw {
		flex: none;
		inline-size: 11px;
		block-size: 11px;
		background: var(--dx-accent);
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
	.rows {
		display: grid;
		gap: 10px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.rows li {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: 4px 12px;
	}
	.rows .name {
		grid-column: 1 / -1;
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
		font-size: 13px;
	}
	.rows .cell {
		flex: 0 0 18px;
		block-size: 18px;
	}
	.chip {
		gap: 8px;
		padding: 5px 10px;
		border: 1px solid var(--dx-line-2);
	}
	.chip .fig {
		font-size: 18px;
	}
	.chip .fig small {
		font-size: 11px;
	}
	.chip .cells {
		gap: 2px;
		margin-inline: 4px;
	}
	.chip .cell {
		flex: 0 0 7px;
		block-size: 14px;
	}
	.altitude {
		gap: 20px;
		block-size: 100%;
	}
	.altitude .cells {
		flex: 1;
		flex-direction: column-reverse;
	}
	.altitude .cell {
		inline-size: 56px;
		block-size: auto;
	}
	.altitude .counts {
		flex-direction: column;
		gap: 12px;
	}
</style>
