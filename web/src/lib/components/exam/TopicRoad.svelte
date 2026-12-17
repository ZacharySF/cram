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
	 * The rest of the props set its size and shape; left out, it is at its smallest, as many stops to a row as fit.
	 */
	let {
		store,
		plan,
		stopSize = 28,
		labelSize = 12,
		per: perRow,
		climb = false,
		districts = false,
		panel = true,
		picked = $bindable(-1)
	}: {
		store: CourseStore;
		plan: Plan | null;
		/** a stop's side, px */
		stopSize?: number;
		/** a stop's name, px */
		labelSize?: number;
		/** stops to a row (default: as many as fit); 1 runs the road straight down with each name beside its stop */
		per?: number;
		/** the rows run bottom to top, the last stop at the top */
		climb?: boolean;
		/** each chapter starts a row of its own, on a band of its own */
		districts?: boolean;
		/** picking a stop opens its actions below the road; off, the caller shows what it likes for `picked` */
		panel?: boolean;
		/** the picked stop's index, -1 for none */
		picked?: number;
	} = $props();
	const g = $derived(store.graph.value!);

	const bands = $derived(new Map(g.readiness.units.map((u) => [u.unitId, u.band])));
	const onExam = $derived(new Set(g.readiness.units.map((u) => u.unitId)));
	const road = $derived(roadmap(g.units, bands, nextUnit(store), onExam));
	const all = $derived(road.stops);
	const you = $derived(road.you);

	/** one stop on a line: the road straight down, each name beside its stop */
	const line = $derived(perRow === 1);
	/** a stop's slot across, the room its name wraps in (112 at the smallest size) */
	const slotW = $derived(line ? 640 : Math.max(112, Math.round(labelSize * 9.3), stopSize + 48));
	const PAD = $derived(line ? stopSize / 2 + 4 : slotW / 2);
	const ROW = $derived(line ? stopSize + 50 : 112 + (stopSize - 28) + (labelSize - 12) * 2.5 + (districts ? 28 : 0));
	const TOP = $derived(44 + (stopSize - 28) / 2);
	let width = $state(1000);
	const per = $derived(perRow ?? Math.max(2, Math.min(9, Math.floor((width - 2 * PAD) / (slotW + 12)) + 1)));
	const firstOfChapter = (i: number) => i === 0 || all[i - 1].kind === 'checkpoint';
	/** left to right, then right to left; with `districts` each chapter opens a new row */
	const slots = $derived.by(() => {
		if (!districts) return rows(all.length, per);
		let row = -1;
		let at = per;
		return all.map((_, i) => {
			if (firstOfChapter(i) || at === per) {
				row++;
				at = 0;
			}
			const col = row % 2 ? per - 1 - at : at;
			at++;
			return { row, col };
		});
	});
	const lastRow = $derived(slots.length ? slots[slots.length - 1].row : 0);
	/** room between two stops in a row, which a chapter label may not overrun into the next stop's you marker */
	const gap = $derived(line ? slotW : (width - 2 * PAD) / (per - 1));
	const x = (col: number) => (line ? PAD : PAD + (col * (width - 2 * PAD)) / (per - 1));
	const y = (row: number) => TOP + (climb ? lastRow - row : row) * ROW;
	const height = $derived(TOP + lastRow * ROW + 70 + (stopSize - 28) / 2 + (labelSize - 12) * 2.5);

	/**
	 * The road from stop `i` to `i + 1`: straight along a row, else on to the row's end, a half circle round it into
	 * the next row, and along to the stop (a row cut short by a chapter ends early).
	 */
	function seg(i: number): string {
		const p = slots[i];
		const c = slots[i + 1];
		const d = `M ${x(p.col)} ${y(p.row)}`;
		if (c.row === p.row || line) return `${d} L ${x(c.col)} ${y(c.row)}`;
		const end = p.row % 2 ? 0 : per - 1;
		const sweep = (end === per - 1) !== climb ? 1 : 0;
		return `${d} L ${x(end)} ${y(p.row)} A ${ROW / 2} ${ROW / 2} 0 0 ${sweep} ${x(end)} ${y(c.row)} L ${x(c.col)} ${y(c.row)}`;
	}
	/** chapter index of each stop, so alternate chapters wear alternate stretches of road */
	const chapterNo = $derived.by(() => {
		let n = 0;
		return all.map((s, i) => (i > 0 && all[i - 1].kind === 'checkpoint' ? ++n : n));
	});
	/** with `districts`, each chapter's band: from above its first row to below its last */
	const zones = $derived.by(() => {
		if (!districts) return [];
		const out: { top: number; bottom: number }[] = [];
		all.forEach((_, i) => {
			const at = y(slots[i].row);
			const n = chapterNo[i];
			out[n] = out[n] ? { top: Math.min(out[n].top, at), bottom: Math.max(out[n].bottom, at) } : { top: at, bottom: at };
		});
		return out.map((z) => ({ y: z.top - stopSize / 2 - 34, h: z.bottom - z.top + stopSize + 34 + labelSize * 2.5 + 22 }));
	});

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
		<div
			class="road"
			class:line
			class:big={stopSize !== 28 || labelSize !== 12}
			bind:clientWidth={width}
			style:block-size={`${height}px`}
			style:--stop={`${stopSize}px`}
			style:--label={`${labelSize}px`}
			style:--slot={`${slotW}px`}
		>
			<svg {width} {height} aria-hidden="true">
				{#each zones as z, n (n)}
					<rect class="zone" class:odd={n % 2 === 1} x="1" y={z.y} width={Math.max(0, width - 2)} height={z.h} />
				{/each}
				{#each all.slice(0, -1) as _, i (i)}
					<path class="seg" class:odd={chapterNo[i + 1] % 2 === 1} class:solid={road.solid[i]} d={seg(i)} />
				{/each}
			</svg>
			<ul class="stops" aria-label="Exam roadmap, a stop per topic">
				{#each all as s, i (s.kind === 'unit' ? s.unitId : `cp:${s.chapter}`)}
					{@const at = slots[i]}
					<li style:inset-inline-start={`${x(at.col)}px`} style:inset-block-start={`${y(at.row)}px`}>
						{#if firstOfChapter(i)}<span class="chapter dx-label" class:odd={chapterNo[i] % 2 === 1} style:max-inline-size={`${at.col === per - 1 && !line ? slotW : Math.min((180 * slotW) / 112, gap - 16)}px`} title={chapterName(s.chapter)}>{chapterName(s.chapter)}</span>{/if}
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

		{#if stop && panel}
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
		inline-size: var(--slot, 112px);
		transform: translate(-50%, calc(var(--stop, 28px) / -2));
		display: grid;
		justify-items: center;
	}
	.zone {
		fill: var(--dx-sunk);
		stroke: var(--dx-line);
	}
	.zone.odd {
		fill: none;
	}
	.big .chapter {
		font-size: calc(var(--label) * 0.86);
	}
	.line li {
		transform: translate(calc(var(--stop) / -2), calc(var(--stop) / -2));
		justify-items: start;
	}
	.line .stop {
		grid-template-columns: var(--stop) minmax(0, 1fr);
		align-items: center;
		justify-items: start;
		gap: 14px;
		text-align: start;
	}
	.line .chapter {
		inset-inline-start: calc(var(--stop) + 16px);
	}
	.line .name {
		-webkit-line-clamp: 1;
		line-clamp: 1;
	}
	.line .me {
		inset-block-start: calc(var(--stop) / 2 - 8px);
		inset-inline-end: calc(100% + 10px);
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
		inline-size: var(--stop, 28px);
		block-size: var(--stop, 28px);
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
		inline-size: calc(var(--stop, 28px) * 0.54);
		block-size: calc(var(--stop, 28px) * 0.54);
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
		font-size: var(--label, 12px);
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
