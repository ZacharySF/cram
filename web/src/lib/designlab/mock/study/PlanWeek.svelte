<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import GraduationCap from '@lucide/svelte/icons/graduation-cap';
	import Layers from '@lucide/svelte/icons/layers';
	import Flag from '@lucide/svelte/icons/flag';
	import { minutes } from '#lib/format.ts';
	import PkButton from '../picked/PkButton.svelte';
	import Ring from './Ring.svelte';
	import { EXAM, FIT, PLAN, TODAY, used } from './study.ts';

	/**
	 * q24 C: just this week. Seven big day pills across the top (Mon, Dec 7 – Sun, Dec 13; Monday done, today
	 * filled), today's list below them with Start on the next step, and a ring on the right counting down the days
	 * to the exam (12 of the 28 since the first checkpoint left).
	 */
	const WEEK = [{ date: 7, wd: 'Mon', min: 45 }, ...PLAN.filter((d) => d.date >= TODAY && d.date <= 13).map((d) => ({ date: d.date, wd: d.wd, min: used(d) }))];
	const ICON = { learn: GraduationCap, review: Layers, checkpoint: Flag } as const;
	const items = PLAN[0].items;
	const next = items.findIndex((x) => !x.done);
	const RUN_UP = 28;
</script>

<section class="screen pk-pane">
	<header class="head">
		<h1 class="pk-title">This week</h1>
		<span class="pk-soft">Dec 7 – 13</span>
	</header>

	<ol class="week">
		{#each WEEK as d (d.date)}
			<li class="pill" class:past={d.date < TODAY} class:today={d.date === TODAY}>
				<span class="wd">{d.date === TODAY ? 'Today' : d.wd}</span>
				<span class="n">{d.date}</span>
				<span class="min">{#if d.date < TODAY}<Check />{/if}{d.min} min</span>
			</li>
		{/each}
	</ol>

	<div class="body">
		<section class="list">
			<header class="lh">
				<h2 class="pk-h2">Today</h2>
				<span class="pk-faint">{minutes(used(PLAN[0]))}</span>
			</header>
			<ul>
				{#each items as it, i (i)}
					{@const Icon = ICON[it.kind as keyof typeof ICON]}
					<li class:done={it.done} class:next={i === next}>
						<span class="kind">{#if it.done}<Check />{:else}<Icon />{/if}</span>
						<span class="t">{it.title}</span>
						<span class="m pk-faint">{minutes(it.minutes)}</span>
						<span class="go">{#if i === next}<PkButton variant="primary">Start</PkButton>{/if}</span>
					</li>
				{/each}
			</ul>
		</section>

		<aside class="count">
			<Ring value={EXAM.daysLeft / RUN_UP} size={232} stroke={10}>
				<span class="pk-figure">{EXAM.daysLeft}</span>
				<span class="pk-soft">days left</span>
			</Ring>
			<div class="exam">
				<span class="pk-h3">{EXAM.label}</span>
				<span class="pk-soft">{EXAM.day} · {EXAM.time}</span>
			</div>
			<p class="fit"><span class="pk-dot" style:--tone="var(--dx-a2)"></span><strong>{FIT.head}.</strong> It fits, using most of your time.</p>
		</aside>
	</div>
</section>

<style>
	.screen {
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-rows: auto auto minmax(0, 1fr);
		gap: 28px;
		padding: 32px 40px;
		overflow: hidden;
	}
	p,
	ol,
	ul {
		margin: 0;
	}
	.head {
		display: flex;
		align-items: baseline;
		gap: 14px;
	}
	.week {
		list-style: none;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
		gap: 10px;
	}
	.pill {
		display: grid;
		justify-items: center;
		gap: 4px;
		padding: 18px 8px 16px;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		background: var(--dx-sunk);
	}
	.wd {
		color: var(--dx-ink-2);
		font: 600 13px / 1.2 var(--pk-ui);
	}
	.n {
		font: 300 34px / 1.05 var(--pk-ui);
		letter-spacing: -0.02em;
		font-variant-numeric: tabular-nums;
	}
	.min {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		color: var(--dx-ink-3);
		font-size: 12.5px;
	}
	.min :global(svg) {
		inline-size: 13px;
		block-size: 13px;
		color: var(--dx-accent-ink);
	}
	.past {
		background: transparent;
		border-color: var(--dx-line);
	}
	.past .n {
		color: var(--dx-ink-3);
	}
	.today {
		border-color: var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 16%, var(--dx-sunk));
	}
	.today .wd,
	.today .min {
		color: var(--dx-ink);
	}
	.body {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 340px;
		gap: 56px;
		min-block-size: 0;
	}
	.list {
		display: grid;
		align-content: start;
		gap: 14px;
	}
	.lh {
		display: flex;
		align-items: baseline;
		gap: 12px;
	}
	.list ul {
		list-style: none;
		padding: 0;
		display: grid;
		border-block-start: 1px solid var(--dx-line);
	}
	.list li {
		display: grid;
		grid-template-columns: 36px minmax(0, 1fr) auto 84px;
		align-items: center;
		gap: 16px;
		min-block-size: 68px;
		border-block-end: 1px solid var(--dx-line);
		font-size: 16px;
	}
	.kind {
		display: inline-grid;
		place-items: center;
		inline-size: 36px;
		block-size: 36px;
		border-radius: 999px;
		background: var(--dx-line);
		color: var(--dx-ink-2);
	}
	.kind :global(svg) {
		inline-size: 17px;
		block-size: 17px;
	}
	.next .kind {
		background: color-mix(in oklch, var(--dx-accent) 22%, transparent);
		color: var(--dx-ink);
	}
	.done .kind {
		color: var(--dx-accent-ink);
	}
	.done .t {
		color: var(--dx-ink-3);
		text-decoration: line-through;
		text-decoration-color: var(--dx-line-3);
	}
	.m {
		font-size: 14px;
	}
	.go {
		display: flex;
		justify-content: flex-end;
	}
	.count {
		display: grid;
		justify-items: center;
		align-content: start;
		gap: 22px;
		padding-block-start: 8px;
		text-align: center;
	}
	.exam {
		display: grid;
		gap: 2px;
	}
	.fit {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		color: var(--dx-ink-2);
		font-size: 13.5px;
	}
	.fit strong {
		color: var(--dx-ink);
		font-weight: 600;
	}
</style>
