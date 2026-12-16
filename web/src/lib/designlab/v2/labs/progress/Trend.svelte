<script lang="ts">
	import { EXAM, HISTORY, READY, TODAY, md } from './data.ts';

	/** Readiness over time: the line so far, then a widening cone to the exam if you keep to the plan, over the grade lines. */
	const from = HISTORY[0][0].getTime();
	const span = EXAM.getTime() - from;
	const x = (d: Date) => ((d.getTime() - from) / span) * 100;
	const line = HISTORY.map(([d, s]) => `${x(d)},${100 - s}`).join(' ');
	const t = x(TODAY);
	const cone = `polygon(${t}% ${100 - READY.now.mid}%, 100% ${100 - READY.onPlan.hi}%, 100% ${100 - READY.onPlan.lo}%)`;
</script>

<div class="trend">
	<div class="chart">
		{#each [['A', 90], ['B', 80], ['C', 70], ['D', 60]] as [g, s] (g)}
			<span class="grade" class:goal={g === READY.goal} style:inset-block-start={`${100 - Number(s)}%`}><span class="px">{g}</span></span>
		{/each}
		<span class="dz faint cone" style:clip-path={cone}></span>
		<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
			<polyline points={line} />
			<line class="plan" x1={t} y1={100 - READY.now.mid} x2="100" y2={100 - READY.onPlan.mid} />
		</svg>
		<span class="now" style:inset-inline-start={`${t}%`}><span class="lbl">today {READY.now.mid}%</span></span>
		<span class="end mono" style:inset-block-start={`${100 - READY.onPlan.hi}%`}>{READY.onPlan.lo}–{READY.onPlan.hi}%</span>
	</div>
	<div class="dates mono">
		<span>{md(HISTORY[0][0])}</span><span style:inset-inline-start={`${t}%`}>{md(TODAY)}</span><span class="r">Exam {md(EXAM)}</span>
	</div>
</div>

<style>
	.trend {
		display: grid;
		grid-template-rows: 1fr auto;
		gap: 8px;
		block-size: 100%;
		padding-inline-end: 70px;
	}
	.chart {
		position: relative;
		border-block-end: 1px solid var(--dx-line-3);
		border-inline-start: 1px solid var(--dx-line-2);
	}
	.grade {
		position: absolute;
		inset-inline: 0;
		border-block-start: 1px dashed var(--dx-line-2);
	}
	.grade .px {
		position: absolute;
		inset-inline-end: -22px;
		transform: translateY(-50%);
		font-size: 14px;
		color: var(--dx-ink-3);
	}
	.grade.goal {
		border-block-start-color: var(--dx-accent);
	}
	.grade.goal .px {
		color: var(--dx-accent);
	}
	.cone {
		position: absolute;
		inset: 0;
	}
	svg {
		position: absolute;
		inset: 0;
		inline-size: 100%;
		block-size: 100%;
		overflow: visible;
	}
	polyline,
	line {
		fill: none;
		stroke: var(--dx-accent);
		stroke-width: 2.5;
		vector-effect: non-scaling-stroke;
	}
	line.plan {
		stroke-dasharray: 5 5;
		stroke-width: 1.5;
	}
	.now {
		position: absolute;
		inset-block: 0;
		border-inline-start: 1px solid var(--dx-ink-2);
	}
	.now .lbl {
		position: absolute;
		inset-block-start: 6px;
		inset-inline-start: 8px;
		white-space: nowrap;
		color: var(--dx-ink);
	}
	.end {
		position: absolute;
		inset-inline-start: calc(100% + 30px);
		font-size: 12px;
		white-space: nowrap;
		color: var(--dx-accent);
	}
	.dates {
		position: relative;
		block-size: 16px;
		font-size: 11px;
		color: var(--dx-ink-3);
	}
	.dates span {
		position: absolute;
	}
	.dates span:nth-child(2) {
		transform: translateX(-50%);
	}
	.dates .r {
		inset-inline-end: 0;
	}
</style>
