<script lang="ts" module>
	export type TableV = 'hair' | 'zebra' | 'bare' | 'cards' | 'compact' | 'band' | 'labels' | 'sunk';
</script>

<script lang="ts">
	import { PLAN } from './data.ts';

	/** The study plan as a table in a reply, in style `v`. */
	let { v = 'hair' }: { v?: TableV } = $props();
</script>

{#if v === 'cards'}
	<div class="cards">
		{#each PLAN.rows as [d, f, w] (d)}
			<article>
				<p class="d">{d}</p>
				<p class="f">{f}</p>
				<p class="w">{w}</p>
			</article>
		{/each}
	</div>
{:else}
	<div class="wrap {v}">
		<table>
			<thead><tr>{#each PLAN.head as h (h)}<th>{h}</th>{/each}</tr></thead>
			<tbody>
				{#each PLAN.rows as r (r[0])}
					<tr>{#each r as c, i (i)}<td>{c}</td>{/each}</tr>
				{/each}
			</tbody>
		</table>
	</div>
{/if}

<style>
	table {
		inline-size: 100%;
		border-collapse: collapse;
		font-size: 13.5px;
		line-height: 1.4;
	}
	th {
		text-align: start;
		font-weight: 600;
	}
	th,
	td {
		padding: 6px 8px;
		vertical-align: top;
	}
	/* today: a hairline grid */
	.hair th,
	.hair td {
		border: 1px solid var(--dx-line-2);
	}
	.zebra th {
		border-block-end: 1px solid var(--dx-line-3);
	}
	.zebra tbody tr:nth-child(odd) {
		background: color-mix(in oklch, var(--dx-ink) 5%, transparent);
	}
	.bare th {
		border-block-end: 1px solid var(--dx-line-3);
		color: var(--dx-ink-3);
		font: 400 11px/1.4 var(--dx-mono);
	}
	.bare th:first-child,
	.bare td:first-child,
	.labels th:first-child,
	.labels td:first-child {
		padding-inline-start: 0;
	}
	.compact table {
		font-size: 12.5px;
		line-height: 1.3;
	}
	.compact th,
	.compact td {
		padding: 3px 6px;
		border-block-end: 1px solid var(--dx-line);
	}
	.band th {
		position: relative;
		isolation: isolate;
		padding-block: 7px 9px;
		font: 400 12.5px/1.2 var(--dx-pixel);
		color: var(--dx-ink);
	}
	.band th::after {
		content: '';
		position: absolute;
		z-index: -1;
		inset: auto 0 0;
		block-size: 5px;
		background: var(--dx-accent);
		mask: var(--d6) 0 0 / 4px 4px;
	}
	.band td {
		border-block-end: 1px solid var(--dx-line);
	}
	.labels th {
		color: var(--dx-ink-3);
		font: 400 11px/1.4 var(--dx-mono);
	}
	.labels td {
		border-block-start: 1px solid var(--dx-line-2);
	}
	.labels td:first-child {
		white-space: nowrap;
		font: 500 12px/1.5 var(--dx-mono);
		color: var(--dx-accent-ink);
	}
	.labels td:last-child {
		color: var(--dx-ink-2);
	}
	.sunk {
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line-2);
	}
	.sunk th {
		background: var(--dx-pane-2);
		font: 400 11px/1.4 var(--dx-mono);
		color: var(--dx-ink-2);
		border-block-end: 1px solid var(--dx-line-2);
	}
	.sunk td + td,
	.sunk th + th {
		border-inline-start: 1px solid var(--dx-line);
	}
	.sunk tbody tr + tr td {
		border-block-start: 1px solid var(--dx-line);
	}
	.cards {
		display: grid;
		gap: 6px;
		font-size: 13.5px;
		line-height: 1.35;
	}
	.cards article {
		display: grid;
		grid-template-columns: 96px minmax(0, 1fr);
		gap: 1px 12px;
		padding: 7px 10px;
		background: var(--dx-pane-2);
		border: 1px solid var(--dx-line);
	}
	.d {
		grid-row: span 2;
		font: 500 12px/1.5 var(--dx-mono);
		color: var(--dx-accent-ink);
	}
	.w {
		font-size: 12.5px;
		color: var(--dx-ink-3);
	}
</style>
