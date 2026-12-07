<script lang="ts">
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Loader from '#lib/dx/Loader.svelte';
	import Meter from '#lib/dx/Meter.svelte';
	import { live } from '#lib/api/events.svelte.ts';
	import type { Course } from '#lib/api/bindings.ts';
	import { countdown, minutes, pct, recallWords } from '#lib/format.ts';

	/** A course on Home: what it is, how far the exam is, today's time, and recall as a dithered bar. */
	let { course }: { course: Course } = $props();

	const store = $derived(live.course(course.id));
	$effect(() => {
		store.graph.ensure();
		store.plan.ensure();
	});

	const when = $derived(countdown(course.examAt));
	const today = $derived(store.plan.value?.days[0]);
	const todayMin = $derived(today ? today.items.reduce((s, i) => s + (i.done ? 0 : i.minutes), 0) : null);
	const recall = $derived.by(() => {
		const st = store.graph.value?.states.filter((s) => s.recall !== null) ?? [];
		return st.length ? st.reduce((s, x) => s + (x.recall ?? 0), 0) / st.length : null;
	});
	const units = $derived(store.graph.value?.units.length ?? 0);
	const mastered = $derived(store.graph.value?.states.filter((s) => s.status === 'mastered' || s.status === 'fading').length ?? 0);
</script>

<a class="pane dx-pane" href={`/c/${course.id}`}>
	<header>
		<h2 class="title dx-pixel">{course.title}</h2>
		<ArrowRight size={16} aria-hidden="true" />
	</header>
	<p class="subject dx-soft">{course.subject || 'No subject yet'}</p>

	<dl>
		<div>
			<dt class="dx-label">{course.examLabel || 'Exam'}</dt>
			<dd>
				{when.words}
			</dd>
		</div>
		<div>
			<dt class="dx-label">Today</dt>
			<dd class="num">
				{#if todayMin === null}{#if store.plan.error}—{:else}<Loader kind="breathe" size={12} label="Planning" />{/if}{:else if todayMin === 0}Done for today{:else}{minutes(todayMin)}{/if}
			</dd>
		</div>
	</dl>

	<div class="recall">
		<div class="line">
			<span class="dx-label">Recall</span>
			<span class="dx-label">
				{#if recall === null}{units ? `${mastered} of ${units} units mastered` : store.graph.loading ? 'Loading' : 'No units yet'}{:else}{recallWords(recall)} · {pct(recall)}{/if}
			</span>
		</div>
		<Meter value={recall ?? 0} mark={course.settings.targetRetention} label={`Recall ${recall === null ? 'not measured yet' : pct(recall)}; target ${pct(course.settings.targetRetention)}`} />
	</div>
</a>

<style>
	.pane {
		display: grid;
		gap: 12px;
		padding: 18px 18px 16px;
		color: inherit;
		text-decoration: none;
		transition: border-color 160ms var(--dx-ease);
	}
	.pane:hover {
		border-color: var(--dx-line-3);
		text-decoration: none;
	}
	.pane:hover :global(.lucide-arrow-right) {
		color: var(--dx-accent-ink);
		translate: 2px 0;
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}
	header :global(svg) {
		color: var(--dx-ink-3);
		transition: translate 160ms var(--dx-ease);
	}
	.title {
		font-size: 24px;
		line-height: 1.1;
		color: var(--dx-ink);
	}
	.subject {
		font-size: 13.5px;
		margin-block-start: -6px;
	}
	dl {
		margin: 4px 0 0;
		display: grid;
		grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
		gap: 12px;
	}
	dl div {
		display: grid;
		gap: 2px;
	}
	dd {
		margin: 0;
		font-size: 13.5px;
		color: var(--dx-ink);
	}
	.recall {
		display: grid;
		gap: 6px;
	}
	.line {
		display: flex;
		justify-content: space-between;
		gap: 8px;
	}
</style>
