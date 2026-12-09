<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Timer from '@lucide/svelte/icons/timer';
	import { pct } from '#lib/format.ts';
	import PkButton from '../picked/PkButton.svelte';
	import PkCourseShell from '../people/sharing/PkCourseShell.svelte';
	import PkUnitMap from '../people/sharing/PkUnitMap.svelte';
	import { COURSE, COURSES, EDGES, UNITS } from '../data.ts';
	import CountdownChip from './CountdownChip.svelte';
	import PkHome from './PkHome.svelte';
	import Ring from './Ring.svelte';
	import { sweepAt } from './heat.ts';
	import { EXAM, READY } from './insight.ts';

	/**
	 * q29. A: the course top bar's countdown chip warming through the theme's sweep, drawn on three days side by side
	 * in the bar (12 days cool, 5 warm, 2 hot) over the course. B: two days out, a full-width banner over the map
	 * offering a mock exam. C: home with a big countdown ring per course, the days inside and the ring filled as
	 * far as you're ready.
	 */
	let { k }: { k: 'A' | 'B' | 'C' } = $props();

	const DAYS = [
		{ days: 12, on: 'Tue, Dec 8' },
		{ days: 5, on: 'Tue, Dec 15' },
		{ days: 2, on: 'Fri, Dec 18' }
	];
	const SOON = { ...COURSE, exam: `${EXAM.label} · Thu, Dec 10`, daysLeft: 2 };
</script>

{#snippet map()}
	<section class="screen pk-pane"><PkUnitMap units={UNITS} edges={EDGES} /></section>
{/snippet}

{#if k === 'A'}
	<PkCourseShell>
		{#snippet overlay()}
			<div class="bars">
				{#each DAYS as d (d.days)}
					<header class="bar">
						<span class="course">{COURSE.code}<ChevronDown /></span>
						<CountdownChip days={d.days} label={EXAM.label} />
						<span class="grow"></span>
						<span class="pk-faint on">{d.on}</span>
					</header>
				{/each}
			</div>
		{/snippet}
	</PkCourseShell>
{:else if k === 'B'}
	<PkCourseShell course={SOON}>
		<div class="col">
			<section class="banner" style:--hot={sweepAt(1)}>
				<span class="icon"><Timer /></span>
				<div class="words">
					<h2 class="pk-h2">Exam on Thursday. Take a mock exam now.</h2>
					<p class="pk-soft">Two days to go. One timed run, then the tutor shows what to fix first.</p>
				</div>
				<span class="grow"></span>
				<PkButton variant="quiet">Not now</PkButton>
				<PkButton variant="primary" size="lg" icon={ArrowRight}>Take a mock exam</PkButton>
			</section>
			<div class="rest">{@render map()}</div>
		</div>
	</PkCourseShell>
{:else}
	<PkHome>
		<section class="rings">
			{#each COURSES as c (c.id)}
				{@const ready = READY[c.id]}
				<article class="pane pk-pane">
					<header>
						<h2 class="code">{c.code}</h2>
						<span class="grow"></span>
						<ArrowRight size={16} aria-hidden="true" />
					</header>
					<p class="pk-soft subject">{c.title}</p>
					<div class="big">
						<Ring value={ready} size={216} thick={14}>
							{#if c.daysLeft === null}
								<span class="none">No exam</span>
								<span class="pk-faint sub">keeping it fresh</span>
							{:else}
								<span class="days">{c.daysLeft}</span>
								<span class="pk-soft sub">days to {c.exam.split(' · ')[0]}</span>
							{/if}
						</Ring>
					</div>
					<footer>
						<span class="pk-label">{c.daysLeft === null ? 'No date set' : c.exam.split(' · ')[1]}</span>
						<span class="ready"><b>{pct(ready)}</b> ready</span>
					</footer>
				</article>
			{/each}
		</section>
	</PkHome>
{/if}

<style>
	.grow {
		flex: 1;
	}
	.screen {
		position: absolute;
		inset: 0;
	}

	/* A: three days in the bar's place, over PkCourseShell's own bar */
	.bars {
		position: absolute;
		inset-block-start: 6px;
		inset-inline: 6px;
		z-index: 2;
		block-size: 56px;
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 6px;
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 16px;
		padding: 0 18px 0 16px;
		border: 1px solid var(--dx-line);
		background: var(--dx-pane-solid);
	}
	.course {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font: 600 17px / 1 var(--pk-ui);
		white-space: nowrap;
	}
	.course :global(svg) {
		inline-size: 15px;
		block-size: 15px;
		color: var(--dx-ink-3);
	}
	.on {
		font-size: 13px;
		white-space: nowrap;
	}

	/* B */
	.col {
		block-size: 100%;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		gap: 6px;
	}
	.banner {
		display: flex;
		align-items: center;
		gap: 18px;
		padding: 22px 24px;
		border: 1px solid color-mix(in oklch, var(--hot) 55%, var(--dx-line));
		background: color-mix(in oklch, var(--hot) 8%, var(--dx-pane-solid));
	}
	.icon {
		display: inline-grid;
		place-items: center;
		inline-size: 44px;
		block-size: 44px;
		border-radius: 999px;
		background: var(--hot);
		color: var(--dx-ground);
	}
	.icon :global(svg) {
		inline-size: 22px;
		block-size: 22px;
	}
	.words {
		display: grid;
		gap: 4px;
	}
	.words p {
		margin: 0;
		font-size: 14.5px;
	}
	.rest {
		position: relative;
	}

	/* C */
	.rings {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 6px;
	}
	.pane {
		display: grid;
		gap: 10px;
		padding: 20px 20px 18px;
	}
	.pane header {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.pane header :global(svg) {
		color: var(--dx-ink-3);
	}
	.code {
		margin: 0;
		font: 600 22px / 1.1 var(--pk-ui);
		letter-spacing: -0.01em;
	}
	.subject {
		margin: -6px 0 0;
		font-size: 14px;
	}
	.big {
		display: grid;
		place-items: center;
		padding: 22px 0 18px;
	}
	.days {
		font: 300 64px / 1 var(--pk-ui);
		letter-spacing: -0.03em;
		font-variant-numeric: tabular-nums;
	}
	.none {
		font: 400 24px / 1.2 var(--pk-ui);
	}
	.big :global(.mid) {
		gap: 6px;
	}
	.sub {
		font-size: 13.5px;
	}
	footer {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		padding-block-start: 12px;
		border-block-start: 1px solid var(--dx-line);
	}
	.ready {
		font-size: 14px;
		color: var(--dx-ink-2);
	}
	.ready b {
		color: var(--dx-ink);
		font-weight: 600;
	}
</style>
