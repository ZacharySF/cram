<script lang="ts">
	import Flame from '@lucide/svelte/icons/flame';
	import Meter from '#lib/dx/Meter.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import { minutes } from '#lib/format.ts';
	import PkButton from '../picked/PkButton.svelte';
	import PkHomePane from '../people/accounts/PkHomePane.svelte';
	import Face from '../people/accounts/Face.svelte';
	import { FRIENDS, ME } from '../people/people.ts';
	import { COURSES } from '../data.ts';
	import PkHome from './PkHome.svelte';
	import Ring from './Ring.svelte';
	import { GOAL, STREAK, WEEK, WEEK_MINUTES } from './insight.ts';

	/**
	 * q28 on home. A: a streak number with a small flame in the top row, this week's seven dots under it. B: this
	 * week with friends, a small board of minutes with you highlighted and no rank, zero said kindly. C: no streak,
	 * one weekly minutes goal as a ring that fills.
	 */
	let { k }: { k: 'A' | 'B' | 'C' } = $props();

	const MARKS: Record<string, string[]> = { m251: ['shared'], e214: ['from Priya'] };
	const board = [ME, ...FRIENDS].map((p) => ({ p, min: WEEK_MINUTES[p.id] ?? 0 })).sort((a, b) => b.min - a.min);
	const most = Math.max(...board.map((r) => r.min));
</script>

{#snippet courses(cols: number)}
	<section class="courses" style:--cols={cols}>
		{#each COURSES as c (c.id)}<PkHomePane course={c} marks={MARKS[c.id]} />{/each}
	</section>
{/snippet}

{#if k === 'A'}
	<PkHome>
		{#snippet top()}<span class="streak" title="{STREAK}-day streak"><Flame aria-hidden="true" />{STREAK}</span>{/snippet}
		<section class="week" aria-label="This week">
			<span class="pk-label">This week</span>
			<span class="dots">
				{#each WEEK as d, i (i)}
					<span class="day" class:today={d.today}><span class="dot" class:done={d.done}></span><span class="pk-label">{d.d}</span></span>
				{/each}
			</span>
		</section>
		{@render courses(3)}
	</PkHome>
{:else if k === 'B'}
	<PkHome friends>
		<div class="split">
			{@render courses(2)}
			<section class="board pk-pane" aria-label="This week with friends">
				<header>
					<h2 class="pk-h3">This week with friends</h2>
					<span class="pk-faint">Minutes studied since Monday</span>
				</header>
				<ul>
					{#each board as r (r.p.id)}
						<li class:me={r.p.id === ME.id}>
							<Face p={r.p} size={30} />
							<span class="name">{r.p.id === ME.id ? 'You' : r.p.name.split(' ')[0]}</span>
							{#if r.min}
								<span class="bar"><Meter value={r.min / most} height={6} color={r.p.id === ME.id ? ink.accent : ink.faint} label={`${r.p.name}: ${minutes(r.min)}`} /></span>
								<span class="min">{minutes(r.min)}</span>
							{:else}
								<span class="rest pk-faint">Taking a break</span>
							{/if}
						</li>
					{/each}
				</ul>
			</section>
		</div>
	</PkHome>
{:else}
	<PkHome>
		<section class="goal pk-pane">
			<Ring value={GOAL.done / GOAL.goal} size={112} thick={11}>
				<span class="ring-figure">{GOAL.done / 60} h</span>
			</Ring>
			<div class="goal-words">
				<h2 class="pk-h2">{GOAL.done / 60} of {GOAL.goal / 60} hours this week</h2>
				<p class="pk-soft">Two hours to go by Sunday. About 20 minutes a day gets you there.</p>
			</div>
			<span class="grow"></span>
			<PkButton variant="quiet">Change goal</PkButton>
		</section>
		{@render courses(3)}
	</PkHome>
{/if}

<style>
	.courses {
		display: grid;
		grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
		gap: 6px;
		align-content: start;
	}

	/* A */
	.streak {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		block-size: 32px;
		padding: 0 12px 0 10px;
		margin-inline-start: 6px;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		font: 600 14px / 1 var(--pk-ui);
		font-variant-numeric: tabular-nums;
	}
	.streak :global(svg) {
		inline-size: 16px;
		block-size: 16px;
		color: var(--dx-accent);
	}
	.week {
		justify-self: end;
		display: flex;
		align-items: center;
		gap: 16px;
		margin: -12px 38px 0 0;
		padding: 10px 16px;
		border: 1px solid var(--dx-line);
		background: var(--dx-pane);
	}
	.dots {
		display: flex;
		gap: 10px;
	}
	.day {
		display: grid;
		justify-items: center;
		gap: 4px;
	}
	.day .pk-label {
		font-size: 11px;
	}
	.day.today .pk-label {
		color: var(--dx-ink);
	}
	.dot {
		inline-size: 12px;
		block-size: 12px;
		border-radius: 999px;
		border: 1.5px solid var(--dx-line-3);
	}
	.dot.done {
		border-color: var(--dx-accent);
		background: var(--dx-accent);
	}
	.today .dot {
		box-shadow:
			0 0 0 2px var(--dx-ground),
			0 0 0 3.5px var(--dx-ink-2);
	}

	/* B */
	.split {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 360px;
		gap: 6px;
		align-items: start;
	}
	.board {
		display: grid;
		gap: 16px;
		padding: 20px 20px 18px;
	}
	.board header {
		display: grid;
		gap: 2px;
	}
	.board header .pk-faint {
		font-size: 13px;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 4px;
	}
	li {
		display: grid;
		grid-template-columns: 30px 64px minmax(0, 1fr) 76px;
		align-items: center;
		gap: 10px;
		min-block-size: 44px;
		padding: 0 10px;
		margin-inline: -10px;
		border-radius: 999px;
		font-size: 14px;
	}
	li.me {
		background: color-mix(in oklch, var(--dx-accent) 14%, transparent);
	}
	li.me .name {
		font-weight: 600;
	}
	.min {
		text-align: end;
		font-variant-numeric: tabular-nums;
		color: var(--dx-ink-2);
	}
	li.me .min {
		color: var(--dx-ink);
	}
	.rest {
		grid-column: 3 / -1;
		font-size: 13px;
	}

	/* C */
	.goal {
		display: flex;
		align-items: center;
		gap: 28px;
		padding: 22px 28px 22px 24px;
	}
	.ring-figure {
		font: 300 30px / 1 var(--pk-ui);
		letter-spacing: -0.02em;
	}
	.goal-words {
		display: grid;
		gap: 6px;
	}
	.goal-words p {
		margin: 0;
		font-size: 14.5px;
	}
	.grow {
		flex: 1;
	}
</style>
