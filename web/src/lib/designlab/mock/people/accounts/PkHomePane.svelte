<script lang="ts">
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Meter from '#lib/dx/Meter.svelte';
	import { minutes, pct, recallWords } from '#lib/format.ts';
	import type { MockCourse } from '../../data.ts';

	/**
	 * Home's course pane (TodayCoursePane's rows: code, marks, subject, exam, today, recall over the dithered Meter)
	 * in the picked look: Inter instead of the pixel title, dotted pill chips.
	 */
	let { course, marks = [] }: { course: MockCourse; marks?: string[] } = $props();

	const TARGET = 0.9;
	const [examLabel, examDate] = $derived(course.exam.split(' · '));
	const exam = $derived(course.daysLeft === null ? { label: 'Exam', words: 'No exam date, just keeping it fresh' } : { label: examLabel, words: `${examDate} · ${course.daysLeft} days` });
</script>

<div class="pane pk-pane">
	<header>
		<h2 class="code">{course.code}</h2>
		{#each marks as m (m)}<span class="pk-chip">{m}</span>{/each}
		<span class="grow"></span>
		<ArrowRight size={16} aria-hidden="true" />
	</header>
	<p class="subject pk-soft">{course.title}</p>
	<dl>
		<div>
			<dt class="pk-label">{exam.label}</dt>
			<dd>{exam.words}</dd>
		</div>
		<div>
			<dt class="pk-label">Today</dt>
			<dd>{minutes(course.todayMin)}</dd>
		</div>
	</dl>
	<div class="recall">
		<div class="line">
			<span class="pk-label">Recall</span>
			<span class="pk-label">{recallWords(course.recall)} · {pct(course.recall)}</span>
		</div>
		<Meter value={course.recall} mark={TARGET} label={`Recall ${pct(course.recall)}; target ${pct(TARGET)}`} />
	</div>
</div>

<style>
	.pane {
		display: grid;
		gap: 12px;
		padding: 20px 20px 18px;
	}
	header {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	header :global(svg) {
		color: var(--dx-ink-3);
	}
	.grow {
		flex: 1;
	}
	.code {
		margin: 0;
		font: 600 22px / 1.1 var(--pk-ui);
		letter-spacing: -0.01em;
	}
	.subject {
		margin: -6px 0 0;
		font-size: 14px;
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
		font-size: 14px;
	}
	.recall {
		display: grid;
		gap: 6px;
	}
	.line {
		display: flex;
		justify-content: space-between;
	}
</style>
