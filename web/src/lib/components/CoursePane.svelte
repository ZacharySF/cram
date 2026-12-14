<script lang="ts">
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Zap from '@lucide/svelte/icons/zap';
	import { untrack } from 'svelte';
	import CourseDelete from '#lib/components/CourseDelete.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import Meter from '#lib/dx/Meter.svelte';
	import { live } from '#lib/api/events.svelte.ts';
	import type { Course } from '#lib/api/bindings.ts';
	import { daysUntil, minutes, pct, recallWords, shortDate, time } from '#lib/format.ts';

	/**
	 * A course on Home as one of CRAM's panes, a little see-through so the field shows: the course in pixel type with
	 * its subject, the exam and today's time, and recall as a dithered bar against the target. Marks where it came
	 * from, whether it's shared, and whether its share has an update waiting. No count of cards due: Begin in the
	 * course says what to do, and Home's chips (home/Ask.svelte) and the bell's inbox say what is due and Continue.
	 * The pane opens the course (a quick cram opens on its tutor chat); a ⋯ in its corner, shown on hover, deletes it
	 * after asking in place. Every pane is the same size: name and subject keep to one line (the whole in a tooltip)
	 * and Recall sits at the bottom. On a phone the exam line becomes the eyebrow over the name.
	 */
	let { course }: { course: Course } = $props();

	const store = $derived(live.course(course.id));
	$effect(() => {
		store.graph.ensure();
		store.plan.ensure();
	});
	// an imported course asks its share whether there's a newer revision (at most every ten minutes, like the map)
	$effect(() => {
		if (course.origin?.shareId && store.graph.value) untrack(() => store.checkForUpdate());
	});

	const exam = $derived.by(() => {
		if (course.quick) return `Started ${shortDate(course.createdAt)}`;
		if (course.examAt === null) return 'No exam date';
		const days = daysUntil(course.examAt);
		if (days < 0) return `Was ${shortDate(course.examAt)}`;
		if (days === 0) return `Today at ${time(course.examAt)}`;
		if (days === 1) return `Tomorrow at ${time(course.examAt)}`;
		return `${shortDate(course.examAt)} · ${days} days`;
	});
	const examLabel = $derived(course.quick ? 'Quick cram' : course.examLabel || 'Exam');

	const states = $derived(store.graph.value?.states);
	const recall = $derived.by(() => {
		const st = states?.filter((s) => s.recall !== null) ?? [];
		return st.length ? st.reduce((s, x) => s + (x.recall ?? 0), 0) / st.length : null;
	});
	const units = $derived(store.graph.value?.units.length ?? 0);
	const mastered = $derived(states?.filter((s) => s.status === 'mastered' || s.status === 'fading').length ?? 0);
	const today = $derived(store.plan.value?.days[0]);
	const todayMin = $derived(today ? today.items.reduce((s, i) => s + (i.done ? 0 : i.minutes), 0) : null);

	const update = $derived(store.update.value?.available ? store.update.value : null);
</script>

<div class="wrap">
	<a class="pane dx-pane" class:quick={course.quick} href={course.quick ? `/c/${course.id}?dock=1` : `/c/${course.id}`}>
		<p class="eyebrow dx-label num">{examLabel} · {exam}</p>
		<header>
			<h2 class="title dx-pixel" title={course.title}>{course.title}</h2>
			{#if course.quick || course.origin || course.share || update}
				<span class="marks">
					{#if update}<span class="dx-chip upd" title={`${course.origin?.author || 'The sharer'} published revision ${update.latest}. Open the course to apply it.`}><span class="dx-dot" aria-hidden="true"></span>update</span>{/if}
					{#if course.quick}<span class="dx-chip" title="A quick cram: one thing gone over with the tutor"><Zap size={11} aria-hidden="true" />quick</span>{/if}
					{#if course.origin}<span class="dx-chip" title={course.origin.shareId ? 'Added from a share link' : 'Added from a .cram file'}>{course.origin.author ? `from ${course.origin.author}` : 'imported'}</span>{/if}
					{#if course.share}<span class="dx-chip" title={`Published as a link, revision ${course.share.revision}`}>shared</span>{/if}
				</span>
			{/if}
			<ArrowRight size={16} aria-hidden="true" />
		</header>
		<p class="subject dx-soft" title={course.subject || undefined}>{course.subject || (course.quick ? 'One thing with the tutor' : 'No subject yet')}</p>

		<dl>
			<div class="exam-cell">
				<dt class="dx-label">{examLabel}</dt>
				<dd class="num">{exam}</dd>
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
				<span class="dx-label num">
					{#if store.graph.error}Couldn’t load this course{:else if recall === null}{units ? `${mastered} of ${units} units mastered` : store.graph.value ? 'No units yet' : 'Loading'}{:else}{recallWords(recall)} · {pct(recall)}{/if}
				</span>
			</div>
			<Meter value={recall ?? 0} mark={course.settings.targetRetention} label={`Recall ${recall === null ? 'not measured yet' : pct(recall)}; target ${pct(course.settings.targetRetention)}`} />
		</div>
	</a>
	<CourseDelete {course} cover />
</div>

<style>
	/* every pane on Home the same size whatever its words: one line each for name and subject, the pane filling its
	 * grid cell, and Recall pinned to the bottom so the meters line up across a row */
	.wrap {
		position: relative;
		display: grid;
		min-inline-size: 0;
	}
	/* the ⋯ stays out of the way until the pane is pointed at or focused; on touch it always shows */
	.wrap > :global(.more) {
		opacity: 0;
		transition: opacity 140ms var(--dx-ease);
	}
	.wrap:hover > :global(.more),
	.wrap:focus-within > :global(.more) {
		opacity: 1;
	}
	@media (hover: none) {
		.wrap > :global(.more) {
			opacity: 1;
		}
	}
	/* a pane, a little see-through so the dotted field shows */
	.pane {
		display: flex;
		flex-direction: column;
		gap: 12px;
		min-inline-size: 0;
		padding: 18px 18px 16px;
		background-color: color-mix(in oklch, var(--dx-pane-solid) 72%, transparent);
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
	.eyebrow {
		display: none;
	}
	header {
		display: flex;
		align-items: center;
		gap: 10px;
		min-inline-size: 0;
		/* room for the ⋯ in the corner */
		padding-inline-end: 30px;
	}
	header > :global(svg) {
		flex: none;
		color: var(--dx-ink-3);
		transition: translate 160ms var(--dx-ease);
	}
	.title {
		flex: 1;
		min-inline-size: 0;
		font-size: 24px;
		line-height: 1.1;
		color: var(--dx-ink);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.marks {
		display: flex;
		gap: 4px;
		min-inline-size: 0;
	}
	.marks .dx-chip {
		max-inline-size: 16ch;
		overflow: hidden;
		text-overflow: ellipsis;
		color: var(--dx-ink-3);
	}
	.marks .upd {
		--tone: var(--dx-accent-ink);
		color: var(--dx-accent-ink);
	}
	.subject {
		font-size: 13.5px;
		margin-block-start: -6px;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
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
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.recall {
		display: grid;
		gap: 6px;
		margin-block-start: auto;
	}
	.line {
		display: flex;
		justify-content: space-between;
		gap: 8px;
	}
	@media (max-width: 760px) {
		/* on a phone the exam line is the eyebrow over the name; the cell for it goes */
		.eyebrow {
			display: block;
			margin-block-end: -6px;
			color: var(--dx-ink-2);
		}
		.exam-cell {
			display: none;
		}
		dl {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
