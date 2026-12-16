<script lang="ts">
	import { EXAM, GRADES, READY, gradeOf, md } from './data.ts';

	/** Readiness as a projected score range on a 0–100 line with the grade zones: today's band and where the plan lands. */
	let { compact = false }: { compact?: boolean } = $props();
	const zones = GRADES.map((g, i) => ({ g: g.g, lo: g.min, hi: i ? GRADES[i - 1].min : 100 }));
	const bands = [
		{ id: 'now', label: 'If the exam were today', r: READY.now },
		{ id: 'plan', label: `On plan by ${md(EXAM)}`, r: READY.onPlan }
	];
</script>

<div class="range" class:compact>
	{#if !compact}
		<div class="nums">
			{#each bands as b (b.id)}
				<div>
					<span class="lbl">{b.label}</span>
					<span class="px big">{b.r.lo}–{b.r.hi}<small>%</small></span>
					<span class="soft">{gradeOf(b.r.lo)}{gradeOf(b.r.lo) === gradeOf(b.r.hi) ? '' : ` to ${gradeOf(b.r.hi)}`}</span>
				</div>
			{/each}
		</div>
	{/if}
	<div class="axis">
		{#each zones as z (z.g)}
			<span class="zone" class:goal={z.g === READY.goal} style:inset-inline-start={`${z.lo}%`} style:inline-size={`${z.hi - z.lo}%`}>
				<span class="px zl">{z.g}</span>
			</span>
		{/each}
		{#each bands as b (b.id)}
			<span class="band {b.id}" style:inset-inline-start={`${b.r.lo}%`} style:inline-size={`${b.r.hi - b.r.lo}%`}>
				<span class="dz" class:faint={b.id === 'plan'}></span>
				<span class="mid" style:inset-inline-start={`${((b.r.mid - b.r.lo) / (b.r.hi - b.r.lo)) * 100}%`}></span>
			</span>
		{/each}
	</div>
	<div class="ticks mono">
		{#each [0, 60, 70, 80, 90, 100] as t (t)}<span style:inset-inline-start={`${t}%`}>{t}</span>{/each}
	</div>
	{#if compact}
		<p class="key soft"><span><i class="dz"></i>today {READY.now.lo}–{READY.now.hi}%</span><span><i class="dz faint"></i>on plan {READY.onPlan.lo}–{READY.onPlan.hi}%</span></p>
	{/if}
</div>

<style>
	.range {
		display: grid;
		align-content: center;
		gap: 10px;
		block-size: 100%;
	}
	.nums {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 20px;
		margin-block-end: 28px;
	}
	.nums div {
		display: grid;
		gap: 8px;
	}
	.big {
		font-size: 56px;
	}
	.big small {
		font-size: 26px;
	}
	.axis {
		position: relative;
		block-size: 72px;
		border-block-end: 1px solid var(--dx-line-3);
	}
	.compact .axis {
		block-size: 44px;
	}
	.zone {
		position: absolute;
		inset-block: 0;
		border-inline-start: 1px solid var(--dx-line-2);
	}
	.zone.goal {
		background: color-mix(in oklch, var(--dx-accent) 7%, transparent);
	}
	.zl {
		position: absolute;
		inset-block-start: 4px;
		inset-inline-start: 6px;
		font-size: 16px;
		color: var(--dx-ink-3);
	}
	.goal .zl {
		color: var(--dx-accent);
	}
	.band {
		position: absolute;
		inset-block: 26px 6px;
		border: 1px solid var(--dx-accent);
	}
	.compact .band {
		inset-block: 18px 4px;
	}
	.band.plan {
		border-style: dashed;
	}
	.band .dz {
		position: absolute;
		inset: 0;
	}
	.mid {
		position: absolute;
		inset-block: -6px;
		inline-size: 2px;
		background: var(--dx-ink);
	}
	.ticks {
		position: relative;
		block-size: 14px;
		font-size: 11px;
		color: var(--dx-ink-3);
	}
	.ticks span {
		position: absolute;
		transform: translateX(-50%);
	}
	.key {
		display: flex;
		gap: 18px;
		margin-block-start: 6px;
	}
	.key span {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
	.key i {
		inline-size: 12px;
		block-size: 12px;
	}
</style>
