<script lang="ts">
	import { tick } from 'svelte';
	import Check from '@lucide/svelte/icons/check';
	import Star from '@lucide/svelte/icons/star';
	import Undo2 from '@lucide/svelte/icons/undo-2';
	import ChevronsRight from '@lucide/svelte/icons/chevrons-right';
	import { KIND_ICON as ICON } from '#lib/components/crunch/kinds.ts';
	import type { CourseStore } from '#lib/api/events.svelte.ts';
	import type { Plan, PlanItem, PlanItemKind } from '#lib/api/bindings.ts';
	import { learnWithTutor, newQuiz, openNotes, openProveIt, openShaky, practice, reviewUnits, startPriming } from '#lib/actions.ts';
	import { reducedMotion } from '#lib/dx/dither.ts';
	import { dayStart, shortDate, time, weekday } from '#lib/format.ts';
	import { PLAN_KIND_LABEL } from '#lib/model.ts';
	import { counts, left, snake, status, stops } from '#lib/plan.ts';
	import { comfort } from '#lib/comfort/comfort.svelte.ts';
	import { paceStop } from '#lib/comfort/calm.ts';

	/**
	 * The plan as a road: every day a stop, you on today's, the road behind you solid and ahead dashed, winding in rows.
	 * Each stop counts its steps by kind (never time); a stop before today says what the plan just absorbed (units
	 * missed and rolled forward, or done early with the rest moved up). The first rows show; the rest on request,
	 * remembered. Picking a stop lists that day's steps below, startable as on the old day lanes.
	 */
	let { store, plan, examPassed }: { store: CourseStore; plan: Plan; examPassed: boolean } = $props();
	const g = $derived(store.graph.value!);

	const line = $derived(status(plan, examPassed, comfort.calm));
	const all = $derived(stops(plan));
	const you = $derived(all.findIndex((s) => s.kind === 'day' && s.index === 0));

	const VIEW_KEY = 'cram.plan.view';
	let everyDay = $state(localStorage.getItem(VIEW_KEY) === 'all');
	function setEveryDay(v: boolean) {
		everyDay = v;
		localStorage.setItem(VIEW_KEY, v ? 'all' : 'soon');
	}

	/** room for the U-turns at the row ends, which bulge out by half a row */
	const PAD = 64;
	const ROW = 120;
	const TOP = 34;
	const ROWS = 3;
	let width = $state(1000);
	const per = $derived(Math.max(3, Math.min(10, Math.floor((width - 2 * PAD) / 140) + 1)));
	const shown = $derived(everyDay ? all.length : Math.min(all.length, ROWS * per));
	const hidden = $derived(all.length - shown);
	/** the more / fewer stop at the end of the road, when there is anything to fold */
	const toggle = $derived(all.length > ROWS * per);
	const slots = $derived(snake(shown + (toggle ? 1 : 0), per));
	const x = (col: number) => PAD + (col * (width - 2 * PAD)) / (per - 1);
	const y = (row: number) => TOP + row * ROW;
	const height = $derived(y(slots.length ? slots[slots.length - 1].row : 0) + 86);

	/** The road through slots `from`…`to`: straight along a row, a half circle round the end into the next. */
	function road(from: number, to: number): string {
		if (to <= from || !slots[from]) return '';
		let d = `M ${x(slots[from].col)} ${y(slots[from].row)}`;
		for (let i = from + 1; i <= to && i < slots.length; i++) {
			const p = slots[i - 1];
			const c = slots[i];
			d += c.row === p.row ? ` L ${x(c.col)} ${y(c.row)}` : ` A ${ROW / 2} ${ROW / 2} 0 0 ${p.col === per - 1 ? 1 : 0} ${x(c.col)} ${y(c.row)}`;
		}
		return d;
	}

	let picked = $state(-1);
	const sel = $derived(picked >= 0 && picked < shown ? picked : you);
	const stop = $derived(all[sel]);
	let detail = $state<HTMLElement>();
	/** picks a stop and brings its steps into view, which may sit below the fold under a long road */
	async function pick(i: number) {
		picked = i;
		await tick();
		detail?.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
	}

	const dayName = (index: number, ms: number) => (index === 0 ? 'Today' : index === 1 ? 'Tomorrow' : weekday(ms));

	function act(item: PlanItem, i: number) {
		if (item.kind === 'learn' && item.unitId) void learnWithTutor(store, item.unitId);
		else if (item.kind === 'checkpoint' && item.unitId) newQuiz(store, 'checkpoint', [item.unitId]);
		else if (item.kind === 'notes' && item.unitId) void openNotes(store, item.unitId);
		else if (item.kind === 'shaky' && item.unitId) openShaky(store, item.unitId);
		else if (item.kind === 'practice') practice(store, item.unitId, item.difficulty);
		else if (item.kind === 'mock') newQuiz(store, 'mock', []);
		else if (item.kind === 'review' && i === 0) reviewUnits(store.id);
		else if (item.kind === 'consolidate') reviewUnits(store.id, g.states.filter((s) => s.status === 'fading').map((s) => s.unitId), true);
		else if (item.kind === 'prime') void startPriming(store);
		else if (item.kind === 'proveIt') void openProveIt(store);
	}
	const actionable = (item: PlanItem, i: number) =>
		!item.done &&
		((item.kind === 'learn' && !!item.unitId) ||
			(item.kind === 'checkpoint' && !!item.unitId) ||
			((item.kind === 'notes' || item.kind === 'shaky') && !!item.unitId) ||
			item.kind === 'practice' ||
			item.kind === 'mock' ||
			item.kind === 'consolidate' ||
			item.kind === 'prime' ||
			item.kind === 'proveIt' ||
			(item.kind === 'review' && i === 0));
	const kinds = $derived(new Set(all.slice(0, shown).flatMap((s) => (s.kind === 'day' ? s.day.items.map((i) => i.kind) : []))));
</script>

<div class="plan">
	{#if line}<p class="status {line.tone}" data-testid="plan-status">{line.text}</p>{/if}

	<div class="road" bind:clientWidth={width} style:block-size={`${height}px`}>
		<svg width={width} {height} aria-hidden="true">
			{#if you > 0}<path class="behind-you {all[0].kind === 'pace' && !(comfort.calm && all[0].pace === 'behind') ? all[0].pace : ''}" d={road(0, you)} />{/if}
			<path class="ahead" d={road(Math.max(0, you), slots.length - 1)} />
		</svg>
		<ul class="stops" aria-label="Plan, a stop a day">
			{#each all.slice(0, shown) as s, i (s.kind === 'day' ? s.day.day : 'pace')}
				{@const at = slots[i]}
				<li style:inset-inline-start={`${x(at.col)}px`} style:inset-block-start={`${y(at.row)}px`}>
					{#if s.kind === 'pace'}
						{@const words = paceStop(s.pace, s.units, comfort.calm)}
						<button type="button" class="stop dx-dith pace {s.pace}" class:calm={comfort.calm} aria-pressed={sel === i} onclick={() => pick(i)}>
							<span class="node">{#if s.pace === 'behind'}<Undo2 aria-hidden="true" />{:else}<ChevronsRight aria-hidden="true" />{/if}</span>
							<span class="wd">{words.word}</span>
							<span class="dx-label">{words.sub}</span>
						</button>
					{:else}
						{@const ms = dayStart(s.day.day)}
						{@const cs = counts(s.day)}
						{@const total = cs.reduce((n, c) => n + c.n, 0)}
						<button
							type="button"
							class="stop dx-dith"
							class:today={s.index === 0}
							class:exam={s.day.isExamDay}
							class:empty={!total && !s.day.isExamDay}
							class:done={total > 0 && left(s.day) === 0}
							aria-pressed={sel === i}
							aria-label={`${dayName(s.index, ms)} ${shortDate(ms)}: ${s.day.isExamDay ? g.course.examLabel || 'Exam' : `${total} ${total === 1 ? 'step' : 'steps'}`}`}
							onclick={() => pick(i)}
						>
							{#if s.index === 0}<span class="me dx-label">you</span>{/if}
							<span class="node">{#if s.day.isExamDay}<Star aria-hidden="true" />{:else if total > 0 && left(s.day) === 0}<Check aria-hidden="true" />{/if}</span>
							<span class="wd">{dayName(s.index, ms)}</span>
							<span class="dx-label">{s.day.isExamDay ? g.course.examLabel || 'Exam' : shortDate(ms)}</span>
							{#if cs.length}
								<span class="counts" aria-hidden="true">
									{#each cs as c (c.kind)}
										{@const Icon = ICON[c.kind]}
										<span class={c.kind} title={PLAN_KIND_LABEL[c.kind]}><Icon />{s.index === 0 && c.done ? `${c.done}/${c.n}` : c.n}</span>
									{/each}
								</span>
							{/if}
						</button>
					{/if}
				</li>
			{/each}
			{#if toggle}
				{@const at = slots[shown]}
				<li style:inset-inline-start={`${x(at.col)}px`} style:inset-block-start={`${y(at.row)}px`}>
					<button type="button" class="stop dx-dith more" onclick={() => setEveryDay(!everyDay)}>
						<span class="node"></span>
						<span class="wd">{hidden ? `+${hidden} days` : 'Fewer days'}</span>
						{#if hidden}{@const last = plan.days[plan.days.length - 1]}<span class="dx-label">to {shortDate(dayStart(last.day))}</span>{/if}
					</button>
				</li>
			{/if}
		</ul>
	</div>

	{#if stop}
		<section class="detail" aria-live="polite" bind:this={detail}>
			{#if stop.kind === 'pace'}
				<p class="dx-soft">
					{stop.pace === 'behind'
						? `${stop.units} ${stop.units === 1 ? 'unit' : 'units'} from earlier days not done yet: already moved into the days left, nothing dropped.`
						: `${stop.units} ${stop.units === 1 ? 'unit' : 'units'} done beyond what the plan asked: the rest moved up.`}
				</p>
			{:else}
				{@const ms = dayStart(stop.day.day)}
				{@const st = stop.day.items.filter((i) => i.kind !== 'rest')}
				{@const done = st.filter((i) => i.done).length}
				<header>
					<span class="wd">{dayName(stop.index, ms)}</span>
					<span class="dx-label">{shortDate(ms)}{st.length ? ` · ${st.length} ${st.length === 1 ? 'step' : 'steps'}${done ? `, ${done} done` : ''}` : ''}</span>
				</header>
				{#if stop.day.isExamDay}
					<p class="examday"><span class="dx-pixel">{g.course.examLabel || 'Exam'}</span>{#if g.course.examAt}<span class="dx-label">{time(g.course.examAt)}</span>{/if}</p>
				{/if}
				{#if st.length}
					<ul class="items">
						{#each st as it, j (j)}
							{@const Icon = ICON[it.kind]}
							<li class:done={it.done} class={it.kind}>
								{#if actionable(it, stop.index)}
									<button type="button" class="item go" onclick={() => act(it, stop.index)} title={`Start: ${it.title}`}>
										<Icon aria-hidden="true" />
										<span class="t">{it.title}</span>
									</button>
								{:else}
									<div class="item">
										{#if it.done}<Check aria-label="Done" />{:else}<Icon aria-hidden="true" />{/if}
										<span class="t">{it.title}</span>
									</div>
								{/if}
							</li>
						{/each}
					</ul>
				{:else if !stop.day.isExamDay}
					<p class="dx-hint">Nothing planned.</p>
				{/if}
			{/if}
		</section>
	{/if}

	<p class="legend dx-label">
		{#each Object.entries(PLAN_KIND_LABEL).filter(([k]) => kinds.has(k as PlanItemKind) && k !== 'rest') as [k, label] (k)}
			{@const Icon = ICON[k as PlanItemKind]}
			<span><Icon size={12} aria-hidden="true" /> {label}</span>
		{/each}
	</p>
</div>

<style>
	.plan {
		display: grid;
		gap: 12px;
	}
	.status {
		margin: 0;
		font-size: 15px;
		color: var(--dx-ink);
	}
	.status.ok,
	.status.done {
		color: var(--dx-accent-ink);
	}
	.status.ahead {
		color: var(--dx-a3);
	}
	.status.behind {
		color: var(--dx-a2);
	}
	.road {
		position: relative;
		min-inline-size: 0;
	}
	svg {
		position: absolute;
		inset: 0;
		overflow: visible;
	}
	path {
		fill: none;
		stroke-width: 2;
		stroke-linejoin: round;
		stroke-linecap: round;
	}
	.ahead {
		stroke: var(--dx-line-3);
		stroke-dasharray: 4 6;
	}
	.behind-you {
		stroke: var(--dx-accent);
		stroke-width: 3;
	}
	.behind-you.behind {
		stroke: var(--dx-a2);
		stroke-dasharray: 2 5;
	}
	.behind-you.ahead {
		stroke: var(--dx-a3);
		stroke-dasharray: none;
	}
	.stops {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.stops li {
		position: absolute;
		inline-size: 128px;
		transform: translate(-50%, -14px);
	}
	.stop {
		position: relative;
		display: grid;
		justify-items: center;
		gap: 3px;
		inline-size: 100%;
		padding: 0 0 6px;
		border: 0;
		border-radius: var(--dx-r);
		background: none;
		color: var(--dx-ink-2);
		cursor: pointer;
		text-align: center;
	}
	.node {
		display: grid;
		place-items: center;
		inline-size: 28px;
		block-size: 28px;
		margin-block-end: 3px;
		border: 1px solid var(--dx-line-3);
		border-radius: var(--dx-r-sm);
		background: var(--dx-pane-solid);
		color: var(--dx-ink-2);
	}
	.node :global(svg) {
		inline-size: 15px;
		block-size: 15px;
	}
	.empty .node {
		inline-size: 12px;
		block-size: 12px;
		margin-block: 8px 11px;
	}
	.done .node {
		border-color: var(--dx-accent);
		background: var(--dx-accent);
		color: var(--dx-ground);
	}
	.today .node {
		outline: 2px solid var(--dx-ink);
		outline-offset: 3px;
	}
	.exam .node {
		border-color: var(--dx-a2);
		color: var(--dx-a2);
	}
	.pace.behind .node {
		border-style: dashed;
		border-color: var(--dx-a2);
		color: var(--dx-a2);
	}
	.pace.ahead .node {
		border-color: var(--dx-a3);
		color: var(--dx-a3);
	}
	.more .node {
		border-style: dashed;
		background: var(--dx-sunk);
	}
	.me {
		position: absolute;
		inset-block-start: -21px;
		color: var(--dx-ink);
	}
	.wd {
		font-size: 13px;
		font-weight: 600;
		line-height: 1.2;
		color: var(--dx-ink);
	}
	.empty .wd {
		font-weight: 400;
		color: var(--dx-ink-3);
	}
	.today .wd {
		color: var(--dx-accent-ink);
	}
	.pace.behind .wd {
		color: var(--dx-a2);
	}
	/* Calm mode: days carried over are not a warning */
	.pace.behind.calm .node {
		border-color: var(--dx-line-3);
		color: var(--dx-ink-2);
	}
	.pace.behind.calm .wd {
		color: var(--dx-ink);
	}
	.pace.ahead .wd {
		color: var(--dx-a3);
	}
	.counts {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 2px 8px;
		font-family: var(--dx-mono);
		font-size: 11px;
		color: var(--dx-ink-2);
	}
	.counts span {
		display: inline-flex;
		align-items: center;
		gap: 3px;
	}
	.counts :global(svg) {
		inline-size: 12px;
		block-size: 12px;
		color: var(--dx-ink-3);
	}
	.counts .learn :global(svg),
	.counts .checkpoint :global(svg),
	.counts .prime :global(svg),
	.counts .proveIt :global(svg) {
		color: var(--dx-accent-ink);
	}
	.counts .mock :global(svg),
	.counts .consolidate :global(svg) {
		color: var(--dx-a3);
	}
	.detail {
		display: grid;
		gap: 10px;
		padding: 12px 14px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane-solid);
	}
	.detail header {
		display: flex;
		align-items: baseline;
		gap: 10px;
	}
	.detail .wd {
		font-size: 15px;
	}
	.detail .dx-hint {
		margin: 0;
	}
	.examday {
		display: flex;
		align-items: baseline;
		gap: 10px;
		margin: 0;
	}
	.examday .dx-pixel {
		font-size: 22px;
		color: var(--dx-a2);
	}
	.items {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
		gap: 6px;
	}
	.item {
		display: grid;
		grid-template-columns: 16px minmax(0, 1fr);
		align-items: start;
		gap: 8px;
		inline-size: 100%;
		block-size: 100%;
		padding: 7px 8px;
		border: 1px solid var(--dx-line);
		background: var(--dx-sunk);
		text-align: start;
		font-size: 13px;
		line-height: 1.35;
		color: var(--dx-ink);
	}
	.item :global(svg) {
		inline-size: 14px;
		block-size: 14px;
		margin-block-start: 2px;
		color: var(--dx-ink-3);
	}
	.go {
		cursor: pointer;
	}
	.go:hover {
		border-color: var(--dx-accent);
	}
	.learn .item :global(svg),
	.checkpoint .item :global(svg),
	.prime .item :global(svg),
	.proveIt .item :global(svg) {
		color: var(--dx-accent-ink);
	}
	.mock .item :global(svg),
	.consolidate .item :global(svg) {
		color: var(--dx-a3);
	}
	.done .item {
		color: var(--dx-ink-3);
		background: none;
	}
	.done .item :global(svg) {
		color: var(--dx-accent-ink);
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 16px;
		margin: 0;
	}
	.legend span {
		display: inline-flex;
		align-items: center;
		gap: 5px;
	}
</style>
