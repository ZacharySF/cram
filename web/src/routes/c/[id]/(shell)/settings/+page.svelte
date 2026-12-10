<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Button from '#lib/dx/Button.svelte';
	import Segmented from '#lib/dx/Segmented.svelte';
	import Slider from '#lib/dx/Slider.svelte';
	import Toggle from '#lib/dx/Toggle.svelte';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import SchedulerSettings from '#lib/components/settings/SchedulerSettings.svelte';
	import SharingSettings from '#lib/components/settings/SharingSettings.svelte';
	import PrivacyChoice from '#lib/components/account/PrivacyChoice.svelte';
	import { DOT_STYLES, theme, type DotStyle } from '#lib/dx/theme.svelte.ts';
	import { api } from '#lib/api/client.ts';
	import { live, message } from '#lib/api/events.svelte.ts';
	import type { CourseSettings, Gating, QuestionTypes, Visibility } from '#lib/api/bindings.ts';
	import { WEEKDAYS, countdown, fromInputs, pct, toDateInput, toTimeInput } from '#lib/format.ts';
	import { BEDTIME, WAKE, hmWords } from '#lib/crunch.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import EffortSlider from '#lib/components/EffortSlider.svelte';

	/** The few things people change up top; every other setting under one "More settings"; deleting the course last. */
	const store = $derived(live.course(page.params.id ?? ''));
	const g = $derived(store.graph.value!);

	const init = live.course(page.params.id ?? '').graph.value!.course;
	let title = $state(init.title);
	let subject = $state(init.subject);
	let noExam = $state(init.examAt === null);
	let examDay = $state(toDateInput(init.examAt ?? Date.now() + 21 * 86_400_000));
	let examTime = $state(toTimeInput(init.examAt ?? new Date().setHours(9, 0, 0, 0)));
	let examLabel = $state(init.examLabel);
	// courses saved before bedtime and wake existed get the defaults the planner already assumes
	let s = $state<CourseSettings>({ bedtime: BEDTIME, wake: WAKE, effort: 'normal', questionTypes: 'multipleChoice', ...structuredClone($state.snapshot(init.settings)) });
	const TYPES_HINT: Record<QuestionTypes, string> = {
		multipleChoice: 'Pick one of four: quick, and what most college exams ask. Quizzes can still ask other kinds when you choose them.',
		mixed: 'Also typed answers, numbers, fill in the blank, explain it in your own words and worked problems.'
	};
	const GATING_HINT: Record<Gating, string> = {
		auto: 'Locked until mastered; when time is short a planned unit opens with a refresher.',
		strict: 'Locked until everything it needs is mastered.',
		soft: 'Always open; says what it’s waiting on.'
	};
	let saving = $state(false);
	let error = $state<string | null>(null);
	let saved = $state(false);

	// what was last saved, to say when there are unsaved changes
	const snap = () => JSON.stringify({ title, subject, noExam, examDay, examTime, examLabel, s });
	let baseline = $state(snap());
	const dirty = $derived(snap() !== baseline);

	const examAt = $derived(noExam ? null : fromInputs(examDay, examTime));
	const models = $derived(live.agent.value?.models ?? []);

	// FSRS-6 with the default decay: an interval scales with r^(-2) − 1, so reviews scale with its inverse
	const load = (r: number) => (Math.pow(0.9, -2) - 1) / (Math.pow(r, -2) - 1);
	const tradeoff = $derived.by(() => {
		const x = load(s.targetRetention);
		const forget = pct(1 - s.targetRetention);
		if (Math.abs(x - 1) < 0.08) return `Balanced: you’d forget about ${forget} before each review.`;
		return x > 1 ? `${x.toFixed(1)}× the reviews of 90%; you’d forget ${forget}.` : `${Math.round((1 - x) * 100)}% fewer reviews than 90%; you’d forget ${forget}.`;
	});

	// a field that fails validation inside the closed disclosure opens it, so the browser can show it
	let more = $state<HTMLDetailsElement>();
	function reveal(e: Event) {
		if (more && !more.open && more.contains(e.target as Node)) more.open = true;
	}

	async function save(e: SubmitEvent) {
		e.preventDefault();
		saving = true;
		error = null;
		saved = false;
		const sent = snap();
		try {
			const c = await api.patchCourse(store.id, {
				title: title.trim() || init.title,
				subject: subject.trim(),
				examLabel: examLabel.trim(),
				...(noExam ? { clearExam: true } : { examAt }),
				settings: { ...$state.snapshot(s), dailyMinutes: s.dailyMinutes.map((m) => Math.max(0, Math.round(m))) as CourseSettings['dailyMinutes'] }
			});
			g.course = c;
			baseline = sent;
			saved = true;
			void store.plan.load();
			void live.courses.load();
		} catch (err) {
			error = message(err);
		} finally {
			saving = false;
		}
	}

	// who can see it saves on its own, right away, like the palette
	let visibility = $state<Visibility>(init.visibility ?? 'private');
	let privacy = $state<{ busy: boolean; error: string | null; saved: boolean }>({ busy: false, error: null, saved: false });
	async function savePrivacy(v: Visibility) {
		const was = g.course.visibility ?? 'private';
		privacy = { busy: true, error: null, saved: false };
		try {
			g.course = await api.patchCourse(store.id, { visibility: v });
			privacy = { busy: false, error: null, saved: true };
			void live.courses.load();
		} catch (err) {
			visibility = was;
			privacy = { busy: false, error: message(err), saved: false };
		}
	}

	let deleting = $state(false);
	let confirmText = $state('');
	async function remove() {
		try {
			await api.deleteCourse(store.id);
			live.drop(store.id);
			await live.courses.load();
			await goto('/');
			ui.say(`${init.title} was deleted.`);
		} catch (err) {
			ui.say(`Couldn’t delete it: ${message(err)}`);
		}
	}

	const dots = DOT_STYLES.map((d) => ({ value: d as DotStyle, label: d === 'fine' ? 'Fine' : 'Mesh' }));
</script>

<section class="page dx-pane">
	<form class="col" onsubmit={save} oninvalidcapture={reveal}>
		<h1 class="dx-title">Settings</h1>

		<div class="two">
			<label class="dx-field"><span class="dx-label">Name</span><input class="dx-input" bind:value={title} /></label>
			<label class="dx-field"><span class="dx-label">Subject</span><input class="dx-input" bind:value={subject} /></label>
		</div>

		<fieldset>
			<legend class="dx-label">Sharing</legend>
			<PrivacyChoice bind:value={visibility} disabled={privacy.busy} onchange={savePrivacy} />
			{#if !g.course.share}<p class="dx-hint">Friends and Everyone see it on your profile once it’s shared.</p>{/if}
			{#if privacy.error}
				<div class="dx-error" role="alert"><span>Couldn’t change who can see it: {privacy.error}</span></div>
			{:else if privacy.saved}
				<p class="dx-hint" role="status">Saved.</p>
			{/if}
		</fieldset>

		<fieldset>
			<legend class="dx-label">Exam</legend>
			{#if !noExam}
				<div class="three">
					<label class="dx-field"><span class="dx-label">Called</span><input class="dx-input" bind:value={examLabel} placeholder="Final exam" /></label>
					<label class="dx-field"><span class="dx-label">Day</span><input class="dx-input" type="date" bind:value={examDay} /></label>
					<label class="dx-field"><span class="dx-label">Time</span><input class="dx-input" type="time" bind:value={examTime} /></label>
				</div>
				<p class="dx-hint">{countdown(examAt).words}.</p>
			{/if}
			<Toggle bind:checked={noExam} label="No exam, just keep it fresh" hint="Plans a rolling two weeks instead." />
		</fieldset>

		<fieldset>
			<legend class="dx-label">Time each day</legend>
			<div class="week">
				{#each WEEKDAYS as d, i (d)}
					<label class="day"><span class="dx-label">{d}</span><input class="dx-input num" type="number" min="0" max="720" step="5" bind:value={s.dailyMinutes[i]} aria-label={`${d} minutes`} /></label>
				{/each}
			</div>
			<p class="dx-hint">Minutes; 0 is a rest day.</p>
		</fieldset>

		<p class="look"><a href="/profile#look">Colours are in your profile →</a></p>

		<details class="more" bind:this={more}>
			<summary>
				<ChevronRight class="chev" />
				<span class="sum">
					<span>More settings</span>
					<span class="dx-hint">Sessions, memory, unlocking, agents, sharing, this device</span>
				</span>
			</summary>

			<div class="groups">
				<fieldset>
					<legend class="dx-label">Sessions</legend>
					<div class="two">
						<label class="dx-field"><span class="dx-label">Bedtime</span><input class="dx-input num" type="time" bind:value={s.bedtime} required /></label>
						<label class="dx-field"><span class="dx-label">Wake</span><input class="dx-input num" type="time" bind:value={s.wake} required /></label>
					</div>
					<p class="dx-hint">Nothing is planned from {hmWords(s.bedtime || BEDTIME)} to {hmWords(s.wake || WAKE)}.</p>
					<div class="two">
						<label class="dx-field">
							<span class="dx-label">One session, minutes</span>
							<input class="dx-input num" type="number" min="5" max="180" step="5" bind:value={s.sessionMinutes} />
							<span class="dx-hint">A review stops here.</span>
						</label>
						<label class="dx-field">
							<span class="dx-label">New cards a day</span>
							<input class="dx-input num" type="number" min="0" max="200" bind:value={s.newCardsPerDay} />
							<span class="dx-hint">More now, more reviews later.</span>
						</label>
						<label class="dx-field">
							<span class="dx-label">Mock exam, days before</span>
							<input class="dx-input num" type="number" min="0" max="30" bind:value={s.mockExamDaysBefore} />
							<span class="dx-hint">0 skips it.</span>
						</label>
					</div>
				</fieldset>

				<fieldset>
					<legend class="dx-label">Questions</legend>
					<div class="dx-field">
						<span class="dx-label">Question types</span>
						<Segmented
							options={[
								{ value: 'multipleChoice' as QuestionTypes, label: 'Multiple choice' },
								{ value: 'mixed' as QuestionTypes, label: 'Mixed' }
							]}
							bind:value={() => s.questionTypes ?? 'multipleChoice', (v) => (s.questionTypes = v)}
							label="Question types"
						/>
						<span class="dx-hint">{TYPES_HINT[s.questionTypes ?? 'multipleChoice']} The tutor, quizzes and Find what you know follow it.</span>
					</div>
				</fieldset>

				<fieldset>
					<legend class="dx-label">Memory</legend>
					<div class="dx-field">
						<span class="dx-label">Target recall</span>
						<Slider bind:value={s.targetRetention} min={0.7} max={0.97} step={0.01} label="Target recall" format={pct} />
						<span class="dx-hint">{tradeoff}</span>
					</div>
					<Toggle bind:checked={s.askConfidence} label="Ask how sure I am before the answer" hint="Sure-but-wrong answers come back within a day." />
					<Toggle bind:checked={s.typedAnswers} label="Type my answers" hint="Slower, but sticks better. Explain and problem cards are always typed." />
					<SchedulerSettings />
				</fieldset>

				<fieldset>
					<legend class="dx-label">Unlocking</legend>
					<div class="dx-field">
						<span class="dx-label">Checkpoint pass mark</span>
						<Slider bind:value={s.masteryThreshold} min={0.5} max={1} step={0.05} label="Pass mark" format={pct} />
						<span class="dx-hint">What a checkpoint needs to master its unit.</span>
					</div>
					<div class="dx-field">
						<span class="dx-label">Prerequisites</span>
						<Segmented
							options={[
								{ value: 'auto' as Gating, label: 'Auto' },
								{ value: 'strict' as Gating, label: 'Locked until mastered' },
								{ value: 'soft' as Gating, label: 'Open, with a note' }
							]}
							bind:value={s.gating}
							label="Gating"
						/>
						<span class="dx-hint">{GATING_HINT[s.gating]}</span>
					</div>
				</fieldset>

				<fieldset>
					<legend class="dx-label">Agents</legend>
					<label class="dx-field">
						<span class="dx-label">Model</span>
						<select class="dx-select" bind:value={s.model}>
							<option value="">omp’s default</option>
							{#each models as m (m)}<option value={m}>{m}</option>{/each}
							{#if s.model && !models.includes(s.model)}<option value={s.model}>{s.model}</option>{/if}
						</select>
						<span class="dx-hint">Used by every agent in this course.</span>
					</label>
					<EffortSlider
						bind:value={s.effort}
						model={s.model}
						agent={live.agent.value}
						hint="How much effort agents put in unless you pick otherwise for a run. More is slower and uses more of your plan."
					/>
				</fieldset>

				<fieldset>
					<legend class="dx-label">Sharing</legend>
					<SharingSettings {store} />
				</fieldset>

				<fieldset>
					<legend class="dx-label">This device</legend>
					<div class="dx-field">
						<span class="dx-label">Dots</span>
						<Segmented options={dots} bind:value={theme.dots} onchange={() => theme.save()} label="Dot style" />
					</div>
					<Toggle
						checked={theme.motion === 'reduce'}
						label="Reduce motion"
						hint="Your system setting is followed either way."
						onchange={(v) => {
							theme.motion = v ? 'reduce' : 'system';
							theme.save();
						}}
					/>
				</fieldset>
			</div>
		</details>

		<div class="save">
			{#if error}<div class="dx-error" role="alert"><span>Didn’t save: {error}</span><button type="submit" class="dx-link">Try again</button></div>{/if}
			<div class="row">
				<Button variant="secondary" type="submit" busy={saving}>Save</Button>
				{#if dirty}
					<span class="dx-hint" role="status">Unsaved changes</span>
				{:else if saved}
					<span class="dx-hint" role="status">Saved. The plan is updated.</span>
				{/if}
			</div>
		</div>
	</form>

	<div class="col delete">
		{#if deleting && init.quick}
			<p class="dx-hint">Its cards, review history, quizzes, chats and files all go.</p>
			<div class="row">
				<Button variant="quiet" onclick={() => (deleting = false)}>Keep it</Button>
				<Button variant="secondary" onclick={remove}>Delete this quick cram</Button>
			</div>
		{:else if deleting}
			<p class="dx-hint">Units, cards, review history, quizzes, chats and files all go. Type the course name to confirm.</p>
			<input class="dx-input" bind:value={confirmText} placeholder={init.title} aria-label="Course name" />
			<div class="row">
				<Button variant="quiet" onclick={() => ((deleting = false), (confirmText = ''))}>Keep it</Button>
				<Button variant="secondary" disabled={confirmText.trim() !== init.title} onclick={remove}>Delete {init.title}</Button>
			</div>
		{:else}
			<button type="button" class="quiet-link" onclick={() => (deleting = true)}>{init.quick ? 'Delete this quick cram…' : 'Delete this course…'}</button>
		{/if}
	</div>
</section>

<style>
	.page {
		position: absolute;
		inset: 0;
		overflow: auto;
		/* no bottom padding: the sticky Save would leave a gap under it; .delete carries the end space */
		padding: 22px 24px 0;
		display: grid;
		align-content: start;
		gap: 28px;
	}
	.col {
		display: grid;
		gap: 22px;
		inline-size: 100%;
		max-inline-size: 600px;
	}
	fieldset {
		margin: 0;
		padding: 0;
		border: 0;
		display: grid;
		gap: 10px;
		min-inline-size: 0;
	}
	/* floated, so the legend lays out as a plain first row of the grid */
	legend {
		float: left;
		inline-size: 100%;
		padding: 0;
		margin-block-end: 2px;
		color: var(--dx-ink);
		font-size: 13.5px;
	}
	.two {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
		gap: 12px;
	}
	.three {
		display: grid;
		grid-template-columns: 1.4fr 1fr 0.8fr;
		gap: 10px;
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
		text-align: center;
		padding: 0 4px;
	}
	.look {
		margin: 0;
		font-size: 14px;
	}
	.more {
		border-block: 1px solid var(--dx-line);
	}
	.more summary {
		display: flex;
		align-items: center;
		gap: 10px;
		min-block-size: var(--dx-tap);
		padding-block: 12px;
		cursor: pointer;
		list-style: none;
		font-size: 14px;
		font-weight: 500;
		color: var(--dx-ink);
	}
	.more summary::-webkit-details-marker {
		display: none;
	}
	.more summary:hover :global(.chev) {
		color: var(--dx-ink);
	}
	.more :global(.chev) {
		flex: none;
		inline-size: 16px;
		block-size: 16px;
		color: var(--dx-ink-3);
		transition: rotate 160ms var(--dx-ease);
	}
	.more[open] :global(.chev) {
		rotate: 90deg;
	}
	.sum {
		display: grid;
		gap: 2px;
	}
	.groups {
		display: grid;
		padding-block: 6px 22px;
	}
	.groups fieldset {
		padding-block: 18px;
		border-block-start: 1px solid var(--dx-line);
	}
	.groups fieldset:first-child {
		border-block-start: 0;
		padding-block-start: 4px;
	}
	.groups legend {
		font-size: 14px;
	}
	/* stays in reach while More settings is open */
	.save {
		position: sticky;
		inset-block-end: 0;
		z-index: 1;
		display: grid;
		gap: 10px;
		padding-block: 12px;
	}
	.more[open] ~ .save {
		background: var(--dx-pane-solid);
	}
	.row {
		display: flex;
		align-items: center;
		gap: 12px;
		flex-wrap: wrap;
	}
	.delete {
		gap: 12px;
		padding-block: 28px 40px;
	}
	.quiet-link {
		justify-self: start;
		background: none;
		border: 0;
		padding: 0;
		font-family: var(--dx-sans);
		font-size: 12.5px;
		color: var(--dx-ink-3);
		cursor: pointer;
	}
	.quiet-link:hover {
		color: var(--dx-ink-2);
		text-decoration: underline dotted;
		text-underline-offset: 0.25em;
	}
	@media (max-width: 600px) {
		.page {
			padding: 16px 12px 0;
		}
		.three {
			grid-template-columns: 1fr;
		}
		.week {
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}
	}
</style>
