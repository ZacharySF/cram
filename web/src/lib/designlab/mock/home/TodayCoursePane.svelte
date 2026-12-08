<script lang="ts">
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Meter from '#lib/dx/Meter.svelte';
	import { minutes, pct, recallWords } from '#lib/format.ts';
	import type { MockCourse } from '../data.ts';

	/**
	 * `#lib/components/CoursePane.svelte` drawn from a MockCourse instead of the live stores: pixel title, marks
	 * chips, subject, exam and today rows, recall line over the real dithered Meter (target 90%, the fixture's).
	 */
	let { course, marks = [] }: { course: MockCourse; marks?: string[] } = $props();

	const TARGET = 0.9;
	const [examLabel, examDate] = $derived(course.exam.split(' · '));
	const exam = $derived(course.daysLeft === null ? { label: 'Exam', words: 'No exam date, just keeping it fresh' } : { label: examLabel, words: `${examDate} · ${course.daysLeft} days` });
</script>

<div class="pane dx-pane">
	<header>
		<h2 class="title dx-pixel">{course.code}</h2>
		{#if marks.length}
			<span class="marks">
				{#each marks as m (m)}<span class="dx-chip">{m}</span>{/each}
			</span>
		{/if}
		<ArrowRight size={16} aria-hidden="true" />
	</header>
	<p class="subject dx-soft">{course.title}</p>

	<dl>
		<div>
			<dt class="dx-label">{exam.label}</dt>
			<dd>{exam.words}</dd>
		</div>
		<div>
			<dt class="dx-label">Today</dt>
			<dd class="num">{minutes(course.todayMin)}</dd>
		</div>
	</dl>

	<div class="recall">
		<div class="line">
			<span class="dx-label">Recall</span>
			<span class="dx-label">{recallWords(course.recall)} · {pct(course.recall)}</span>
		</div>
		<Meter value={course.recall} mark={TARGET} label={`Recall ${pct(course.recall)}; target ${pct(TARGET)}`} />
	</div>
</div>

<style>
	.pane {
		display: grid;
		gap: 12px;
		padding: 18px 18px 16px;
		color: inherit;
	}
	.marks {
		display: flex;
		gap: 4px;
		margin-inline-start: auto;
		min-inline-size: 0;
	}
	.marks .dx-chip {
		display: inline-block;
		line-height: 18px;
		min-block-size: 20px;
		font-size: 10.5px;
		color: var(--dx-ink-3);
		overflow: hidden;
		text-overflow: ellipsis;
		max-inline-size: 18ch;
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}
	header :global(svg) {
		color: var(--dx-ink-3);
	}
	.title {
		margin: 0;
		font-size: 24px;
		line-height: 1.1;
		color: var(--dx-ink);
	}
	.subject {
		margin: -6px 0 0;
		font-size: 13.5px;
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
