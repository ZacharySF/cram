<script lang="ts">
	import GraduationCap from '@lucide/svelte/icons/graduation-cap';
	import Layers from '@lucide/svelte/icons/layers';
	import Flag from '@lucide/svelte/icons/flag';
	import FileQuestion from '@lucide/svelte/icons/file-question';
	import Repeat from '@lucide/svelte/icons/repeat';
	import Moon from '@lucide/svelte/icons/moon';
	import Check from '@lucide/svelte/icons/check';
	import ScanSearch from '@lucide/svelte/icons/scan-search';
	import BadgeCheck from '@lucide/svelte/icons/badge-check';
	import { page } from '$app/state';
	import Button from '#lib/dx/Button.svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import { dissolve } from '#lib/dx/dither.ts';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import { api } from '#lib/api/client.ts';
	import { live, message } from '#lib/api/events.svelte.ts';
	import type { DayOverride, PlanDay, PlanItem, PlanItemKind } from '#lib/api/bindings.ts';
	import { learnWithTutor, newQuiz, openProveIt, reviewUnits, startPriming } from '#lib/actions.ts';
	import { dayStart, minutes, shortDate, time, weekday, weekdayIndex } from '#lib/format.ts';
	import { PLAN_KIND_LABEL } from '#lib/model.ts';

	/**
	 * The days from today to the exam as columns, today first and emphasised. Each item says what and how long;
	 * Learn, Checkpoint and today's Review can be started from here. A day's minutes can be changed for that day only.
	 */
	const store = $derived(live.course(page.params.id ?? ''));
	const g = $derived(store.graph.value!);
	const plan = $derived(store.plan);
	const settings = $derived(g.course.settings);

	const ICON = {
		learn: GraduationCap,
		review: Layers,
		checkpoint: Flag,
		mock: FileQuestion,
		consolidate: Repeat,
		rest: Moon,
		prime: ScanSearch,
		proveIt: BadgeCheck
	} satisfies Record<PlanItemKind, unknown>;

	const fit = $derived.by(() => {
		const p = plan.value;
		if (!p) return null;
		const days = p.days.filter((d) => !d.isExamDay);
		switch (p.fit.kind) {
			case 'comfortable':
				return { tone: 'ok', head: 'Comfortable', body: 'Everything fits before the exam, with room to spare for a bad day.' };
			case 'tight':
				return { tone: 'tight', head: 'Tight', body: 'It fits, using most of your time. One lost day would push it over; 15 more minutes on weekends would give slack.' };
			case 'open':
				return { tone: 'ok', head: 'Open-ended', body: 'No exam date, so this is a rolling two weeks that keeps everything above your target.' };
			case 'over': {
				const short = p.fit.shortMinutes;
				const weekends = days.filter((d) => weekdayIndex(dayStart(d.day)) >= 5).length;
				const per = (n: number) => Math.ceil(short / Math.max(1, n) / 5) * 5;
				const fix = weekends ? `Add about ${per(weekends)} min on weekends` : `Add about ${per(days.length)} min a day`;
				return {
					tone: 'over',
					head: `Short by ${minutes(short)}`,
					body: `${fix}${weekends ? `, or ${per(days.length)} min a day,` : ''} to fit it all. Until then the lightest units are planned last.`
				};
			}
		}
	});

	// overrides: the days whose minutes differ from the weekly setting, as the server would have them
	function overrides(change?: DayOverride): DayOverride[] {
		const out = new Map<string, number>();
		for (const d of plan.value?.days ?? []) {
			if (d.isExamDay) continue;
			const normal = settings.dailyMinutes[weekdayIndex(dayStart(d.day))];
			if (d.available !== normal) out.set(d.day, d.available);
		}
		if (change) {
			const normal = settings.dailyMinutes[weekdayIndex(dayStart(change.day))];
			if (change.minutes === normal) out.delete(change.day);
			else out.set(change.day, change.minutes);
		}
		return [...out.entries()].map(([day, m]) => ({ day, minutes: m }));
	}

	let editing = $state<string | null>(null);
	let draft = $state(0);
	let saving = $state(false);
	let error = $state<string | null>(null);
	async function save(day: string, m: number) {
		saving = true;
		error = null;
		try {
			plan.value = await api.setOverrides(store.id, overrides({ day, minutes: Math.max(0, Math.round(m)) }));
			editing = null;
		} catch (e) {
			error = message(e);
		} finally {
			saving = false;
		}
	}

	function act(item: PlanItem, i: number) {
		if (item.kind === 'learn' && item.unitId) void learnWithTutor(store, item.unitId);
		else if (item.kind === 'checkpoint' && item.unitId) newQuiz(store, 'checkpoint', [item.unitId]);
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
			item.kind === 'mock' ||
			item.kind === 'consolidate' ||
			item.kind === 'prime' ||
			item.kind === 'proveIt' ||
			(item.kind === 'review' && i === 0));
	const used = (d: PlanDay) => d.items.reduce((s, x) => s + x.minutes, 0);
</script>

<section class="page dx-pane">
	{#if plan.error && !plan.value}
		<div class="dx-error" role="alert"><span>Couldn’t make the plan: {plan.error}</span><button type="button" class="dx-link" onclick={() => plan.load()}>Try again</button></div>
	{:else if !plan.value}
		<Loader kind="breathe" size={18} label="Planning" />
	{:else}
		<header class="head">
			<h1 class="dx-title">Plan</h1>
			{#if fit}
				<div class="fit {fit.tone}">
					<p><strong>{fit.head}.</strong> {fit.body}</p>
					{#each plan.value.notes as n, i (i)}<p class="dx-hint">{n}</p>{/each}
				</div>
			{/if}
		</header>
		{#if error}<div class="dx-error" role="alert"><span>Didn’t change the day: {error}</span></div>{/if}

		<div class="days" role="list" aria-label="Days until the exam">
			{#each plan.value.days as d, i (d.day)}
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
							<p class="dx-hint">Nothing planned. Sleep counts as studying.</p>
						</div>
					{:else}
						{#if editing === d.day}
							<form
								class="edit"
								onsubmit={(e) => {
									e.preventDefault();
									void save(d.day, draft);
								}}
								transition:dissolve={{ duration: 140 }}
							>
								<label class="dx-label" for={`m-${d.day}`}>Minutes this day</label>
								<!-- svelte-ignore a11y_autofocus -->
								<input id={`m-${d.day}`} class="dx-input num" type="number" min="0" max="720" step="5" bind:value={draft} autofocus onkeydown={(e) => e.key === 'Escape' && (editing = null)} />
								<div class="row">
									<Button variant="secondary" type="submit" busy={saving}>Save</Button>
									<button type="button" class="dx-link" onclick={() => save(d.day, settings.dailyMinutes[weekdayIndex(ms)])}>Usual</button>
									<button type="button" class="dx-link" onclick={() => (editing = null)}>Cancel</button>
								</div>
							</form>
						{:else}
							<button type="button" class="avail" title="Change the minutes for this day" onclick={() => ((editing = d.day), (draft = d.available))}>
								<span class="num">{d.available ? minutes(d.available) : 'Rest day'}</span>
								{#if d.available}<span class="dx-label num">{minutes(used(d))} planned</span>{/if}
							</button>
						{/if}
						<ul>
							{#each d.items as it, j (j)}
								{@const Icon = ICON[it.kind]}
								<li class:done={it.done} class={it.kind}>
									{#if actionable(it, i)}
										<button type="button" class="item go" onclick={() => act(it, i)} title={`Start: ${it.title}`}>
											<Icon aria-hidden="true" />
											<span class="t">{it.title}</span>
											<span class="m dx-label num">{it.minutes ? minutes(it.minutes) : ''}</span>
										</button>
									{:else}
										<div class="item">
											{#if it.done}<Check aria-label="Done" />{:else}<Icon aria-hidden="true" />{/if}
											<span class="t">{it.title}</span>
											<span class="m dx-label num">{it.minutes ? minutes(it.minutes) : ''}</span>
										</div>
									{/if}
								</li>
							{/each}
						</ul>
					{/if}
				</article>
			{/each}
		</div>
		<p class="legend dx-label">
			{#each Object.entries(PLAN_KIND_LABEL) as [k, label] (k)}
				{@const Icon = ICON[k as PlanItemKind]}
				<span><Icon size={12} aria-hidden="true" /> {label}</span>
			{/each}
		</p>
	{/if}
</section>

<style>
	.page {
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-rows: auto auto minmax(0, 1fr) auto;
		gap: 14px;
		padding: 20px 0 12px;
		overflow: hidden;
	}
	.head {
		display: grid;
		gap: 10px;
		padding-inline: 22px;
	}
	.fit {
		display: grid;
		gap: 4px;
		padding: 10px 14px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-sunk);
		max-inline-size: 90ch;
		font-size: 14px;
		color: var(--dx-ink-2);
	}
	.fit strong {
		color: var(--dx-ink);
	}
	.fit.ok strong {
		color: var(--dx-accent-ink);
	}
	.fit.tight strong,
	.fit.over strong {
		color: var(--dx-a2);
	}
	.days {
		display: flex;
		gap: var(--dx-gap);
		overflow-x: auto;
		overflow-y: hidden;
		padding: 0 22px 8px;
		scroll-snap-type: x proximity;
		min-block-size: 0;
	}
	.day {
		position: relative;
		isolation: isolate;
		flex: 0 0 210px;
		display: grid;
		grid-template-rows: auto auto minmax(0, 1fr);
		gap: 10px;
		padding: 12px;
		border: 1px solid var(--dx-line);
		background: var(--dx-pane-solid);
		scroll-snap-align: start;
		min-block-size: 0;
		overflow: hidden;
	}
	.day.today {
		flex-basis: 250px;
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
	.day header {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
	}
	.wd {
		font-weight: 600;
		font-size: 15px;
	}
	.today .wd {
		color: var(--dx-accent-ink);
	}
	.avail {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 8px;
		padding: 4px 6px;
		margin-inline: -6px;
		min-block-size: var(--dx-tap);
		background: none;
		border: 1px solid transparent;
		cursor: pointer;
		font-size: 13px;
		color: var(--dx-ink-2);
		text-align: start;
	}
	.avail:hover {
		border-color: var(--dx-line-2);
	}
	.edit {
		display: grid;
		gap: 6px;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 4px;
		align-content: start;
		overflow: auto;
	}
	.item {
		display: grid;
		grid-template-columns: 16px minmax(0, 1fr) auto;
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
		padding-inline: 22px;
	}
	.legend span {
		display: inline-flex;
		align-items: center;
		gap: 5px;
	}
	@media (max-width: 760px) {
		.head,
		.legend {
			padding-inline: 12px;
		}
		.days {
			padding-inline: 12px;
		}
		.day {
			flex-basis: 78vw;
		}
		.day.today {
			flex-basis: 84vw;
		}
	}
</style>
