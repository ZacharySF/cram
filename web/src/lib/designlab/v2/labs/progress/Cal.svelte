<script lang="ts">
	import { EXAM, START, TODAY_D, addDays, dow, md, plan, stepLabel, type PlanState } from './data.ts';

	/** The plan as a calendar heat strip, weeks across and weekdays down: denser = more steps that day. Click a day for its list. */
	let { mode = 'behind' }: { mode?: PlanState } = $props();
	const p = $derived(plan(mode));
	let pick = $state(TODAY_D);
	const day = $derived(p.days[pick]);
	const weeks = $derived(Math.floor(p.days.length / 7) + 1);
	const level = (n: number) => (n >= 3 ? 'b14' : n === 2 ? 'b10' : n === 1 ? 'b6' : 'b2');
</script>

<div class="cal">
	<div class="grid-wrap">
		<div class="months mono" style:--w={weeks}>
			{#each Array.from({ length: weeks }, (_, w) => addDays(START, w * 7)) as monday, w (w)}
				<span>{w === 0 || monday.getDate() <= 7 ? md(monday) : ''}</span>
			{/each}
		</div>
		<div class="grid" style:--w={weeks}>
			{#each ['Mon', '', 'Wed', '', 'Fri', '', 'Sun'] as l, i (i)}<span class="wd mono" style:grid-row={i + 1}>{l}</span>{/each}
			{#each p.days as d (d.d)}
				<button
					class="cell"
					class:sel={pick === d.d}
					class:today={d.d === TODAY_D}
					style:grid-row={((d.date.getDay() + 6) % 7) + 1}
					style:grid-column={Math.floor(d.d / 7) + 2}
					onclick={() => (pick = d.d)}
					aria-label={`${dow(d.date)} ${md(d.date)}`}
				>
					<span class="fill" class:missed={d.missed} class:past={d.past && !d.missed} style:mask-image={d.missed ? 'none' : `var(--${level(d.steps.length)})`}></span>
					{#if d.steps.some((s) => s.tag)}<span class="dot"></span>{/if}
				</button>
			{/each}
			<span class="cell exam" style:grid-row={((EXAM.getDay() + 6) % 7) + 1} style:grid-column={Math.floor(p.days.length / 7) + 2}><span class="px">E</span></span>
		</div>
		<p class="key soft"><span>fewer</span>{#each ['b2', 'b6', 'b10', 'b14'] as b (b)}<i style:mask-image={`var(--${b})`}></i>{/each}<span>more steps</span><span class="sp"><i class="dotk"></i>moved by the plan</span></p>
	</div>
	<aside class="pane">
		<p class="lbl">{pick === TODAY_D ? 'Today' : dow(day.date)} · {md(day.date)}</p>
		{#if day.missed}
			<p class="soft">Missed. Its step moved to today.</p>
		{:else}
			<ul>
				{#if !day.past}<li><span class="box"></span>Review {day.cards} cards</li>{/if}
				{#each day.steps as s (s.name)}
					<li><span class="box" class:on={day.past}></span><span class="t">{stepLabel(s)}</span>{#if s.tag}<span class="tag acc">{s.tag === 'rolled' ? 'from Tue' : 'early'}</span>{/if}</li>
				{/each}
			</ul>
		{/if}
		<p class="mono soft end">done by {md(p.end)}</p>
	</aside>
</div>

<style>
	.cal {
		display: grid;
		grid-template-columns: 1.6fr 1fr;
		gap: 18px;
		block-size: 100%;
	}
	.grid-wrap {
		display: grid;
		grid-template-rows: auto 1fr auto;
		gap: 8px;
	}
	.months {
		display: grid;
		grid-template-columns: 34px repeat(var(--w), 1fr);
		gap: 5px;
		font-size: 11px;
		color: var(--dx-ink-3);
	}
	.months span:first-child {
		grid-column: 2;
	}
	.grid {
		display: grid;
		grid-template-columns: 34px repeat(var(--w), 1fr);
		grid-template-rows: repeat(7, 1fr);
		gap: 5px;
	}
	.wd {
		grid-column: 1;
		align-self: center;
		font-size: 10px;
		color: var(--dx-ink-3);
	}
	.cell {
		position: relative;
		padding: 0;
		border: 1px solid var(--dx-line);
		background: none;
		cursor: pointer;
	}
	.fill {
		position: absolute;
		inset: 2px;
		background: var(--dx-accent);
		mask: 0 0 / 9px 9px repeat;
	}
	.fill.past {
		background: var(--dx-ink-3);
	}
	.fill.missed {
		background: none;
		background-image: linear-gradient(to top right, transparent calc(50% - 1px), var(--dx-ink-3) 50%, transparent calc(50% + 1px));
	}
	.cell.today {
		border-color: var(--dx-ink);
	}
	.cell.sel {
		outline: 1px solid var(--dx-ink-2);
		outline-offset: 2px;
	}
	.dot {
		position: absolute;
		inset-block-start: 3px;
		inset-inline-end: 3px;
		inline-size: 7px;
		block-size: 7px;
		background: var(--dx-chat);
	}
	.exam {
		display: grid;
		place-items: center;
		border-color: var(--dx-accent);
		color: var(--dx-accent);
		font-size: 18px;
	}
	.key {
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: 12px;
	}
	.key i {
		inline-size: 12px;
		block-size: 12px;
		background: var(--dx-accent);
		mask: 0 0 / 6px 6px repeat;
	}
	.key .sp {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		margin-inline-start: 18px;
	}
	.key i.dotk {
		mask: none;
		inline-size: 7px;
		block-size: 7px;
		background: var(--dx-chat);
	}
	aside {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	ul {
		display: grid;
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
	.end {
		margin-block-start: auto;
	}
</style>
