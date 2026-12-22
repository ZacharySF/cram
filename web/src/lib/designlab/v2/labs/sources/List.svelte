<script lang="ts">
	import ArrowDownUp from '@lucide/svelte/icons/arrow-down-up';
	import CalendarRange from '@lucide/svelte/icons/calendar-range';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import Layers from '@lucide/svelte/icons/layers';
	import ListFilter from '@lucide/svelte/icons/list-filter';
	import Row from './Row.svelte';
	import Thumb from './Thumb.svelte';
	import { SOURCES, TOTAL, groupBy, stackRuns, type Group, type Row as RowT, type Src } from './data.ts';
	import type { Grouping, Look, Photos, RowStyle } from './spec.ts';
	import { getUi } from './ui.ts';

	/**
	 * His seven sources, organised as `group` says (one list, a heading per type, a box per type, a heading per day),
	 * each drawn by Row in `row` style; the four numbered photos as `photos` says (a row each, one row that opens, one
	 * row with the pictures, picture tiles). The bar above sorts, filters and groups.
	 */
	let { group, row, photos, look }: { group: Grouping; row: RowStyle; photos: Photos; look: Look } = $props();
	const ui = getUi();

	const groups: Group[] = $derived(group === 'flat' ? [{ key: 'all', label: '', items: SOURCES }] : groupBy(SOURCES, group === 'day' ? 'day' : 'type'));
	const isPhoto = (s: Src) => s.ext === 'jpeg';
</script>

{#snippet rows(items: Src[], card: boolean)}
	{@const list: RowT[] = photos === 'rows' ? items : photos === 'tiles' ? items.filter((s) => !isPhoto(s)) : stackRuns(items)}
	{#each list as r (r.id)}
		<Row {r} style={row} {look} {photos} {card} />
		{#if 'items' in r && photos === 'stack' && ui.stack}
			{#each r.items as p (p.id)}<Row r={p} style={row} {look} photos="rows" sub />{/each}
		{/if}
	{/each}
{/snippet}

{#snippet tiles(items: Src[])}
	<div class="tiles">
		{#each items.filter(isPhoto) as p (p.id)}
			<figure class="tile">
				<Thumb src={p} w={150} h={112} />
				<figcaption><span class="tn">{p.name}</span><span class="ts">{p.size}</span><Ellipsis /></figcaption>
			</figure>
		{/each}
	</div>
{/snippet}

<div class="sources">
	<div class="tools">
		{#if group === 'flat'}
			<span class="box"></span>
			<span class="dx-chip"><ArrowDownUp />Newest<ChevronDown /></span>
			<span class="dx-chip"><ListFilter />All · {SOURCES.length}<ChevronDown /></span>
			<span class="dx-chip"><CalendarRange />By date</span>
		{:else}
			<span class="dx-chip"><Layers />Group: {group === 'day' ? 'Day added' : 'Type'}<ChevronDown /></span>
			<span class="dx-chip"><ArrowDownUp />Newest<ChevronDown /></span>
		{/if}
		<span class="count">{SOURCES.length} sources · {TOTAL}</span>
	</div>

	{#if group === 'shelves'}
		<div class="shelves">
			{#each groups as g (g.key)}
				<section class="shelf">
					<h3 class="gh"><span>{g.label}</span><span class="n">{g.items.length}</span></h3>
					<ul class="cards">{@render rows(g.items, true)}</ul>
					{#if photos === 'tiles' && g.items.some(isPhoto)}{@render tiles(g.items)}{/if}
				</section>
			{/each}
		</div>
	{:else}
		<ul class="list">
			{#each groups as g (g.key)}
				{#if g.label}<li class="gh"><span>{g.label}</span><span class="n">{g.items.length}</span></li>{/if}
				{@render rows(g.items, false)}
				{#if photos === 'tiles' && g.items.some(isPhoto)}<li class="tileli">{@render tiles(g.items)}</li>{/if}
			{/each}
		</ul>
	{/if}
</div>

<style>
	.sources {
		display: grid;
		gap: 18px;
		align-content: start;
		min-inline-size: 0;
	}
	.tools {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-block-end: -4px;
	}
	.tools :global(svg) {
		inline-size: 12px;
		block-size: 12px;
	}
	.tools .dx-chip {
		min-block-size: 28px;
		padding-inline: 9px;
		font-size: 12px;
	}
	.box {
		inline-size: 16px;
		block-size: 16px;
		margin-inline: 3px 4px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r-sm);
		background: var(--dx-sunk);
	}
	.count {
		margin-inline-start: auto;
		font: 12px var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.gh {
		display: flex;
		align-items: baseline;
		gap: 8px;
		margin: 0;
		font: 400 12.5px var(--dx-mono);
		color: var(--dx-ink-2);
	}
	.n {
		color: var(--dx-ink-3);
	}
	/* a type's heading inside the one list: a band across it, a hairline above all but the first */
	.list .gh {
		padding: 8px 16px;
		background: color-mix(in oklch, var(--dx-ink) 3.5%, transparent);
		border-block: 1px solid var(--dx-line);
	}
	.list .gh:first-child {
		border-block-start: 0;
	}
	.list .gh + :global(.row) {
		border-block-start: 0;
	}
	.tileli {
		padding: 14px 16px 16px;
	}
	.list,
	.cards {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.list {
		border: 1px solid var(--dx-line);
		background: color-mix(in oklch, var(--dx-sunk) 50%, transparent);
	}
	.shelves {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 14px;
		align-items: start;
	}
	.shelf {
		display: grid;
		gap: 10px;
		padding: 12px;
		border: 1px solid var(--dx-line);
		background: color-mix(in oklch, var(--dx-sunk) 40%, transparent);
		min-block-size: 150px;
		align-content: start;
	}
	.cards {
		display: grid;
		gap: 8px;
	}
	.tiles {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
		gap: 12px;
	}
	.tile {
		display: grid;
		gap: 6px;
		margin: 0;
	}
	.tile > :global(.thumb) {
		inline-size: 100% !important;
	}
	.tile figcaption {
		display: flex;
		align-items: center;
		gap: 8px;
		font: 12px var(--dx-mono);
		color: var(--dx-ink-2);
	}
	.tn {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.ts {
		flex: none;
		color: var(--dx-ink-3);
	}
	.tile figcaption :global(svg) {
		flex: none;
		margin-inline-start: auto;
		inline-size: 14px;
		block-size: 14px;
		color: var(--dx-ink-3);
	}
</style>
