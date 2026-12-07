<script lang="ts">
	import Upload from '@lucide/svelte/icons/upload';
	import X from '@lucide/svelte/icons/x';
	import FileText from '@lucide/svelte/icons/file-text';
	import { goto } from '$app/navigation';
	import Button from '#lib/dx/Button.svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import Toggle from '#lib/dx/Toggle.svelte';
	import { dissolve } from '#lib/dx/dither.ts';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import { api, type Upload as UploadFile } from '#lib/api/client.ts';
	import { live, message } from '#lib/api/events.svelte.ts';
	import type { Course, SourceKind } from '#lib/api/bindings.ts';
	import { DAY, WEEKDAYS, bytes, countdown, fromInputs, toDateInput } from '#lib/format.ts';
	import { SOURCE_KINDS, guessKind } from '#lib/model.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/**
	 * One screen to make a course: what it is, when the exam is, how much time a day, the files, and an optional
	 * steer. "Build my map" creates the course, uploads, starts the builder and opens the course with its chat in the
	 * dock so the map grows in view.
	 */
	let { onclose, embedded = false }: { onclose?: () => void; embedded?: boolean } = $props();

	let title = $state('');
	let subject = $state('');
	let noExam = $state(false);
	let examDay = $state(toDateInput(Date.now() + 21 * DAY));
	let examTime = $state('09:00');
	let examLabel = $state('Final exam');
	let perDay = $state(60);
	let byWeekday = $state(false);
	let week = $state([60, 60, 60, 60, 60, 90, 90]);
	let files = $state<(UploadFile & { key: number })[]>([]);
	let instructions = $state('');
	let dragging = $state(false);
	let step = $state<'idle' | 'course' | 'upload' | 'build'>('idle');
	let error = $state<string | null>(null);
	let made: Course | null = null;
	let uploaded = false;
	let picker = $state<HTMLInputElement>();
	let fileKey = 0;

	const examAt = $derived(noExam ? null : fromInputs(examDay, examTime));
	const when = $derived(countdown(examAt));
	const agentOff = $derived(live.agent.value?.available === false);
	const valid = $derived(title.trim().length > 0 && (noExam || (examAt !== null && examAt > Date.now())));

	function add(list: FileList | null | undefined) {
		if (!list) return;
		for (const f of list) files.push({ file: f, kind: guessKind(f.name), key: ++fileKey });
	}

	function drop(e: DragEvent) {
		e.preventDefault();
		dragging = false;
		add(e.dataTransfer?.files);
	}

	async function submit(e?: SubmitEvent) {
		e?.preventDefault();
		if (!valid || (step !== 'idle' && !error)) return;
		error = null;
		try {
			if (!made) {
				step = 'course';
				const c = await api.createCourse({ title: title.trim(), subject: subject.trim(), examAt, examLabel: noExam ? 'Study deadline' : examLabel.trim() || 'Exam', settings: null });
				const one = (m: number) => Math.max(0, Math.round(m));
				const w = byWeekday ? week : Array.from({ length: 7 }, () => perDay);
				const minutes: [number, number, number, number, number, number, number] = [one(w[0]), one(w[1]), one(w[2]), one(w[3]), one(w[4]), one(w[5]), one(w[6])];
				made = minutes.some((m, i) => m !== c.settings.dailyMinutes[i])
					? await api.patchCourse(c.id, { settings: { ...c.settings, dailyMinutes: minutes } })
					: c;
			}
			const course = made;
			if (files.length && !uploaded) {
				step = 'upload';
				await api.uploadSources(course.id, files.map(({ file, kind }) => ({ file, kind })));
				uploaded = true;
			}
			void live.courses.load();
			if (agentOff) {
				ui.say('Course made. The agents are off, so add units on the map by hand, or build it once omp is running.');
				onclose?.();
				await goto(`/c/${course.id}`);
				return;
			}
			step = 'build';
			const chat = await api.build(course.id, instructions.trim());
			const store = live.course(course.id);
			ui.openChat(course.id, chat.id);
			onclose?.();
			await goto(`/c/${course.id}`);
			store.upsertChat(chat);
		} catch (err) {
			error = message(err);
		}
	}

	const busyLabel = $derived(step === 'course' ? 'Making the course…' : step === 'upload' ? 'Uploading files…' : step === 'build' ? 'Starting the builder…' : '');
</script>

<form class="new" class:embedded onsubmit={submit} novalidate>
	<section class="row two">
		<label class="dx-field">
			<span class="dx-label">Course</span>
			<!-- svelte-ignore a11y_autofocus -->
			<input class="dx-input" bind:value={title} placeholder="MATH 251" autocomplete="off" required autofocus={!embedded} />
		</label>
		<label class="dx-field">
			<span class="dx-label">Subject</span>
			<input class="dx-input" bind:value={subject} placeholder="Calculus III" autocomplete="off" />
		</label>
	</section>

	<section class="row">
		<div class="exam-head">
			<span class="dx-label">Exam</span>
			<Toggle bind:checked={noExam} label="No exam, just keep it fresh" />
		</div>
		{#if !noExam}
			<div class="exam" transition:dissolve={{ duration: 160 }}>
				<label class="dx-field">
					<span class="sr-only">What it is</span>
					<input class="dx-input" bind:value={examLabel} placeholder="Final exam" aria-label="Exam name" />
				</label>
				<label class="dx-field">
					<span class="sr-only">Exam day</span>
					<input class="dx-input" type="date" bind:value={examDay} aria-label="Exam day" min={toDateInput(Date.now())} />
				</label>
				<label class="dx-field">
					<span class="sr-only">Exam time</span>
					<input class="dx-input" type="time" bind:value={examTime} aria-label="Exam time" />
				</label>
			</div>
			<p class="dx-hint" aria-live="polite">{examAt !== null && examAt <= Date.now() ? 'That’s in the past. Pick a day ahead.' : when.words}</p>
		{:else}
			<p class="dx-hint">CRAM plans a rolling two weeks and keeps everything above your target recall.</p>
		{/if}
	</section>

	<section class="row">
		<span class="dx-label">Time a day</span>
		{#if !byWeekday}
			<div class="minutes">
				<input class="dx-input num" type="number" min="0" max="600" step="5" bind:value={perDay} aria-label="Minutes per day" />
				<span class="dx-soft">minutes, every day</span>
				<button type="button" class="dx-link" onclick={() => ((week = week.map(() => perDay)), (byWeekday = true))}>Different by weekday</button>
			</div>
		{:else}
			<div class="week">
				{#each WEEKDAYS as d, i (d)}
					<label class="day">
						<span class="dx-label">{d}</span>
						<input class="dx-input num" type="number" min="0" max="600" step="5" bind:value={week[i]} aria-label={`${d} minutes`} />
					</label>
				{/each}
			</div>
			<p class="dx-hint">0 is a rest day. <button type="button" class="dx-link" onclick={() => (byWeekday = false)}>Same every day</button></p>
		{/if}
	</section>

	<section class="row">
		<span class="dx-label">Your material</span>
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div
			class="drop"
			class:on={dragging}
			ondragover={(e) => {
				e.preventDefault();
				dragging = true;
			}}
			ondragleave={() => (dragging = false)}
			ondrop={drop}
		>
			{#if dragging}<DitherFill ramp="center" from={0} to={0.5} cell={3} colors={ink.sweep} opacity={0.5} />{/if}
			<Upload size={18} aria-hidden="true" />
			<p>Drop the syllabus, textbooks, slides, notes and past exams here</p>
			<button type="button" class="dx-link" onclick={() => picker?.click()}>or choose files</button>
			<input bind:this={picker} type="file" multiple hidden onchange={(e) => add(e.currentTarget.files)} />
		</div>
		{#if files.length}
			<ul class="files">
				{#each files as f (f.key)}
					<li transition:dissolve={{ duration: 160 }}>
						<FileText size={14} aria-hidden="true" />
						<span class="name" title={f.file.name}>{f.file.name}</span>
						<span class="dx-label num">{bytes(f.file.size)}</span>
						<select class="dx-chip kind" bind:value={f.kind} aria-label={`Kind of ${f.file.name}`}>
							{#each SOURCE_KINDS as k (k.value)}<option value={k.value as SourceKind}>{k.label}</option>{/each}
						</select>
						<button type="button" class="dx-icon" aria-label={`Remove ${f.file.name}`} onclick={() => (files = files.filter((x) => x.key !== f.key))}><X /></button>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="dx-hint">Without files the builder works from the course name and subject alone. You can add files later.</p>
		{/if}
	</section>

	<label class="row dx-field">
		<span class="dx-label">Anything the builder should know <span class="dx-faint">(optional)</span></span>
		<textarea class="dx-textarea" bind:value={instructions} rows="2" placeholder="Only chapters 12–16 are on the final. Lagrange multipliers always show up."></textarea>
	</label>

	{#if error}
		<div class="dx-error" role="alert">
			<span>{error}</span>
			<button type="submit" class="dx-link">Try again</button>
		</div>
	{/if}

	<footer>
		{#if agentOff}<p class="dx-hint">The agents are off: the course and files are saved, and you add units by hand until omp runs.</p>{/if}
		<span class="grow"></span>
		{#if onclose}<Button variant="quiet" onclick={onclose}>Cancel</Button>{/if}
		<Button variant="primary" size="lg" type="submit" disabled={!valid} busy={step !== 'idle' && !error}>
			{busyLabel || (agentOff ? 'Make the course' : 'Build my map')}
		</Button>
	</footer>
</form>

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
		isolation: isolate;
		display: grid;
		justify-items: center;
		gap: 6px;
		padding: 22px 16px;
		border: 1px dashed var(--dx-line-3);
		background: var(--dx-sunk);
		text-align: center;
		color: var(--dx-ink-2);
		transition: border-color 140ms var(--dx-ease);
	}
	.drop > :not(:global(canvas)) {
		position: relative;
	}
	.drop.on {
		border-color: var(--dx-accent);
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
		cursor: pointer;
		font: inherit;
		font-family: var(--dx-mono);
		font-size: 11px;
		color: var(--dx-ink);
	}
	footer {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px;
	}
	.grow {
		flex: 1;
	}
	@media (max-width: 600px) {
		.row.two,
		.exam {
			grid-template-columns: 1fr;
		}
		.week {
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}
		footer :global(.btn.primary) {
			inline-size: 100%;
		}
	}
</style>
