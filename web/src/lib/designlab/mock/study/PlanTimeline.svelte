<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import { minutes } from '#lib/format.ts';
	import { EXAM, FIT, PLAN, used } from './study.ts';

	/**
	 * q24 B: the plan as one vertical timeline in four stretches (Today, Tomorrow, This week, Before the exam), each a
	 * short list of what to do with its minutes and a tick circle that fills as you go; the exam closes the line.
	 * The summary (days left, how well it fits) sits to the left.
	 */
	type Row = { title: string; minutes: number; done?: boolean };
	const GROUPS: { when: string; dates: string; rows: Row[] }[] = [
		{ when: 'Today', dates: 'Tue, Dec 8', rows: PLAN[0].items },
		{ when: 'Tomorrow', dates: 'Wed, Dec 9', rows: PLAN[1].items },
		{
			when: 'This week',
			dates: 'Thu, Dec 10 – Sun, Dec 13',
			rows: [
				{ title: 'Finish Gradient & directional derivative, then its checkpoint', minutes: 35 },
				{ title: 'Vector functions, then its checkpoint', minutes: 30 },
				{ title: 'Start Lagrange multipliers', minutes: 65 },
				{ title: 'Review, a little each day', minutes: 50 }
			]
		},
		{
			when: 'Before the exam',
			dates: 'Mon, Dec 14 – Sat, Dec 19',
			rows: [
				{ title: 'Finish Lagrange multipliers, then its checkpoint', minutes: 35 },
				{ title: 'Double integrals, then its checkpoint', minutes: 65 },
				{ title: 'Mock exam on Thursday', minutes: 45 },
				{ title: 'Consolidate fading units on Saturday', minutes: 40 },
				{ title: 'Review, a little each day', minutes: 100 }
			]
		}
	];
	const left = PLAN[0].items.filter((x) => !x.done).reduce((s, x) => s + x.minutes, 0);
</script>

<section class="screen pk-pane">
	<aside class="summary">
		<h1 class="pk-title">Plan</h1>
		<div class="count">
			<span class="pk-figure">{EXAM.daysLeft}</span>
			<span class="pk-soft">days to {EXAM.label}<br />{EXAM.day}</span>
		</div>
		<div class="fit">
			<p><span class="pk-dot" style:--tone="var(--dx-a2)"></span><strong>{FIT.head}.</strong></p>
			<p class="pk-soft">{FIT.body}</p>
		</div>
		<p class="pk-faint small">{minutes(left)} left today of {minutes(used(PLAN[0]))}.</p>
	</aside>

	<ol class="line">
		{#each GROUPS as g, gi (g.when)}
			<li class="group" class:now={gi === 0}>
				<span class="node" aria-hidden="true"></span>
				<header>
					<h2 class="pk-h2">{g.when}</h2>
					<span class="pk-faint">{g.dates} · {minutes(g.rows.reduce((s, r) => s + r.minutes, 0))}</span>
				</header>
				<ul>
					{#each g.rows as r, i (i)}
						<li class:done={r.done}>
							<span class="tick">{#if r.done}<Check />{/if}</span>
							<span class="t">{r.title}</span>
							<span class="m pk-faint">{minutes(r.minutes)}</span>
						</li>
					{/each}
				</ul>
			</li>
		{/each}
		<li class="group exam">
			<span class="node" aria-hidden="true"></span>
			<header>
				<h2 class="pk-h2">{EXAM.label}</h2>
				<span class="pk-faint">{EXAM.day} · {EXAM.time}</span>
			</header>
		</li>
	</ol>
</section>

<style>
	.screen {
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-columns: 300px minmax(0, 720px);
		justify-content: center;
		gap: 72px;
		padding: 32px 40px;
		overflow: hidden;
	}
	p,
	ol,
	ul {
		margin: 0;
	}
	.summary {
		display: grid;
		align-content: start;
		gap: 28px;
	}
	.count {
		display: flex;
		align-items: center;
		gap: 16px;
		line-height: 1.35;
	}
	.fit {
		display: grid;
		gap: 6px;
		padding-block-start: 20px;
		border-block-start: 1px solid var(--dx-line);
		font-size: 14px;
	}
	.fit p:first-child {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.fit strong {
		font-weight: 600;
	}
	.small {
		font-size: 13px;
	}
	.line {
		position: relative;
		list-style: none;
		padding: 4px 0 0 34px;
		display: grid;
		align-content: start;
		gap: 18px;
	}
	.line::before {
		content: '';
		position: absolute;
		inset-block: 12px 22px;
		inset-inline-start: 7px;
		inline-size: 1px;
		background: var(--dx-line-2);
	}
	.group {
		position: relative;
		display: grid;
		gap: 8px;
	}
	.node {
		position: absolute;
		inset-inline-start: -34px;
		inset-block-start: 5px;
		inline-size: 15px;
		block-size: 15px;
		border-radius: 999px;
		border: 1px solid var(--dx-line-3);
		background: var(--dx-pane-solid);
	}
	.now .node {
		border: 4px solid var(--dx-accent);
		background: var(--dx-ground);
	}
	.exam .node {
		border: 2px solid var(--dx-accent);
		box-shadow: 0 0 0 4px color-mix(in oklch, var(--dx-accent) 22%, transparent);
	}
	header {
		display: flex;
		align-items: baseline;
		gap: 12px;
	}
	header .pk-faint {
		font-size: 13px;
	}
	.group:not(.now) .pk-h2 {
		font-size: 17px;
	}
	ul {
		list-style: none;
		padding: 0;
		display: grid;
		border-block-start: 1px solid var(--dx-line);
	}
	ul li {
		display: grid;
		grid-template-columns: 18px minmax(0, 1fr) auto;
		align-items: center;
		gap: 12px;
		min-block-size: 34px;
		border-block-end: 1px solid var(--dx-line);
		font-size: 14px;
	}
	.now ul li {
		min-block-size: 40px;
		font-size: 15px;
	}
	.tick {
		display: inline-grid;
		place-items: center;
		inline-size: 18px;
		block-size: 18px;
		border-radius: 999px;
		border: 1.5px solid var(--dx-line-3);
	}
	.done .tick {
		border-color: var(--dx-accent);
		background: var(--dx-accent);
		color: var(--dx-ground);
	}
	.tick :global(svg) {
		inline-size: 12px;
		block-size: 12px;
		stroke-width: 3;
	}
	.done .t {
		color: var(--dx-ink-3);
		text-decoration: line-through;
		text-decoration-color: var(--dx-line-3);
	}
	.m {
		font-size: 13px;
		font-variant-numeric: tabular-nums;
	}
</style>
