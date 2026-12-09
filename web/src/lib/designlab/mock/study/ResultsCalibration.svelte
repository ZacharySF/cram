<script lang="ts">
	import Markdown from '#lib/components/Markdown.svelte';
	import PkButton from '../picked/PkButton.svelte';
	import ResultsFrame from './ResultsFrame.svelte';
	import { MISSES, RESULT, pct } from './study.ts';

	/**
	 * q26 B: how well you know what you know. A chart of every question by how sure you felt (1–10, across) against
	 * right or wrong (two lanes), the "sure" side shaded; one plain line reading it; then the units to work on.
	 */
	const TICKS = Array.from({ length: 10 }, (_, i) => i + 1);
	// questions sharing a lane and a confidence stack vertically around the lane's middle
	const dots = RESULT.questions.map((q, i) => {
		const same = RESULT.questions.filter((p) => p.right === q.right && p.conf === q.conf);
		const k = same.indexOf(q);
		return { n: i + 1, conf: q.conf, right: q.right, dy: (k - (same.length - 1) / 2) * 36 };
	});
	const sure = RESULT.questions.filter((q) => q.conf >= 7);
	const WORK = [
		{ unit: 'Partial derivatives', what: 'The tangent plane and the linearization', misses: MISSES.filter((m) => m.unit === 'Partial derivatives').length },
		{ unit: 'Chain rule', what: 'Plugging values into $dz/dt$ at the end', misses: MISSES.filter((m) => m.unit === 'Chain rule').length }
	];
</script>

<ResultsFrame width={880}>
	<div class="col">
		<header class="head">
			<p class="pk-soft">{pct(RESULT.score)} · {RESULT.right} of {RESULT.questions.length} right</p>
			<h1 class="pk-title">How sure you were, and how it went</h1>
		</header>

		<section class="chart pk-pane">
			<div class="plot">
				{#each ['Right', 'Wrong'] as lane, li (lane)}
					<div class="lane" class:wrong={li === 1}>
						<span class="lname pk-label">{lane}</span>
						<div class="track">
							<div class="zone">{#if li === 0}<span class="pk-label">Sure</span>{/if}</div>
							{#each dots.filter((d) => d.right === (li === 0)) as d (d.n)}
								<span class="dot" style:inset-inline-start={`${((d.conf - 1) / 9) * 100}%`} style:translate={`-50% calc(-50% + ${d.dy}px)`}>{d.n}</span>
							{/each}
						</div>
					</div>
				{/each}
				<div class="axis">
					<span></span>
					<div class="ticks">{#each TICKS as t (t)}<span style:inset-inline-start={`${((t - 1) / 9) * 100}%`}>{t}</span>{/each}</div>
				</div>
				<p class="xlabel pk-faint">How sure you felt, 1 to 10</p>
			</div>
			<p class="read">When you felt sure you were right {sure.filter((q) => q.right).length} of {sure.length} times. The one that got away was the tangent plane, at 8.</p>
		</section>

		<section class="work">
			<h2 class="pk-h2">Units to work on</h2>
			<ul>
				{#each WORK as w (w.unit)}
					<li>
						<span class="u pk-h3">{w.unit}</span>
						<span class="pk-soft"><Markdown text={w.what} inline /></span>
						<span class="pk-faint">{w.misses === 1 ? '1 miss' : `${w.misses} misses`}</span>
					</li>
				{/each}
			</ul>
			<div class="go"><PkButton variant="primary">Review these units</PkButton></div>
		</section>
	</div>
</ResultsFrame>

<style>
	.col {
		display: grid;
		gap: 24px;
	}
	p,
	h1,
	h2,
	ul {
		margin: 0;
	}
	.head {
		display: grid;
		gap: 6px;
	}
	.chart {
		display: grid;
		gap: 18px;
		padding: 26px 30px 22px;
		background: var(--dx-pane-solid);
	}
	.plot {
		display: grid;
	}
	/* 7 and up: from midway between 6 and 7 to the end of the track */
	.zone {
		position: absolute;
		inset-block: 0;
		inset-inline: calc(5.5 / 9 * 100%) -14px;
		padding: 8px 10px;
		background: color-mix(in oklch, var(--dx-accent) 7%, transparent);
		text-align: end;
	}
	.lane {
		position: relative;
		display: grid;
		grid-template-columns: 72px minmax(0, 1fr);
		align-items: center;
		block-size: 96px;
		border-block-end: 1px solid var(--dx-line);
	}
	.lname {
		font-size: 13px;
		color: var(--dx-ink-2);
	}
	.track {
		position: relative;
		block-size: 100%;
		margin-inline: 14px;
	}
	.dot {
		position: absolute;
		inset-block-start: 50%;
		display: inline-grid;
		place-items: center;
		inline-size: 30px;
		block-size: 30px;
		border-radius: 999px;
		background: var(--dx-accent);
		color: var(--dx-ground);
		font: 600 13px / 1 var(--pk-ui);
	}
	.wrong .dot {
		background: var(--dx-pane-solid);
		border: 1.5px solid var(--dx-line-3);
		color: var(--dx-ink);
	}
	.axis {
		display: grid;
		grid-template-columns: 72px minmax(0, 1fr);
		block-size: 26px;
	}
	.ticks {
		position: relative;
		margin-inline: 14px;
	}
	.ticks span {
		position: absolute;
		inset-block-start: 8px;
		translate: -50% 0;
		color: var(--dx-ink-3);
		font-size: 12.5px;
		font-variant-numeric: tabular-nums;
	}
	.xlabel {
		padding-inline-start: 72px;
		font-size: 12.5px;
		text-align: center;
		block-size: 18px;
	}
	.read {
		padding-block-start: 16px;
		border-block-start: 1px solid var(--dx-line);
		font-size: 15px;
	}
	.work {
		display: grid;
		gap: 12px;
	}
	.work ul {
		list-style: none;
		padding: 0;
		border-block-start: 1px solid var(--dx-line);
	}
	.work li {
		display: grid;
		grid-template-columns: 200px minmax(0, 1fr) auto;
		align-items: center;
		gap: 18px;
		min-block-size: 50px;
		border-block-end: 1px solid var(--dx-line);
		font-size: 14.5px;
	}
	.go {
		display: flex;
		justify-content: flex-end;
		padding-block-start: 4px;
	}
</style>
