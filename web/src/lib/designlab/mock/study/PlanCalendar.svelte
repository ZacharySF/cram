<script lang="ts">
	import { EXAM, FIT, PLAN, PLAN_UNITS, TODAY, toneOf, unitsOf, used, type PlanDay } from './study.ts';

	/**
	 * q24 A: the plan as a month. December, Monday first (Nov 30 – Jan 3); each planned day a square with its
	 * minutes bar (planned of an hour) and one dot per unit it teaches, a hollow dot for the mock exam. Today is
	 * outlined, the exam day's number is ringed; days before today and after the exam stay faint.
	 */
	type Cell = { n: number; month: 'Nov' | 'Dec' | 'Jan'; plan?: PlanDay };
	const cells: Cell[] = [
		{ n: 30, month: 'Nov' },
		...Array.from({ length: 31 }, (_, i): Cell => ({ n: i + 1, month: 'Dec', plan: PLAN.find((d) => d.date === i + 1) })),
		...[1, 2, 3].map((n): Cell => ({ n, month: 'Jan' }))
	];
	const HOUR = 60;
</script>

<section class="screen pk-pane">
	<header class="head">
		<div class="titles">
			<h1 class="pk-title">December</h1>
			<p class="pk-soft">{EXAM.daysLeft} days to {EXAM.label} · {EXAM.day}</p>
		</div>
		<p class="fit"><span class="pk-dot" style:--tone="var(--dx-a2)"></span><strong>{FIT.head}.</strong> It fits, using most of your time.</p>
	</header>

	<ul class="legend">
		{#each PLAN_UNITS as u (u.id)}<li><span class="pk-dot" style:--tone={u.tone}></span>{u.title}</li>{/each}
		<li><span class="hollow"></span>Mock exam</li>
	</ul>

	<div class="grid">
		{#each ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as w (w)}<span class="wd pk-label">{w}</span>{/each}
		{#each cells as c (`${c.month}${c.n}`)}
			{@const d = c.plan}
			{@const off = !d}
			<div class="cell" class:off class:today={c.month === 'Dec' && c.n === TODAY} class:exam={d?.exam}>
				<div class="top">
					<span class="n">{c.n === 1 && c.month !== 'Dec' ? `${c.month} 1` : c.n}</span>
					{#if c.month === 'Dec' && c.n === TODAY}<span class="tag">Today</span>{/if}
					{#if d && !d.exam}<span class="mins pk-faint">{d.available} min</span>{/if}
				</div>
				{#if d?.exam}
					<div class="examday">
						<span class="pk-h3">{EXAM.label}</span>
						<span class="pk-faint">{EXAM.time}</span>
					</div>
				{:else if d}
					<div class="foot">
						<span class="dots">
							{#each unitsOf(d) as u (u)}<span class="pk-dot" style:--tone={toneOf(u)}></span>{/each}
							{#if d.items.some((x) => x.kind === 'mock')}<span class="hollow"></span>{/if}
						</span>
						<span class="bar"><i style:inline-size={`${(used(d) / HOUR) * 100}%`}></i></span>
					</div>
				{/if}
			</div>
		{/each}
	</div>
</section>

<style>
	.screen {
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-rows: auto auto minmax(0, 1fr);
		gap: 18px;
		padding: 28px 32px 28px;
	}
	p,
	ul {
		margin: 0;
	}
	.head {
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 24px;
	}
	.titles {
		display: grid;
		gap: 6px;
	}
	.fit {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		padding: 7px 14px;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		background: var(--dx-sunk);
		color: var(--dx-ink-2);
		font-size: 13.5px;
	}
	.fit strong {
		color: var(--dx-ink);
		font-weight: 600;
	}
	.legend {
		list-style: none;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 6px 20px;
		color: var(--dx-ink-2);
		font-size: 13px;
	}
	.legend li {
		display: inline-flex;
		align-items: center;
		gap: 8px;
	}
	.hollow {
		inline-size: 8px;
		block-size: 8px;
		border-radius: 999px;
		border: 1.5px solid var(--dx-ink);
		flex: none;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
		grid-template-rows: auto repeat(5, minmax(0, 1fr));
		gap: 6px;
		min-block-size: 0;
	}
	.wd {
		padding: 0 2px 2px;
	}
	.cell {
		position: relative;
		display: grid;
		grid-template-rows: auto 1fr;
		padding: 12px 14px 14px;
		border: 1px solid var(--dx-line);
		background: var(--dx-pane-solid);
		min-block-size: 0;
	}
	.cell.off {
		background: transparent;
		border-color: color-mix(in oklch, var(--dx-line) 60%, transparent);
	}
	.cell.off .n {
		color: var(--dx-ink-3);
		font-weight: 400;
	}
	.cell.today {
		border-color: var(--dx-ink);
		box-shadow: inset 0 0 0 1px var(--dx-ink);
	}
	.top {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.n {
		display: inline-grid;
		place-items: center;
		min-inline-size: 30px;
		block-size: 30px;
		margin: -4px 0 0 -6px;
		font: 600 16px / 1 var(--pk-ui);
		font-variant-numeric: tabular-nums;
	}
	.mins {
		margin-inline-start: auto;
		font-size: 12.5px;
	}
	.tag {
		font: 600 12.5px / 1 var(--pk-ui);
	}
	.exam {
		border-color: color-mix(in oklch, var(--dx-accent) 60%, var(--dx-pane-solid));
	}
	.exam .n {
		border: 2px solid var(--dx-accent);
		border-radius: 999px;
	}
	.examday {
		align-self: end;
		display: grid;
		gap: 2px;
		font-size: 13px;
	}
	.foot {
		align-self: end;
		display: grid;
		gap: 10px;
	}
	.dots {
		display: flex;
		align-items: center;
		gap: 6px;
		min-block-size: 9px;
	}
	.dots .pk-dot {
		inline-size: 9px;
		block-size: 9px;
	}
	.bar {
		position: relative;
		display: block;
		block-size: 5px;
		border-radius: 999px;
		background: var(--dx-line);
		overflow: hidden;
	}
	.bar i {
		position: absolute;
		inset-block: 0;
		inset-inline-start: 0;
		border-radius: 999px;
		background: var(--dx-ink-3);
	}
</style>
