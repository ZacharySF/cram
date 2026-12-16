<script lang="ts">
	import { CHAPTERS, chapterPct } from './data.ts';

	/** Readiness as one stacked bar per chapter: strong, shaky, not started, by unit count. */
	const parts = CHAPTERS.map((c) => ({
		c,
		pct: Math.round(chapterPct(c) * 100),
		n: (['strong', 'shaky', 'new'] as const).map((l) => ({ l, k: c.units.filter((x) => x.level === l).length }))
	}));
</script>

<div class="bars">
	{#each parts as p (p.c.name)}
		<div class="row">
			<div class="top">
				<span>{p.c.name}</span>
				<span class="px pct">{p.pct}%</span>
			</div>
			<div class="bar">
				{#each p.n as s (s.l)}
					{#if s.k}<span class="dz {s.l}" style:flex-grow={s.k}></span>{/if}
				{/each}
			</div>
			<span class="soft">{p.n.filter((s) => s.k).map((s) => `${s.k} ${s.l === 'new' ? 'not started' : s.l}`).join(' · ')}</span>
		</div>
	{/each}
</div>

<style>
	.bars {
		display: grid;
		grid-auto-rows: 1fr;
		gap: 10px;
		block-size: 100%;
	}
	.row {
		display: grid;
		align-content: center;
		gap: 6px;
	}
	.top {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
	}
	.pct {
		font-size: 20px;
	}
	.bar {
		display: flex;
		gap: 3px;
		block-size: 16px;
	}
	.bar span {
		flex-basis: 0;
	}
	.soft {
		font-size: 12px;
	}
</style>
