<script lang="ts">
	import { COUNT, COURSE, GRADES, READY, THIN, md, EXAM } from './data.ts';

	/** Readiness as a grade ladder, A at the top: where you stand now (an honest band), where the plan takes you, and what each grade needs. */
	let { tabs = true }: { tabs?: boolean } = $props();
	let course = $state<'math' | 'thin'>('math');
	/** score → height in rows from the foot: F spans 0–60, every other grade 10 points */
	const rows = (s: number) => (s < 60 ? s / 60 : Math.min(5, 1 + (s - 60) / 10));
	const pct = (s: number) => `${(rows(s) / 5) * 100}%`;
</script>

<div class="ladder">
	{#if tabs}
		<div class="seg">
			<button class:on={course === 'math'} onclick={() => (course = 'math')}>{COURSE.code}</button>
			<button class:on={course === 'thin'} onclick={() => (course = 'thin')}>{THIN.name}</button>
		</div>
	{/if}
	<div class="body" class:thin={course === 'thin'}>
		<div class="letters">
			{#each GRADES as g (g.g)}
				<div class="row" class:goal={g.g === READY.goal}>
					<span class="px g">{g.g}</span>
					<span class="soft">{g.strong ? `${g.strong} of ${COUNT.all} strong` : 'below 60%'}</span>
				</div>
			{/each}
		</div>
		<div class="track">
			{#each GRADES as g (g.g)}<span class="line"></span>{/each}
			{#if course === 'math'}
				<div class="band now" style:inset-block-end={pct(READY.now.lo)} style:block-size={`calc(${pct(READY.now.hi)} - ${pct(READY.now.lo)})`}>
					<span class="dz"></span>
				</div>
				<span class="tagline now-t" style:inset-block-end={pct(READY.now.mid)}><b>Now</b> {READY.now.lo}–{READY.now.hi}%</span>
				<div class="band plan" style:inset-block-end={pct(READY.onPlan.lo)} style:block-size={`calc(${pct(READY.onPlan.hi)} - ${pct(READY.onPlan.lo)})`}>
					<span class="dz faint"></span>
				</div>
				<span class="tagline plan-t" style:inset-block-end={pct(READY.onPlan.mid)}><b>On plan by {md(EXAM)}</b> {READY.onPlan.lo}–{READY.onPlan.hi}%</span>
			{/if}
		</div>
		{#if course === 'thin'}
			<div class="early">
				<span class="px">Too early to say</span>
				<span class="soft">{THIN.seen} of {THIN.of} units seen · {THIN.answers} answers</span>
			</div>
		{/if}
	</div>
	<p class="soft foot">{course === 'math' ? `Based on ${READY.seen} of ${COUNT.all} units · ${READY.answers} answers` : 'A few more units and this fills in.'}</p>
</div>

<style>
	.ladder {
		display: flex;
		flex-direction: column;
		gap: 14px;
		block-size: 100%;
	}
	.seg {
		align-self: flex-start;
	}
	.body {
		position: relative;
		display: grid;
		grid-template-columns: minmax(150px, 0.8fr) 1.4fr;
		flex: 1;
		min-block-size: 0;
	}
	.letters {
		display: grid;
		grid-template-rows: repeat(5, 1fr);
	}
	.row {
		display: flex;
		align-items: center;
		gap: 14px;
		border-block-start: 1px solid var(--dx-line);
	}
	.g {
		inline-size: 34px;
		font-size: 30px;
		color: var(--dx-ink-2);
	}
	.goal .g {
		color: var(--dx-accent);
	}
	.track {
		position: relative;
		display: grid;
		grid-template-rows: repeat(5, 1fr);
		border-inline-start: 1px solid var(--dx-line-2);
	}
	.line {
		border-block-start: 1px solid var(--dx-line);
	}
	.band {
		position: absolute;
		inset-inline-start: 0;
		inline-size: 34%;
		border: 1px solid var(--dx-accent);
	}
	.band .dz {
		position: absolute;
		inset: 0;
	}
	.band.plan {
		border-style: dashed;
	}
	.tagline {
		position: absolute;
		inset-inline-start: calc(34% + 12px);
		transform: translateY(50%);
		font-family: var(--dx-mono);
		font-size: 12px;
		color: var(--dx-ink-2);
		white-space: nowrap;
	}
	.tagline b {
		color: var(--dx-ink);
		font-weight: 600;
	}
	.thin .letters,
	.thin .track {
		opacity: 0.25;
	}
	.early {
		position: absolute;
		inset: 0;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 8px;
	}
	.early .px {
		font-size: 28px;
	}
</style>
