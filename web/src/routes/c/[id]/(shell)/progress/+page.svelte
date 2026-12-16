<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import { page } from '$app/state';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import Segmented from '#lib/dx/Segmented.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import CrunchPlan from '#lib/components/crunch/CrunchPlan.svelte';
	import InsightsContent from '#lib/components/insights/InsightsContent.svelte';
	import { KIND_ICON as ICON } from '#lib/components/crunch/kinds.ts';
	import { live } from '#lib/api/events.svelte.ts';
	import type { PlanDay, PlanItem, PlanItemKind } from '#lib/api/bindings.ts';
	import { learnWithTutor, newQuiz, openNotes, openProveIt, practice, reviewUnits, startPriming } from '#lib/actions.ts';
	import { dayStart, shortDate, time, weekday } from '#lib/format.ts';
	import { PLAN_KIND_LABEL, isCrunch } from '#lib/model.ts';
	import { examLine, sections, status } from '#lib/plan.ts';

	/**
	 * Plan & progress: the plan, which follows what is done by itself (one status line, then today, the next day and,
	 * on request, every day to the exam), and below it how memory is holding (InsightsContent). Learn, Notes,
	 * practice quizzes, Checkpoint, today's Review and the rituals can be started from here.
	 */
	const store = $derived(live.course(page.params.id ?? ''));
	const g = $derived(store.graph.value!);
	const plan = $derived(store.plan);

	type View = 'soon' | 'all';
	const VIEW_KEY = 'cram.plan.view';
	let view = $state<View>(localStorage.getItem(VIEW_KEY) === 'all' ? 'all' : 'soon');
	function setView(v: View) {
		view = v;
		localStorage.setItem(VIEW_KEY, v);
	}

	const examPassed = $derived(g.course.examAt !== null && g.course.examAt < Date.now());
	const line = $derived(plan.value ? status(plan.value, examPassed) : null);
	const parts = $derived(sections(plan.value?.days ?? []));
	const shown = $derived.by((): PlanDay[] => {
		const days = plan.value?.days ?? [];
		if (view === 'all') return days;
		return [parts.today, parts.next].filter((d): d is PlanDay => !!d);
	});

	function act(item: PlanItem, i: number) {
		if (item.kind === 'learn' && item.unitId) void learnWithTutor(store, item.unitId);
		else if (item.kind === 'checkpoint' && item.unitId) newQuiz(store, 'checkpoint', [item.unitId]);
		else if (item.kind === 'notes' && item.unitId) openNotes(store, item.unitId);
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
			(item.kind === 'notes' && !!item.unitId) ||
			item.kind === 'practice' ||
			item.kind === 'mock' ||
			item.kind === 'consolidate' ||
			item.kind === 'prime' ||
			item.kind === 'proveIt' ||
			(item.kind === 'review' && i === 0));
	const kinds = $derived(new Set(shown.flatMap((d) => d.items.map((i) => i.kind))));
	const index = (d: PlanDay) => plan.value?.days.indexOf(d) ?? -1;
</script>

<section class="page dx-pane">
	{#if plan.error && !plan.value}
		<div class="dx-error" role="alert"><span>Couldn’t make the plan: {plan.error}</span><button type="button" class="dx-link" onclick={() => plan.load()}>Try again</button></div>
	{:else if !plan.value}
		<Loader kind="breathe" size={18} label="Planning" />
	{:else if isCrunch(plan.value.mode)}
		<div class="crunch"><CrunchPlan {store} plan={plan.value} /></div>
	{:else}
		<header class="head">
			<h1 class="dx-title">Plan & progress</h1>
			<span class="dx-soft">{examLine(g.course.examAt, g.course.examLabel || 'Exam')}</span>
		</header>
		<div class="bar">
			{#if line}<p class="status {line.tone}" data-testid="plan-status">{line.text}</p>{/if}
			<Segmented
				label="Days shown"
				options={[
					{ value: 'soon', label: 'Today and next' },
					{ value: 'all', label: 'Every day' }
				]}
				value={view}
				onchange={setView}
			/>
		</div>

		<div class="days" class:all={view === 'all'} role="list" aria-label="Plan">
			{#each shown as d (d.day)}
				{@const i = index(d)}
				{@const ms = dayStart(d.day)}
				<article class="day" class:today={i === 0} class:exam={d.isExamDay} role="listitem" aria-label={`${i === 0 ? 'Today' : weekday(ms)} ${shortDate(ms)}`}>
					{#if i === 0}<div class="glow" aria-hidden="true"><DitherFill ramp="down" from={-0.2} to={0.35} cell={2} colors={ink.sweep} opacity={0.6} /></div>{/if}
					<header>
						<span class="wd">{i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : weekday(ms)}</span>
						<span class="dx-label">{shortDate(ms)}</span>
					</header>
					{#if d.isExamDay}
						<div class="examday">
							<span class="dx-pixel">{g.course.examLabel || 'Exam'}</span>
							{#if g.course.examAt}<span class="dx-label">{time(g.course.examAt)}</span>{/if}
						</div>
					{:else if d.items.length === 0}
						<p class="dx-hint">Nothing planned.</p>
					{:else}
						<ul>
							{#each d.items as it, j (j)}
								{@const Icon = ICON[it.kind]}
								<li class:done={it.done} class={it.kind}>
									{#if actionable(it, i)}
										<button type="button" class="item go" onclick={() => act(it, i)} title={`Start: ${it.title}`}>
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
					{/if}
				</article>
			{/each}
			{#if view === 'soon' && parts.later.length}
				<button type="button" class="more" onclick={() => setView('all')}>
					<span class="wd">Later</span>
					<span class="dx-label">{parts.later.length} more {parts.later.length === 1 ? 'day' : 'days'}</span>
				</button>
			{/if}
		</div>
		<p class="legend dx-label">
			{#each Object.entries(PLAN_KIND_LABEL).filter(([k]) => kinds.has(k as PlanItemKind)) as [k, label] (k)}
				{@const Icon = ICON[k as PlanItemKind]}
				<span><Icon size={12} aria-hidden="true" /> {label}</span>
			{/each}
		</p>
	{/if}
	<div class="progress"><InsightsContent {store} /></div>
</section>

<style>
	.page {
		position: absolute;
		inset: 0;
		overflow: auto;
		display: grid;
		align-content: start;
		/* every row as tall as its content: the page scrolls, nothing in it shrinks (the day row scrolls sideways) */
		grid-auto-rows: max-content;
		gap: 14px;
		padding: 20px 0 40px;
	}
	.crunch {
		position: relative;
		block-size: min(820px, calc(100vh - 80px));
	}
	.head {
		display: flex;
		align-items: baseline;
		flex-wrap: wrap;
		gap: 6px 18px;
		padding-inline: 22px;
	}
	.bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 10px 18px;
		padding-inline: 22px;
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
	.days {
		display: flex;
		align-items: start;
		gap: var(--dx-gap);
		overflow-x: auto;
		padding: 0 22px 8px;
		scroll-snap-type: x proximity;
	}
	.day {
		position: relative;
		isolation: isolate;
		flex: 0 0 250px;
		display: grid;
		align-content: start;
		gap: 10px;
		padding: 12px;
		border: 1px solid var(--dx-line);
		background: var(--dx-pane-solid);
		scroll-snap-align: start;
		overflow: hidden;
	}
	.days.all .day {
		flex-basis: 210px;
	}
	.day.today,
	.days.all .day.today {
		flex-basis: 290px;
		border-color: var(--dx-line-3);
	}
	.glow {
		position: absolute;
		inset: 0 0 auto;
		block-size: 60px;
		z-index: -1;
	}
	.day.exam {
		border-style: dashed;
		background: var(--dx-sunk);
	}
	.day header,
	.more {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 8px;
	}
	.more {
		flex: 0 0 180px;
		padding: 12px;
		border: 1px dashed var(--dx-line-2);
		background: none;
		color: var(--dx-ink-2);
		cursor: pointer;
		text-align: start;
	}
	.more:hover {
		border-color: var(--dx-accent);
	}
	.wd {
		font-weight: 600;
		font-size: 15px;
	}
	.today .wd {
		color: var(--dx-accent-ink);
	}
	.day .dx-hint {
		margin: 0;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 4px;
		align-content: start;
	}
	.item {
		display: grid;
		grid-template-columns: 16px minmax(0, 1fr);
		align-items: start;
		gap: 8px;
		inline-size: 100%;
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
	.rest .item {
		border-style: dashed;
		background: none;
		color: var(--dx-ink-3);
	}
	.examday {
		display: grid;
		gap: 6px;
		align-content: start;
	}
	.examday .dx-pixel {
		font-size: 22px;
		color: var(--dx-a2);
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 16px;
		margin: 0;
		padding-inline: 22px;
	}
	.legend span {
		display: inline-flex;
		align-items: center;
		gap: 5px;
	}
	.progress {
		padding: 10px 24px 0;
		border-block-start: 1px solid var(--dx-line);
		margin-block-start: 6px;
	}
	@media (max-width: 760px) {
		.head,
		.bar,
		.legend,
		.days {
			padding-inline: 12px;
		}
		.progress {
			padding-inline: 12px;
		}
		.day,
		.days.all .day {
			flex-basis: 78vw;
		}
		.day.today {
			flex-basis: 84vw;
		}
	}
</style>
