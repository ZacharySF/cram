<script lang="ts">
	import Zap from '@lucide/svelte/icons/zap';
	import { untrack } from 'svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import { live } from '#lib/api/events.svelte.ts';
	import { resumeStep } from '#lib/actions.ts';
	import type { Course } from '#lib/api/bindings.ts';
	import { daysUntil, minutes, pct, shortDate, time } from '#lib/format.ts';

	/**
	 * A course on Home as a hairline widget: under a top hairline, the code and name with the exam line on the right,
	 * the cards due now as a big light figure, and one quiet line (recall, minutes left today). Marks where it came
	 * from, whether it's shared, and whether its share has an update waiting. The whole widget opens the course; a
	 * quick cram is marked as one and opens on its tutor chat. Under it, a Continue link goes back to what the learner
	 * was last on there, while it is unfinished.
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
		const label = course.examLabel || 'Exam';
		if (course.examAt === null) return 'No exam date';
		const days = daysUntil(course.examAt);
		if (days < 0) return `${label} was ${shortDate(course.examAt)}`;
		if (days === 0) return `${label} today at ${time(course.examAt)}`;
		if (days === 1) return `${label} tomorrow at ${time(course.examAt)}`;
		return `${label} · ${shortDate(course.examAt)} · ${days} days`;
	});

	const states = $derived(store.graph.value?.states);
	const due = $derived(states ? states.reduce((s, x) => s + x.cardsDue, 0) : null);
	const recall = $derived.by(() => {
		const st = states?.filter((s) => s.recall !== null) ?? [];
		return st.length ? st.reduce((s, x) => s + (x.recall ?? 0), 0) / st.length : null;
	});
	const units = $derived(store.graph.value?.units.length ?? 0);
	const mastered = $derived(states?.filter((s) => s.status === 'mastered' || s.status === 'fading').length ?? 0);
	const today = $derived(store.plan.value?.days[0]);
	const todayMin = $derived(today ? today.items.reduce((s, i) => s + (i.done ? 0 : i.minutes), 0) : null);

	const quiet = $derived.by(() => {
		const parts: string[] = [];
		if (recall !== null) parts.push(`Recall ${pct(recall)}`);
		else if (store.graph.value && course.quick) parts.push(store.graph.value.chats.length ? 'Pick up where you left off' : 'Not started');
		else if (store.graph.value) parts.push(units ? `${mastered} of ${units} units mastered` : 'No units yet');
		if (todayMin !== null) parts.push(todayMin === 0 ? 'done for today' : `${minutes(todayMin)} today`);
		return parts.join(' · ');
	});

	const update = $derived(store.update.value?.available ? store.update.value : null);
	// what the learner was last on in this course, while it is unfinished (the course's play button says the same)
	const resume = $derived(resumeStep(store));
</script>

<div class="pane">
	<a class="widget" class:quick={course.quick} href={course.quick ? `/c/${course.id}/tutor` : `/c/${course.id}`}>
		<header>
			<span class="exam num">{exam}</span>
			<h2><span class="code">{course.title}</span>{#if course.subject}{' '}<span class="name">{course.subject}</span>{/if}</h2>
		</header>

		<p class="figure">
			{#if due !== null}
				<span class="dx-figure num">{due}</span><span class="unit">{due === 1 ? 'card due' : 'cards due'}</span>
			{:else if store.graph.error}
				<span class="dx-figure">—</span><span class="unit">Couldn’t load this course</span>
			{:else}
				<span class="dx-figure wait" aria-hidden="true">0</span><Loader kind="breathe" size={14} label="Loading" />
			{/if}
		</p>

		<p class="quiet num">
			{#if quiet}{quiet}{:else if store.plan.error && store.graph.error}Open it to try again{:else}&nbsp;{/if}
		</p>

		{#if course.quick || course.origin || course.share || update}
			<p class="marks">
				{#if course.quick}<span class="dx-chip" style:--tone="var(--dx-accent)" title="A quick cram: one thing gone over with the tutor"><Zap size={12} aria-hidden="true" />quick cram</span>{/if}
				{#if course.origin}<span class="dx-chip" title={course.origin.shareId ? 'Added from a share link' : 'Added from a .cram file'}>{course.origin.author ? `from ${course.origin.author}` : 'imported'}</span>{/if}
				{#if course.share}<span class="dx-chip" title={`Published as a link, revision ${course.share.revision}`}>shared</span>{/if}
				{#if update}<span class="dx-chip" style:--tone="var(--dx-accent)" title={`${course.origin?.author || 'The sharer'} published revision ${update.latest}. Open the course to apply it.`}><span class="dx-dot" aria-hidden="true"></span>update waiting</span>{/if}
			</p>
		{/if}
	</a>
	{#if resume}
		<button type="button" class="continue dx-link" title={`Continue where you left off: ${resume.label} · ${resume.detail}`} onclick={resume.run}>Continue · {resume.label}</button>
	{/if}
</div>

<style>
	.pane {
		display: grid;
		align-content: start;
		min-inline-size: 0;
	}
	.continue {
		justify-self: start;
		max-inline-size: 100%;
		margin-block-start: 6px;
		padding: 0;
		background: none;
		border: 0;
		font: inherit;
		font-size: 13.5px;
		text-align: start;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		cursor: pointer;
	}
	.widget {
		display: grid;
		align-content: start;
		gap: 18px;
		padding-block: 16px 4px;
		border-block-start: 1px solid var(--dx-line-2);
		color: inherit;
		text-decoration: none;
		transition: border-color 160ms var(--dx-ease);
	}
	.widget:hover {
		border-color: var(--dx-accent);
		text-decoration: none;
	}
	.widget:hover .code {
		color: var(--dx-accent-ink);
	}
	/* the exam line floats on the right of the heading's first line; a long name wraps under it to the full width */
	header::after {
		content: '';
		display: block;
		clear: both;
	}
	h2 {
		font-size: 22px;
		line-height: 1.2;
		font-weight: 600;
		letter-spacing: -0.01em;
		color: var(--dx-ink);
		text-wrap: pretty;
	}
	.code {
		white-space: nowrap;
		transition: color 160ms var(--dx-ease);
	}
	/* a quick cram is named by the learner's own words: let them wrap */
	.quick .code {
		white-space: normal;
	}
	.name {
		font-weight: 400;
		color: var(--dx-ink-3);
	}
	.exam {
		float: inline-end;
		margin-inline-start: 16px;
		padding-block-start: 6px;
		white-space: nowrap;
		font-size: 13.5px;
		line-height: 1.3;
		font-weight: 600;
		color: var(--dx-ink-2);
	}
	.figure {
		display: flex;
		align-items: baseline;
		gap: 12px;
		margin-block-start: 6px;
	}
	.dx-figure {
		font-size: 76px;
		color: var(--dx-ink);
	}
	.dx-figure.wait {
		visibility: hidden;
		inline-size: 0;
	}
	.unit {
		font-size: 15px;
		color: var(--dx-ink-3);
	}
	.quiet {
		font-size: 14px;
		color: var(--dx-ink-3);
	}
	.marks {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.marks .dx-chip {
		max-inline-size: 22ch;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	@media (max-width: 760px) {
		/* on a phone the exam line sits above the heading as its eyebrow */
		.exam {
			float: none;
			display: block;
			margin: 0 0 4px;
			padding: 0;
			white-space: normal;
		}
		.dx-figure {
			font-size: 60px;
		}
	}
</style>
