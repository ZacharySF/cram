<script lang="ts">
	import { CHAPTERS, EXAM, TODAY_D, addDays, dayCount, dow, md, plan, stepLabel, type Day, type PlanState } from './data.ts';

	/** The plan as three lanes: Today in full, the next four days, then later weeks as counts. */
	let { mode = 'behind' }: { mode?: PlanState } = $props();
	const p = $derived(plan(mode));
	const next = $derived(p.days.slice(TODAY_D + 1, TODAY_D + 5));
	const chapterOf = (name: string) => CHAPTERS.find((c) => c.units.some((x) => x.name === name) || c.short === name)?.short;
	const weeks = $derived.by(() => {
		const out: { from: Date; days: Day[] }[] = [];
		for (const d of p.days.slice(TODAY_D + 5)) {
			const monday = addDays(d.date, -((d.date.getDay() + 6) % 7));
			const w = out.at(-1);
			if (w && w.from.getTime() === monday.getTime()) w.days.push(d);
			else out.push({ from: monday, days: [d] });
		}
		return out;
	});
	const learnCount = (days: Day[]) => days.reduce((s, d) => s + d.steps.filter((x) => x.kind !== 'practice').length, 0);
	const topics = (days: Day[]) => [...new Set(days.flatMap((d) => d.steps.map((x) => chapterOf(x.name) ?? x.name)))].join(', ');
	const done = $derived(mode === 'ahead' ? p.days[1].steps.filter((x) => x.tag === 'early') : []);
</script>

<div class="lanes">
	<section class="lane today">
		<p class="head"><span class="lbl">Today</span><span class="mono soft">{dow(p.today.date)} {md(p.today.date)}</span></p>
		<ul>
			<li><span class="box"></span>Review {p.today.cards} cards</li>
			{#each p.today.steps as s (s.name)}
				<li><span class="box"></span><span class="t">{stepLabel(s)}</span>{#if s.tag === 'rolled'}<span class="tag acc">from Tue</span>{/if}</li>
			{/each}
			{#each done as s (s.name)}
				<li class="did"><span class="box on"></span><span class="t">{stepLabel(s)}</span><span class="tag acc">done early</span></li>
			{/each}
		</ul>
		<span class="btn begin">Begin</span>
	</section>
	<section class="lane">
		<p class="head"><span class="lbl">Next</span></p>
		{#each next as d (d.d)}
			<div class="day">
				<p class="dh"><b>{dow(d.date)}</b><span class="mono soft">{dayCount(d)}</span></p>
				{#each d.steps as s (s.name)}<p class="soft">{stepLabel(s)}</p>{/each}
			</div>
		{/each}
	</section>
	<section class="lane">
		<p class="head"><span class="lbl">Later</span><span class="mono soft">done by {md(p.end)}</span></p>
		{#each weeks as w (w.from.getTime())}
			<div class="week">
				<span class="mono wk">{md(w.days[0].date)}</span>
				<span class="soft">{topics(w.days)}</span>
				<span class="mono n">{learnCount(w.days) || ''}</span>
			</div>
		{/each}
		<div class="week exam"><span class="mono wk">{md(EXAM)}</span><b>Exam</b><span></span></div>
	</section>
</div>

<style>
	.lanes {
		display: grid;
		grid-template-columns: 1.25fr 1fr 1fr;
		gap: 14px;
		block-size: 100%;
		min-block-size: 0;
	}
	.lane {
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 16px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane);
		overflow: hidden;
	}
	.lane.today {
		border-color: var(--dx-line-3);
	}
	.head {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		padding-block-end: 8px;
		border-block-end: 1px solid var(--dx-line);
	}
	ul {
		display: grid;
		gap: 2px;
		padding: 0;
		list-style: none;
	}
	li {
		display: flex;
		align-items: center;
		gap: 10px;
		padding-block: 8px;
		border-block-end: 1px solid var(--dx-line);
	}
	li .t {
		flex: 1;
	}
	li.did {
		color: var(--dx-ink-3);
	}
	.begin {
		align-self: start;
		margin-block-start: auto;
	}
	.day {
		display: grid;
		gap: 2px;
	}
	.dh {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
	}
	.dh b {
		font-weight: 600;
	}
	.day .soft {
		font-size: 12.5px;
	}
	.week {
		display: grid;
		grid-template-columns: 56px 1fr auto;
		gap: 10px;
		align-items: baseline;
		padding-block: 5px;
		border-block-end: 1px solid var(--dx-line);
	}
	.week .soft {
		font-size: 12.5px;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.wk,
	.n {
		font-size: 11px;
		color: var(--dx-ink-3);
	}
	.exam b {
		color: var(--dx-accent);
		font-weight: 600;
	}
</style>
