<script lang="ts">
	import Upload from '@lucide/svelte/icons/upload';
	import X from '@lucide/svelte/icons/x';
	import FileText from '@lucide/svelte/icons/file-text';
	import Button from '#lib/dx/Button.svelte';
	import Toggle from '#lib/dx/Toggle.svelte';
	import { WEEKDAYS } from '#lib/format.ts';
	import { SOURCE_KINDS } from '#lib/model.ts';
	import { NEW_COURSE } from './material.ts';

	/**
	 * `#lib/components/NewCourse.svelte` redrawn static (the real one calls the API and the live store): course and
	 * subject, the exam row with its no-exam switch, minutes a day (or by weekday), the dashed drop zone with the file
	 * list and kind chips, the optional steer, and "Build my map". `sheet` adds the Cancel the sheet shows.
	 */
	type File = { name: string; size: string; kind: string };
	let {
		sheet = false,
		byWeekday = false,
		files = [],
		instructions = ''
	}: { sheet?: boolean; byWeekday?: boolean; files?: File[]; instructions?: string } = $props();
	const WEEK = [45, 45, 45, 45, 45, 90, 0];
</script>

<div class="new">
	<section class="row two">
		<label class="dx-field">
			<span class="dx-label">Course</span>
			<input class="dx-input" value={NEW_COURSE.code} placeholder="MATH 251" readonly tabindex="-1" />
		</label>
		<label class="dx-field">
			<span class="dx-label">Subject</span>
			<input class="dx-input" value={NEW_COURSE.title} placeholder="Calculus III" readonly tabindex="-1" />
		</label>
	</section>

	<section class="row">
		<div class="exam-head">
			<span class="dx-label">Exam</span>
			<Toggle checked={false} label="No exam, just keep it fresh" />
		</div>
		<div class="exam">
			<input class="dx-input" value={NEW_COURSE.exam} aria-label="Exam name" readonly tabindex="-1" />
			<input class="dx-input" type="date" value="2026-12-20" aria-label="Exam day" readonly tabindex="-1" />
			<input class="dx-input" type="time" value="09:00" aria-label="Exam time" readonly tabindex="-1" />
		</div>
		<p class="dx-hint">{NEW_COURSE.examWords}</p>
	</section>

	<section class="row">
		<span class="dx-label">Time a day</span>
		{#if !byWeekday}
			<div class="minutes">
				<input class="dx-input num" type="number" value="60" aria-label="Minutes per day" readonly tabindex="-1" />
				<span class="dx-soft">minutes, every day</span>
				<span class="dx-link">Different by weekday</span>
			</div>
		{:else}
			<div class="week">
				{#each WEEKDAYS as d, i (d)}
					<label class="day">
						<span class="dx-label">{d}</span>
						<input class="dx-input num" type="number" value={WEEK[i]} aria-label={`${d} minutes`} readonly tabindex="-1" />
					</label>
				{/each}
			</div>
			<p class="dx-hint">0 is a rest day. <span class="dx-link">Same every day</span></p>
		{/if}
	</section>

	<section class="row">
		<span class="dx-label">Your material</span>
		<div class="drop">
			<Upload size={18} aria-hidden="true" />
			<p>Drop the syllabus, textbooks, slides, notes and past exams here</p>
			<span class="dx-link">or choose files</span>
		</div>
		{#if files.length}
			<ul class="files">
				{#each files as f (f.name)}
					<li>
						<FileText size={14} aria-hidden="true" />
						<span class="name">{f.name}</span>
						<span class="dx-label num">{f.size}</span>
						<select class="dx-chip kind" value={f.kind} aria-label={`Kind of ${f.name}`} tabindex="-1">
							{#each SOURCE_KINDS as k (k.value)}<option value={k.value}>{k.label}</option>{/each}
						</select>
						<span class="dx-icon"><X /></span>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="dx-hint">Without files the builder works from the course name and subject alone. You can add files later.</p>
		{/if}
	</section>

	<label class="row dx-field">
		<span class="dx-label">Anything the builder should know <span class="dx-faint">(optional)</span></span>
		<textarea class="dx-textarea" value={instructions} rows="2" placeholder="Only chapters 12–16 are on the final. Lagrange multipliers always show up." readonly tabindex="-1"></textarea>
	</label>

	<footer>
		<span class="grow"></span>
		{#if sheet}<Button variant="quiet">Cancel</Button>{/if}
		<Button variant="primary" size="lg">Build my map</Button>
	</footer>
</div>

<style>
	.new {
		display: grid;
		gap: 22px;
	}
	.row {
		display: grid;
		gap: 8px;
	}
	.row.two {
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.6fr);
		gap: 14px;
	}
	.exam-head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 8px 16px;
	}
	.exam {
		display: grid;
		grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr) minmax(0, 0.8fr);
		gap: 8px;
	}
	.minutes {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px 14px;
	}
	.minutes input {
		inline-size: 92px;
	}
	.week {
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
		gap: 6px;
	}
	.day {
		display: grid;
		gap: 4px;
	}
	.day input {
		padding: 0 6px;
		text-align: center;
	}
	.drop {
		position: relative;
		display: grid;
		justify-items: center;
		gap: 6px;
		padding: 22px 16px;
		border: 1px dashed var(--dx-line-3);
		background: var(--dx-sunk);
		text-align: center;
		color: var(--dx-ink-2);
	}
	.drop p {
		margin: 0;
	}
	.files {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		border: 1px solid var(--dx-line);
	}
	.files li {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 4px 4px 4px 10px;
		border-block-start: 1px solid var(--dx-line);
	}
	.files li:first-child {
		border: 0;
	}
	.files :global(svg) {
		flex: none;
		color: var(--dx-ink-3);
	}
	.name {
		flex: 1;
		min-inline-size: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 13px;
	}
	.kind {
		appearance: none;
		font: inherit;
		font-family: var(--dx-mono);
		font-size: 11px;
		color: var(--dx-ink);
	}
	footer {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.grow {
		flex: 1;
	}
</style>
