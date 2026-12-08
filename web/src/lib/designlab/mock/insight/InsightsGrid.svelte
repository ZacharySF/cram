<script lang="ts">
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { pct } from '#lib/format.ts';
	import { UNITS } from '../data.ts';
	import { HEAT, WEEKS } from './insight.ts';

	/**
	 * q27 C: a heat grid, units down the side and weeks across, each square dithered as densely as you remember that
	 * unit that week. Squares before a unit was started stay empty hairlines.
	 */
	const level = (r: number) => 0.06 + 0.66 * Math.max(0, (r - 0.3) / 0.7);
</script>

<div class="wrap">
	<header class="head">
		<h1 class="pk-title">Insights</h1>
		<span class="pk-soft">How well you remember each unit, week by week</span>
	</header>

	<div class="grid" style:--weeks={WEEKS.length}>
		<span></span>
		{#each WEEKS as w, i (w)}<span class="pk-label wk" class:this={i === WEEKS.length - 1}>{i === WEEKS.length - 1 ? 'This week' : w}</span>{/each}
		<span class="pk-label now">Now</span>

		{#each UNITS as u (u.id)}
			{@const r = HEAT[u.id].at(-1) ?? null}
			<span class="unit" class:pk-faint={r === null}>{u.title}</span>
			{#each HEAT[u.id] as v, i (i)}
				<span class="cell" class:empty={v === null}>{#if v !== null}<DitherFill ramp="flat" from={0} to={level(v)} cell={3} />{/if}</span>
			{/each}
			<span class="pct" class:pk-faint={r === null}>{r === null ? 'Not started' : pct(r)}</span>
		{/each}
	</div>

	<footer class="key">
		<span class="pk-label">Fading</span>
		{#each [0.35, 0.55, 0.75, 0.95] as v (v)}<span class="cell small"><DitherFill ramp="flat" from={0} to={level(v)} cell={3} /></span>{/each}
		<span class="pk-label">Solid</span>
	</footer>
</div>

<style>
	.wrap {
		padding: 32px 36px 32px;
		display: grid;
		gap: 24px;
	}
	.head {
		display: flex;
		align-items: baseline;
		gap: 18px;
	}
	.grid {
		display: grid;
		grid-template-columns: 240px repeat(var(--weeks), minmax(0, 1fr)) 88px;
		gap: 6px;
		align-items: center;
	}
	.wk,
	.now {
		padding-block-end: 4px;
		text-align: center;
	}
	.wk.this {
		color: var(--dx-ink);
	}
	.now {
		text-align: end;
	}
	.unit {
		font-size: 14px;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.cell {
		position: relative;
		block-size: 40px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-sunk);
	}
	.cell.empty {
		border-color: var(--dx-line);
		background: transparent;
	}
	.pct {
		text-align: end;
		font-size: 14px;
		font-variant-numeric: tabular-nums;
	}
	.pct.pk-faint {
		font-size: 12.5px;
	}
	.key {
		display: flex;
		align-items: center;
		gap: 6px;
		justify-content: flex-end;
	}
	.small {
		inline-size: 26px;
		block-size: 18px;
	}
	.key .pk-label:first-child {
		margin-inline-end: 4px;
	}
	.key .pk-label:last-child {
		margin-inline-start: 4px;
	}
</style>
