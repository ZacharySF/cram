<script lang="ts">
	import Moon from '@lucide/svelte/icons/moon';
	import Play from '@lucide/svelte/icons/play';
	import ScrollText from '@lucide/svelte/icons/scroll-text';
	import Clock from '@lucide/svelte/icons/clock';
	import Check from '@lucide/svelte/icons/check';
	import { goto } from '$app/navigation';
	import Button from '#lib/dx/Button.svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import Meter from '#lib/dx/Meter.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import type { CourseStore } from '#lib/api/events.svelte.ts';
	import type { Plan, PlanDay, PlanItem, UnitCoverage } from '#lib/api/bindings.ts';
	import { learnWithTutor, newQuiz, openNotes, openShaky, practice, reviewUnits } from '#lib/actions.ts';
	import { hmWords, isOpenCram } from '#lib/crunch.ts';
	import { dayStart, minutes, pct, shortDate, time, weekday } from '#lib/format.ts';
	import { DEPTH_ABOUT, DEPTH_LABEL, MODE_LABEL } from '#lib/model.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import { unitHref } from '#lib/components/unit/unit.ts';
	import { KIND_ICON } from './kinds.ts';
	import UnitFlags from './UnitFlags.svelte';

	/**
	 * The plan when time is short (docs/crunch.md § 9): one plain line on top, a timeline from now to the exam with the
	 * bedtime line, how much of what's left it covers, what it covers at which depth, what it skips, and what one more
	 * hour would buy. Must cover / Not on my exam change it in place.
	 */
	let { store, plan }: { store: CourseStore; plan: Plan } = $props();

	const g = $derived(store.graph.value!);
	const units = $derived(plan.units ?? []);
	const covering = $derived(units.filter((u) => u.depth !== null));
	const skipping = $derived(units.filter((u) => u.depth === null));
	const planned = $derived(new Set(units.map((u) => u.unitId)));
	const excluded = $derived(g.units.filter((u) => u.flag === 'excluded' && !planned.has(u.id)));
	const solid = $derived(g.units.length - units.length - excluded.length);
	const more = $derived(plan.oneMoreHour ? units.find((u) => u.unitId === plan.oneMoreHour) : undefined);
	const session = $derived(store.cram.value);
	const title = (id: string) => g.units.find((u) => u.id === id)?.title ?? 'A unit';
	const weightWord = (id: string) => ['', 'minor', 'important', 'central'][g.units.find((u) => u.id === id)?.weight ?? 0] ?? '';

	function dayName(d: PlanDay, i: number): string {
		if (d.isExamDay) return 'Exam morning';
		if (i === 0) return new Date().getHours() >= 17 ? 'Tonight' : 'Today';
		if (i === 1) return 'Tomorrow';
		return weekday(dayStart(d.day));
	}

	function act(it: PlanItem, i: number) {
		if ((it.kind === 'learn' || it.kind === 'onceOver') && it.unitId) void learnWithTutor(store, it.unitId);
		else if (it.kind === 'lastLook') void goto(`/c/${store.id}/sheet`);
		else if (it.kind === 'miniMock') newQuiz(store, 'mock', covering.map((u) => u.unitId));
		else if (it.kind === 'checkpoint' && it.unitId) newQuiz(store, 'checkpoint', [it.unitId]);
		else if (it.kind === 'notes' && it.unitId) void openNotes(store, it.unitId);
		else if (it.kind === 'shaky' && it.unitId) openShaky(store, it.unitId);
		else if (it.kind === 'practice') practice(store, it.unitId, it.difficulty);
		else if ((it.kind === 'review' || it.kind === 'recap' || it.kind === 'warmup') && i === 0) reviewUnits(store.id);
	}
	const actionable = (it: PlanItem, i: number) =>
		!it.done &&
		(((it.kind === 'learn' || it.kind === 'onceOver' || it.kind === 'checkpoint' || it.kind === 'notes' || it.kind === 'shaky') && !!it.unitId) ||
			it.kind === 'practice' ||
			it.kind === 'lastLook' ||
			it.kind === 'miniMock' ||
			((it.kind === 'review' || it.kind === 'recap' || it.kind === 'warmup') && i === 0));

	const begin = () => (isOpenCram(session) ? void goto(`/c/${store.id}/cram`) : (ui.howLong = store.id));
</script>

{#snippet unitRow(u: UnitCoverage)}
	<li class="unit">
		<a class="name" href={unitHref(store.id, u.unitId)} title="Open its page">{title(u.unitId)}</a>
		<span class="meta">
			{#if u.depth}<span class="dx-chip depth {u.depth}" title={DEPTH_ABOUT[u.depth]}>{DEPTH_LABEL[u.depth]}</span>{/if}
			{#if u.minutes}<span class="dx-label num">{minutes(u.minutes)}</span>{/if}
			{#if u.refreshers.length}<span class="dx-label" title={`Folds in a short refresher on ${u.refreshers.map(title).join(', ')}`}>+ {u.refreshers.length} refresher{u.refreshers.length === 1 ? '' : 's'}</span>{/if}
		</span>
		<UnitFlags {store} unitId={u.unitId} compact />
	</li>
{/snippet}

<div class="crunch">
	<header class="head">
		<h1 class="headline">{plan.headline || `About ${minutes(plan.usableMinutes ?? 0)} to study before the exam.`}</h1>
		<div class="bar">
			<span class="dx-chip">{MODE_LABEL[plan.mode ?? 'short']}</span>
			<span class="dx-label num"><Clock size={12} aria-hidden="true" /> about {minutes(plan.usableMinutes ?? 0)} usable</span>
			<span class="grow"></span>
			<Button variant="secondary" onclick={() => goto(`/c/${store.id}/sheet`)}>{#snippet icon()}<ScrollText />{/snippet}Cram sheet</Button>
			<Button variant="primary" onclick={begin}>{#snippet icon()}<Play />{/snippet}{isOpenCram(session) ? 'Back to the session' : 'Study now'}</Button>
		</div>
		{#if plan.notes.length}
			<ul class="notes">
				{#each plan.notes as n, i (i)}<li class="dx-hint">{n}</li>{/each}
			</ul>
		{/if}
	</header>

	<div class="grid">
		<ol class="timeline" aria-label="From now to the exam">
			{#each plan.days as d, i (d.day)}
				<li class="day" class:exam={d.isExamDay} class:first={i === 0}>
					<header class="dh">
						<span class="wd">{dayName(d, i)}</span>
						<span class="dx-label">{shortDate(dayStart(d.day))}</span>
					</header>
					{#if d.items.length}
						<ul class="items">
							{#each d.items as it, j (j)}
								{@const Icon = KIND_ICON[it.kind]}
								<li class="item {it.kind}" class:done={it.done}>
									{#if actionable(it, i)}
										<button type="button" class="row go" onclick={() => act(it, i)} title={`Start: ${it.title}`}>
											<Icon aria-hidden="true" />
											<span class="t">{it.title}</span>
											{#if it.depth && it.kind !== 'onceOver'}<span class="dx-chip depth {it.depth}">{DEPTH_LABEL[it.depth]}</span>{/if}
											<span class="m dx-label num">{it.minutes ? minutes(it.minutes) : ''}</span>
										</button>
									{:else}
										<div class="row">
											{#if it.done}<Check aria-label="Done" />{:else}<Icon aria-hidden="true" />{/if}
											<span class="t">{it.title}</span>
											{#if it.depth && it.kind !== 'onceOver'}<span class="dx-chip depth {it.depth}">{DEPTH_LABEL[it.depth]}</span>{/if}
											<span class="m dx-label num">{it.minutes ? minutes(it.minutes) : ''}</span>
										</div>
									{/if}
								</li>
							{/each}
						</ul>
					{:else if !d.isExamDay}
						<p class="dx-hint">Nothing planned.</p>
					{/if}
					{#if d.isExamDay}
						<div class="examline">
							<span class="dx-pixel">{g.course.examLabel || 'Exam'}</span>
							{#if g.course.examAt}<span class="dx-label num">{time(g.course.examAt)}</span>{/if}
						</div>
					{:else if d.bedtime}
						<div class="bedline" aria-label={`Bed at ${hmWords(d.bedtime)}`}>
							<Moon size={12} aria-hidden="true" />
							<span class="dx-label">Bed {hmWords(d.bedtime)}</span>
						</div>
					{/if}
				</li>
			{/each}
		</ol>

		<aside class="side">
			<section class="cover">
				<div class="pct">
					<span class="big dx-figure num">{pct(plan.coverage ?? 0)}</span>
					<span class="dx-soft">of what’s left on the exam, covered</span>
				</div>
				<Meter value={plan.coverage ?? 0} label={`Coverage ${pct(plan.coverage ?? 0)}`} />
				{#if more}
					<div class="hour">
						<span class="glow" aria-hidden="true"><DitherFill ramp="left" from={-0.6} to={0.2} cell={2} colors={[ink.a3]} opacity={0.6} /></span>
						<span class="dx-label">What one more hour buys</span>
						<p>
							<strong>{title(more.unitId)}</strong>{more.depth ? `, taken deeper than a ${DEPTH_LABEL[more.depth].toLowerCase()}` : ', which is skipped now'}.
							{weightWord(more.unitId) ? `It’s ${weightWord(more.unitId)} on the exam.` : ''}
						</p>
					</div>
				{/if}
			</section>

			<section aria-labelledby="covering">
				<h2 id="covering" class="dx-label">Covering · {covering.length}</h2>
				<ul class="units">
					{#each covering as u (u.unitId)}{@render unitRow(u)}{/each}
				</ul>
			</section>

			{#if skipping.length}
				<section aria-labelledby="skipping">
					<h2 id="skipping" class="dx-label">Skipping · {skipping.length}</h2>
					<p class="dx-hint">Not enough time for these. Must cover puts one in.</p>
					<ul class="units">
						{#each skipping as u (u.unitId)}{@render unitRow(u)}{/each}
					</ul>
				</section>
			{/if}

			{#if excluded.length}
				<section aria-labelledby="excluded">
					<h2 id="excluded" class="dx-label">Not on my exam · {excluded.length}</h2>
					<ul class="units">
						{#each excluded as u (u.id)}
							<li class="unit">
								<span class="name off">{u.title}</span>
								<span class="meta"></span>
								<UnitFlags {store} unitId={u.id} compact />
							</li>
						{/each}
					</ul>
				</section>
			{/if}
			{#if solid > 0}<p class="dx-hint">{solid} {solid === 1 ? 'unit you already know isn’t' : 'units you already know aren’t'} planned; their cards still come up in recall.</p>{/if}
		</aside>
	</div>
</div>

<style>
	.crunch {
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		gap: 18px;
		min-block-size: 0;
		block-size: 100%;
	}
	.head {
		display: grid;
		gap: 12px;
		padding-inline: 22px;
	}
	.headline {
		font-size: 21px;
		font-weight: 500;
		line-height: 1.35;
		max-inline-size: 64ch;
		text-wrap: pretty;
		margin: 0;
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
	}
	.bar .dx-label {
		display: inline-flex;
		align-items: center;
		gap: 5px;
	}
	.grow {
		flex: 1;
	}
	.notes {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 2px;
		max-inline-size: 90ch;
	}
	.grid {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(300px, 400px);
		gap: 22px;
		min-block-size: 0;
		padding-inline: 22px;
	}
	.timeline {
		list-style: none;
		margin: 0;
		padding: 0 4px 12px 0;
		display: grid;
		align-content: start;
		gap: 18px;
		overflow: auto;
		min-block-size: 0;
	}
	.day {
		display: grid;
		gap: 8px;
		padding-inline-start: 14px;
		border-inline-start: 1px solid var(--dx-line-2);
	}
	.day.first {
		border-inline-start-color: var(--dx-accent);
	}
	.day.exam {
		border-inline-start-style: dashed;
	}
	.dh {
		display: flex;
		align-items: baseline;
		gap: 10px;
	}
	.wd {
		font-weight: 600;
		font-size: 15px;
	}
	.first .wd {
		color: var(--dx-accent-ink);
	}
	.items {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 3px;
	}
	.row {
		display: grid;
		grid-template-columns: 16px minmax(0, 1fr) auto auto;
		align-items: center;
		gap: 10px;
		inline-size: 100%;
		min-block-size: 36px;
		padding: 6px 10px;
		border: 1px solid var(--dx-line);
		background: var(--dx-sunk);
		text-align: start;
		font-size: 13.5px;
		line-height: 1.35;
		color: var(--dx-ink);
	}
	.row:not(:has(.depth)) {
		grid-template-columns: 16px minmax(0, 1fr) auto;
	}
	.row :global(svg) {
		inline-size: 14px;
		block-size: 14px;
		color: var(--dx-ink-3);
	}
	.go {
		cursor: pointer;
	}
	.go:hover {
		border-color: var(--dx-accent);
	}
	.learn .row :global(svg),
	.onceOver .row :global(svg),
	.lastLook .row :global(svg),
	.warmup .row :global(svg) {
		color: var(--dx-accent-ink);
	}
	.miniMock .row :global(svg),
	.recap .row :global(svg) {
		color: var(--dx-a3);
	}
	.break .row {
		min-block-size: 28px;
		padding-block: 3px;
		background: none;
		border-style: dashed;
		color: var(--dx-ink-3);
	}
	.done .row {
		color: var(--dx-ink-3);
		background: none;
	}
	.done .row :global(svg) {
		color: var(--dx-accent-ink);
	}
	.depth {
		min-block-size: 20px;
		padding: 0 6px;
		font-size: 10.5px;
	}
	.depth.condensed {
		color: var(--dx-ink);
		border-color: var(--dx-line-3);
	}
	.depth.full {
		color: var(--dx-accent-ink);
		border-color: var(--dx-accent);
	}
	.bedline {
		display: flex;
		align-items: center;
		gap: 8px;
		color: var(--dx-ink-3);
	}
	.bedline::after {
		content: '';
		flex: 1;
		border-block-start: 1px dashed var(--dx-line-3);
	}
	.examline {
		display: flex;
		align-items: baseline;
		gap: 10px;
	}
	.examline .dx-pixel {
		font-size: 20px;
		color: var(--dx-a2);
	}
	.side {
		display: grid;
		align-content: start;
		gap: 20px;
		overflow: auto;
		min-block-size: 0;
		padding-block-end: 12px;
	}
	.side section {
		display: grid;
		gap: 8px;
	}
	.side h2 {
		font-weight: 400;
		margin: 0;
	}
	.cover {
		padding: 14px 16px 16px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane-solid);
	}
	.pct {
		display: flex;
		align-items: baseline;
		gap: 10px;
		flex-wrap: wrap;
	}
	.big {
		font-size: 40px;
		line-height: 1;
		color: var(--dx-accent-ink);
	}
	.hour {
		position: relative;
		isolation: isolate;
		display: grid;
		gap: 4px;
		margin-block-start: 6px;
		padding: 10px 12px;
		border: 1px solid var(--dx-line);
		font-size: 13.5px;
		color: var(--dx-ink-2);
	}
	.hour > :not(.glow) {
		position: relative;
	}
	.hour .glow {
		position: absolute;
		inset: 0;
		z-index: -1;
		opacity: 0.5;
	}
	.hour strong {
		color: var(--dx-ink);
		font-weight: 600;
	}
	.units {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
	}
	.unit {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto auto;
		align-items: center;
		gap: 4px 10px;
		padding: 5px 0;
		border-block-end: 1px solid var(--dx-line);
		font-size: 13.5px;
	}
	.name {
		background: none;
		border: 0;
		padding: 0;
		text-align: start;
		color: var(--dx-ink);
		cursor: pointer;
		min-inline-size: 0;
	}
	.name:hover {
		color: var(--dx-accent-ink);
	}
	.name.off {
		color: var(--dx-ink-3);
		cursor: default;
	}
	.meta {
		display: inline-flex;
		align-items: center;
		gap: 8px;
	}
	@media (max-width: 1100px) {
		/* one scrolling column: the timeline, then coverage and the lists */
		.crunch {
			display: block;
			overflow: auto;
		}
		.head {
			margin-block-end: 18px;
		}
		.grid {
			grid-template-columns: minmax(0, 1fr);
		}
		.timeline,
		.side {
			overflow: visible;
		}
	}
	@media (max-width: 760px) {
		.head,
		.grid {
			padding-inline: 12px;
		}
		.headline {
			font-size: 18px;
		}
		.unit {
			grid-template-columns: minmax(0, 1fr) auto;
		}
		.unit .meta {
			grid-column: 1;
		}
		.unit :global(.flags) {
			grid-column: 2;
			grid-row: 1 / span 2;
		}
	}
</style>
