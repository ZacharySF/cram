<script lang="ts">
	import { tick } from 'svelte';
	import { goto } from '$app/navigation';
	import Flag from '@lucide/svelte/icons/flag';
	import Button from '#lib/dx/Button.svelte';
	import type { CourseStore } from '#lib/api/events.svelte.ts';
	import type { Plan } from '#lib/api/bindings.ts';
	import { learnWithTutor, newQuiz, nextUnit, openNotes, practice } from '#lib/actions.ts';
	import { unitHref } from '#lib/components/unit/unit.ts';
	import { reducedMotion } from '#lib/dx/dither.ts';
	import { dayStart, shortDate } from '#lib/format.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import { BAND_LABEL, bandMask } from './band.ts';
	import { roadmap, rows, type RoadStop } from './roadmap.ts';

	/**
	 * The exam as a road of topics: every unit in course order, a checkpoint closing each chapter, each stop in its
	 * readiness band (solid strong, dotted shaky, outline not started), the road solid out of every started stop, you on the unit the plan is on now. Every stop is
	 * a button; picking one opens its actions below the road. Arrow keys walk the road, Esc closes the panel.
	 */
	let { store, plan }: { store: CourseStore; plan: Plan | null } = $props();
	const g = $derived(store.graph.value!);

	const bands = $derived(new Map(g.readiness.units.map((u) => [u.unitId, u.band])));
	const onExam = $derived(new Set(g.readiness.units.map((u) => u.unitId)));
	const road = $derived(roadmap(g.units, bands, nextUnit(store), onExam));
	const all = $derived(road.stops);
	const you = $derived(road.you);

	const PAD = 56;
	const ROW = 112;
	const TOP = 44;
	let width = $state(1000);
	const per = $derived(Math.max(2, Math.min(9, Math.floor((width - 2 * PAD) / 124) + 1)));
	const slots = $derived(rows(all.length, per));
	/** room between two stops in a row, which a chapter label may not overrun into the next stop's you marker */
	const gap = $derived((width - 2 * PAD) / (per - 1));
	const x = (col: number) => PAD + (col * (width - 2 * PAD)) / (per - 1);
	const y = (row: number) => TOP + row * ROW;
	const height = $derived(y(slots.length ? slots[slots.length - 1].row : 0) + 70);

	/** The road from stop `i` to `i + 1`: straight along a row, a half circle round the end into the next. */
	function seg(i: number): string {
		const p = slots[i];
		const c = slots[i + 1];
		const d = `M ${x(p.col)} ${y(p.row)}`;
		return c.row === p.row ? `${d} L ${x(c.col)} ${y(c.row)}` : `${d} A ${ROW / 2} ${ROW / 2} 0 0 ${p.col === per - 1 ? 1 : 0} ${x(c.col)} ${y(c.row)}`;
	}
	/** chapter index of each stop, so alternate chapters wear alternate stretches of road */
	const chapterNo = $derived.by(() => {
		let n = 0;
		return all.map((s, i) => (i > 0 && all[i - 1].kind === 'checkpoint' ? ++n : n));
	});
	const firstOfChapter = (i: number) => i === 0 || all[i - 1].kind === 'checkpoint';

	let picked = $state(-1);
	const stop = $derived<RoadStop | undefined>(all[picked]);
	let buttons = $state<HTMLButtonElement[]>([]);
	let detail = $state<HTMLElement>();
	async function pick(i: number) {
		picked = picked === i ? -1 : i;
		await tick();
		if (picked >= 0) detail?.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
	}
	function key(e: KeyboardEvent, i: number) {
		const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
		if (step) {
			e.preventDefault();
			const j = Math.max(0, Math.min(all.length - 1, i + step));
			buttons[j]?.focus();
			if (picked >= 0) picked = j;
		} else if (e.key === 'Escape' && picked >= 0) {
			e.preventDefault();
			picked = -1;
		}
	}
	function closeKey(e: KeyboardEvent) {
		if (e.key === 'Escape' && picked >= 0) {
			const back = picked;
			picked = -1;
			buttons[back]?.focus();
		}
	}
	function showOnMap(unitIds: string[]) {
		ui.selected = unitIds;
		void goto(`/c/${g.course.id}`);
	}
	const titleOf = $derived(new Map(g.units.map((u) => [u.id, u.title])));
	const chapterName = (c: string) => c || 'Other units';
	const last = $derived(plan?.days.length ? plan.days[plan.days.length - 1] : null);
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="topics" onkeydown={closeKey}>
	{#if !all.length}
		<p class="dx-hint">No units on the exam yet.</p>
	{:else}
		<div class="road" bind:clientWidth={width} style:block-size={`${height}px`}>
			<svg {width} {height} aria-hidden="true">
				{#each all.slice(0, -1) as _, i (i)}
					<path class="seg" class:odd={chapterNo[i + 1] % 2 === 1} class:solid={road.solid[i]} d={seg(i)} />
				{/each}
			</svg>
			<ul class="stops" aria-label="Exam roadmap, a stop per topic">
				{#each all as s, i (s.kind === 'unit' ? s.unitId : `cp:${s.chapter}`)}
					{@const at = slots[i]}
					<li style:inset-inline-start={`${x(at.col)}px`} style:inset-block-start={`${y(at.row)}px`}>
						{#if firstOfChapter(i)}<span class="chapter dx-label" class:odd={chapterNo[i] % 2 === 1} style:max-inline-size={`${at.col === per - 1 ? 112 : Math.min(180, gap - 16)}px`} title={chapterName(s.chapter)}>{chapterName(s.chapter)}</span>{/if}
						<button
							type="button"
							class="stop dx-dith {s.state}"
							class:cp={s.kind === 'checkpoint'}
							class:you={i === you}
							class:first={at.col === 0}
							class:last={at.col === per - 1}
							aria-pressed={picked === i}
							aria-label={`${s.title}, ${BAND_LABEL[s.state]}${i === you ? ', you are here' : ''}`}
							bind:this={buttons[i]}
							onclick={() => pick(i)}
							onkeydown={(e) => key(e, i)}
						>
							{#if i === you}<span class="me dx-label">you</span>{/if}
							<span class="node">
								{#if s.kind === 'checkpoint'}<Flag aria-hidden="true" />{:else}<i class="fill" style:mask={bandMask(s.state)}></i>{/if}
							</span>
							<span class="name">{s.kind === 'checkpoint' ? 'Checkpoint' : s.title}</span>
							<span class="tip" role="tooltip">{s.title} · {BAND_LABEL[s.state]}</span>
						</button>
					</li>
				{/each}
			</ul>
		</div>

		<p class="end dx-label">
			{all.filter((s) => s.kind === 'unit').length} topics · {all.filter((s) => s.kind === 'unit' && s.state === 'strong').length} strong
			{#if last}· plan done {shortDate(dayStart(last.day))}{/if}
			{#if g.course.examAt}· {g.course.examLabel || 'Exam'} {shortDate(g.course.examAt)}{/if}
		</p>

		{#if stop}
			<section class="detail" aria-live="polite" bind:this={detail}>
				<header>
					<span class="t">{stop.title}</span>
					<span class="dx-label">{chapterName(stop.chapter)} · <i class="sw {stop.state}" style:mask={bandMask(stop.state)}></i>{BAND_LABEL[stop.state]}{picked === you ? ' · you are here' : ''}</span>
				</header>
				{#if stop.kind === 'unit'}
					{@const id = stop.unitId}
					<div class="acts">
						<Button variant="primary" onclick={() => void learnWithTutor(store, id)}>Learn with the tutor</Button>
						<Button onclick={() => void goto(unitHref(g.course.id, id))}>Open unit</Button>
						<Button onclick={() => void openNotes(store, id)}>Notes</Button>
						<Button onclick={() => newQuiz(store, 'checkpoint', [id])}>Quiz it</Button>
						<Button onclick={() => practice(store, id)}>Practise</Button>
						<Button variant="quiet" onclick={() => showOnMap([id])}>Show on map</Button>
					</div>
				{:else}
					{@const ids = stop.unitIds}
					<ul class="units">
						{#each ids as id (id)}
							{@const j = all.findIndex((s) => s.kind === 'unit' && s.unitId === id)}
							<li>
								<button type="button" class="member dx-dith" onclick={() => pick(j)}>
									<i class="sw {bands.get(id) ?? 'notStarted'}" style:mask={bandMask(bands.get(id) ?? 'notStarted')}></i>
									<span>{titleOf.get(id)}</span>
								</button>
							</li>
						{/each}
					</ul>
					<div class="acts">
						<Button variant="primary" onclick={() => newQuiz(store, 'checkpoint', ids)}>Take the checkpoint</Button>
						<Button onclick={() => newQuiz(store, 'practice', ids)}>Practice quiz</Button>
						<Button variant="quiet" onclick={() => showOnMap(ids)}>Show on map</Button>
					</div>
				{/if}
			</section>
		{/if}
	{/if}
</div>

<style>
	.topics {
		display: grid;
		gap: 12px;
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
	.seg {
		fill: none;
		stroke: var(--dx-line-3);
		stroke-width: 2;
		stroke-dasharray: 4 6;
		stroke-linecap: round;
	}
	.seg.odd {
		stroke: var(--dx-ink-3);
	}
	.seg.solid {
		stroke: var(--dx-accent);
		stroke-width: 3;
		stroke-dasharray: none;
	}
	.stops {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.stops li {
		position: absolute;
		inline-size: 112px;
		transform: translate(-50%, -14px);
		display: grid;
		justify-items: center;
	}
	.chapter {
		position: absolute;
		inset-inline-start: 0;
		justify-self: start;
		inset-block-end: calc(100% + 2px);
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
		color: var(--dx-ink-2);
	}
	.chapter.odd {
		color: var(--dx-ink-3);
	}
	.stop {
		position: relative;
		display: grid;
		justify-items: center;
		gap: 4px;
		inline-size: 100%;
		padding: 0 2px 4px;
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
		border: 1px solid var(--dx-line-3);
		border-radius: var(--dx-r-sm);
		background: var(--dx-pane-solid);
		color: var(--dx-ink-2);
	}
	.fill {
		inline-size: 100%;
		block-size: 100%;
		background: var(--dx-accent);
	}
	.notStarted .fill {
		background: none;
	}
	.strong .node,
	.shaky .node {
		border-color: var(--dx-accent);
	}
	.shaky .node {
		border-style: dotted;
	}
	.cp .node {
		color: var(--dx-accent-ink);
	}
	.cp.notStarted .node {
		color: var(--dx-ink-3);
	}
	.node :global(svg) {
		inline-size: 15px;
		block-size: 15px;
	}
	.you .node {
		outline: 2px solid var(--dx-ink);
		outline-offset: 3px;
	}
	[aria-pressed='true'] .node {
		box-shadow: 0 0 0 6px var(--dx-sunk);
	}
	.me {
		position: absolute;
		inset-block-start: -20px;
		color: var(--dx-ink);
	}
	.name {
		font-size: 12px;
		line-height: 1.25;
		color: var(--dx-ink);
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.cp .name {
		color: var(--dx-ink-2);
	}
	.you .name {
		font-weight: 600;
		color: var(--dx-accent-ink);
	}
	.tip {
		position: absolute;
		z-index: 2;
		inset-block-start: calc(100% + 2px);
		inline-size: max-content;
		max-inline-size: 220px;
		padding: 4px 8px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane-solid);
		font-size: 12px;
		color: var(--dx-ink);
		pointer-events: none;
		display: none;
	}
	.first .tip {
		inset-inline-start: 0;
	}
	.last .tip {
		inset-inline-end: 0;
	}
	.stop:hover .tip,
	.stop:focus-visible .tip {
		display: block;
	}
	.end {
		margin: 0;
	}
	.detail {
		display: grid;
		gap: 12px;
		padding: 12px 14px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane-solid);
	}
	.detail header {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 4px 12px;
	}
	.detail .t {
		font-size: 15px;
		font-weight: 600;
		color: var(--dx-ink);
	}
	.detail .dx-label {
		display: inline-flex;
		align-items: center;
		gap: 5px;
	}
	.sw {
		display: inline-block;
		inline-size: 10px;
		block-size: 10px;
		background: var(--dx-accent);
	}
	.sw.notStarted {
		background: none;
		box-shadow: inset 0 0 0 1px var(--dx-line-3);
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.units {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
		gap: 4px;
	}
	.member {
		display: flex;
		align-items: center;
		gap: 8px;
		inline-size: 100%;
		padding: 6px 8px;
		border: 1px solid var(--dx-line);
		background: var(--dx-sunk);
		color: var(--dx-ink);
		font-size: 13px;
		text-align: start;
		cursor: pointer;
	}
</style>
