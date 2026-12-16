<script lang="ts">
	import { CHAPTERS, LEVEL_WORD, UNITS, chapterPct } from './data.ts';

	/** Readiness as a chapter × unit grid: one dither square per unit, denser = stronger. Point at a square to name it. */
	let { legend = true }: { legend?: boolean } = $props();
	let pickName = $state(UNITS[2].name);
	const pick = $derived(UNITS.find((x) => x.name === pickName)!);
</script>

<div class="heat">
	<div class="grid">
		{#each CHAPTERS as c (c.name)}
			<span class="name">{c.short}</span>
			<div class="cells">
				{#each c.units as x (x.name)}
					<button class="cell" class:picked={pickName === x.name} onmouseenter={() => (pickName = x.name)} onfocus={() => (pickName = x.name)} aria-label={x.name}>
						<span class="dz {x.level}"></span>
					</button>
				{/each}
			</div>
			<span class="mono pct">{Math.round(chapterPct(c) * 100)}%</span>
		{/each}
	</div>
	<div class="foot">
		<span><b>{pick.name}</b> <span class="soft">· {LEVEL_WORD[pick.level]}</span></span>
		{#if legend}
			<span class="legend soft">
				<span><i class="dz strong"></i>strong</span>
				<span><i class="dz shaky"></i>shaky</span>
				<span><i class="dz new"></i>not started</span>
			</span>
		{/if}
	</div>
</div>

<style>
	.heat {
		display: grid;
		grid-template-rows: 1fr auto;
		gap: 14px;
		block-size: 100%;
	}
	.grid {
		display: grid;
		grid-template-columns: auto 1fr auto;
		grid-auto-rows: 1fr;
		align-items: center;
		gap: 8px 14px;
		min-block-size: 0;
	}
	.name {
		font-size: 13px;
		color: var(--dx-ink-2);
		white-space: nowrap;
	}
	.cells {
		display: grid;
		grid-template-columns: repeat(8, 1fr);
		gap: 5px;
		block-size: 100%;
	}
	.cell {
		display: grid;
		padding: 0;
		border: 0;
		background: none;
		cursor: pointer;
		min-block-size: 16px;
	}
	.cell.picked {
		outline: 1px solid var(--dx-ink);
		outline-offset: 2px;
	}
	.pct {
		font-size: 12px;
		color: var(--dx-ink-3);
		text-align: end;
	}
	.foot {
		display: flex;
		justify-content: space-between;
		gap: 12px;
		font-size: 13px;
	}
	.legend {
		display: flex;
		gap: 14px;
	}
	.legend span {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
	.legend i {
		inline-size: 12px;
		block-size: 12px;
	}
</style>
