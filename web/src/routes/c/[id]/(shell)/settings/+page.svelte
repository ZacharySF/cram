<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Button from '#lib/dx/Button.svelte';
	import Segmented from '#lib/dx/Segmented.svelte';
	import Slider from '#lib/dx/Slider.svelte';
	import Toggle from '#lib/dx/Toggle.svelte';
	import Share2 from '@lucide/svelte/icons/share-2';
	import { DOT_STYLES, PALETTES, theme, type DotStyle, type PaletteId } from '#lib/dx/theme.svelte.ts';
	import { api } from '#lib/api/client.ts';
	import { live, message } from '#lib/api/events.svelte.ts';
	import type { CourseSettings, Gating, SchedulerInfo } from '#lib/api/bindings.ts';
	import { WEEKDAYS, ago, countdown, fromInputs, pct, shortDate, toDateInput, toTimeInput } from '#lib/format.ts';
	import { changeWords } from '#lib/share.ts';
	import { BEDTIME, WAKE, hmWords } from '#lib/crunch.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/** Every course setting with what it does in plain words, the exam, the app's look, and deleting the course. */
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
	let s = $state<CourseSettings>({ bedtime: BEDTIME, wake: WAKE, ...structuredClone($state.snapshot(init.settings)) });
	const GATING_HINT: Record<Gating, string> = {
		auto: 'Locked until mastered while the plan fits with 4 or more days left. When time is short, a planned unit always opens, and what it builds on comes as a short refresher inside its lesson.',
		strict: 'A unit stays locked until everything it needs is mastered.',
		soft: 'Every unit opens; ones that aren’t ready say what they’re waiting on.'
	};
	let saving = $state(false);
	let error = $state<string | null>(null);
	let saved = $state(false);

	const examAt = $derived(noExam ? null : fromInputs(examDay, examTime));
	const models = $derived(live.agent.value?.models ?? []);

	// FSRS-6 with the default decay: an interval scales with r^(-2) − 1, so reviews scale with its inverse
	const load = (r: number) => (Math.pow(0.9, -2) - 1) / (Math.pow(r, -2) - 1);
	const tradeoff = $derived.by(() => {
		const x = load(s.targetRetention);
		const forget = pct(1 - s.targetRetention);
		if (Math.abs(x - 1) < 0.08) return `Balanced: you’d forget about ${forget} of cards before each review.`;
		return x > 1
			? `About ${x.toFixed(1)}× as many reviews as at 90%, and you’d forget only ${forget} before each.`
			: `About ${Math.round((1 - x) * 100)}% fewer reviews than at 90%, but you’d forget ${forget} before each.`;
	});

	async function save(e: SubmitEvent) {
		e.preventDefault();
		saving = true;
		error = null;
		saved = false;
		try {
			const c = await api.patchCourse(store.id, {
				title: title.trim() || init.title,
				subject: subject.trim(),
				examLabel: examLabel.trim(),
				...(noExam ? { clearExam: true } : { examAt }),
				settings: { ...$state.snapshot(s), dailyMinutes: s.dailyMinutes.map((m) => Math.max(0, Math.round(m))) as CourseSettings['dailyMinutes'] }
			});
			g.course = c;
			saved = true;
			void store.plan.load();
			void live.courses.load();
		} catch (err) {
			error = message(err);
		} finally {
			saving = false;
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

	// The scheduler is the learner's, shared by every course: not saved with the course settings.
	let scheduler = $state<SchedulerInfo | null>(null);
	let schedulerError = $state<string | null>(null);
	let fitting = $state(false);
	// a fit that ran but didn't predict better than the defaults
	let kept = $state(false);
	api.scheduler().then(
		(info) => (scheduler = info),
		(err) => (schedulerError = message(err))
	);
	async function fitScheduler() {
		fitting = true;
		schedulerError = null;
		kept = false;
		try {
			scheduler = await api.fitScheduler();
			kept = !scheduler.fitted;
		} catch (err) {
			schedulerError = message(err);
		} finally {
			fitting = false;
		}
	}

	const palettes = Object.entries(PALETTES).map(([value, p]) => ({ value: value as PaletteId, label: p.name }));
	const dots = DOT_STYLES.map((d) => ({ value: d as DotStyle, label: d === 'fine' ? 'Fine' : 'Mesh' }));
</script>

<section class="page dx-pane">
	<form class="form" onsubmit={save}>
		<h1 class="dx-title">Settings</h1>

		<fieldset>
			<legend class="dx-label">Course</legend>
			<div class="two">
				<label class="dx-field"><span class="dx-label">Name</span><input class="dx-input" bind:value={title} /></label>
				<label class="dx-field"><span class="dx-label">Subject</span><input class="dx-input" bind:value={subject} /></label>
			</div>
			<Toggle bind:checked={noExam} label="No exam, just keep it fresh" hint="Plans a rolling two weeks instead of counting down." />
			{#if !noExam}
				<div class="three">
					<label class="dx-field"><span class="dx-label">Exam</span><input class="dx-input" bind:value={examLabel} placeholder="Final exam" /></label>
					<label class="dx-field"><span class="dx-label">Day</span><input class="dx-input" type="date" bind:value={examDay} /></label>
					<label class="dx-field"><span class="dx-label">Time</span><input class="dx-input" type="time" bind:value={examTime} /></label>
				</div>
				<p class="dx-hint">{countdown(examAt).words}. Reviews are spaced so every card is seen in the 36 hours before.</p>
			{/if}
		</fieldset>

		<fieldset>
			<legend class="dx-label">Time</legend>
			<div class="week">
				{#each WEEKDAYS as d, i (d)}
					<label class="day"><span class="dx-label">{d}</span><input class="dx-input num" type="number" min="0" max="720" step="5" bind:value={s.dailyMinutes[i]} aria-label={`${d} minutes`} /></label>
				{/each}
			</div>
			<p class="dx-hint">Minutes you can study each weekday; 0 is a rest day. Change a single day from the Plan.</p>
			<div class="two">
				<label class="dx-field">
					<span class="dx-label">Bedtime</span>
					<input class="dx-input num" type="time" bind:value={s.bedtime} required />
				</label>
				<label class="dx-field">
					<span class="dx-label">Wake</span>
					<input class="dx-input num" type="time" bind:value={s.wake} required />
				</label>
			</div>
			<p class="dx-hint">
				Nothing is planned between {hmWords(s.bedtime || BEDTIME)} and {hmWords(s.wake || WAKE)}, and the night before the exam stays a full night. Begin’s “until bed” counts to your bedtime.
			</p>
			<div class="two">
				<label class="dx-field">
					<span class="dx-label">One session, minutes</span>
					<input class="dx-input num" type="number" min="5" max="180" step="5" bind:value={s.sessionMinutes} />
					<span class="dx-hint">A review ends here with a clear stop, even if more is due.</span>
				</label>
				<label class="dx-field">
					<span class="dx-label">New cards a day</span>
					<input class="dx-input num" type="number" min="0" max="200" bind:value={s.newCardsPerDay} />
					<span class="dx-hint">More learns faster today and means more reviews later.</span>
				</label>
				<label class="dx-field">
					<span class="dx-label">Mock exam, days before</span>
					<input class="dx-input num" type="number" min="0" max="30" bind:value={s.mockExamDaysBefore} />
					<span class="dx-hint">Leaves time to fix what it finds. 0 skips it.</span>
				</label>
			</div>
		</fieldset>

		<fieldset>
			<legend class="dx-label">Memory</legend>
			<div class="dx-field">
				<span class="dx-label">Target recall</span>
				<Slider bind:value={s.targetRetention} min={0.7} max={0.97} step={0.01} label="Target recall" format={pct} />
				<span class="dx-hint">{tradeoff}</span>
			</div>
			<Toggle bind:checked={s.askConfidence} label="Ask how sure I am before showing the answer" hint="Sure-but-wrong answers get flagged and come back within a day; it also shows you how well you know what you know." />
			<Toggle bind:checked={s.typedAnswers} label="Type my answers" hint="Slower, but recalling in words sticks better than recognising. Explain and problem cards are always typed." />
		</fieldset>

		<fieldset>
			<legend class="dx-label">Progress</legend>
			<div class="dx-field">
				<span class="dx-label">Checkpoint pass mark</span>
				<Slider bind:value={s.masteryThreshold} min={0.5} max={1} step={0.05} label="Pass mark" format={pct} />
				<span class="dx-hint">Score a checkpoint needs to master its unit.</span>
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
		</fieldset>

		{#if error}<div class="dx-error" role="alert"><span>Didn’t save: {error}</span><button type="submit" class="dx-link">Try again</button></div>{/if}
		<div class="save">
			<Button variant="secondary" type="submit" busy={saving}>Save course settings</Button>
			{#if saved}<span class="dx-hint" role="status">Saved. The plan is updated.</span>{/if}
		</div>
	</form>

	<div class="form">
		<fieldset>
			<legend class="dx-label">Sharing</legend>
			{#if g.course.origin}
				{@const o = g.course.origin}
				{@const check = store.update.value}
				<div class="dx-field">
					<span class="dx-label">Where it came from</span>
					{#if o.shareId}
						<p class="line">
							Added from {o.author ? `${o.author}’s` : 'a'} <a href={o.url} target="_blank" rel="noopener noreferrer">share link</a> {ago(o.importedAt)}; you have revision {o.revision}.
						</p>
						<div class="save">
							<Button variant="secondary" busy={store.update.loading} onclick={() => store.checkForUpdate(true)}>Check for updates</Button>
							{#if store.update.error}
								<span class="dx-hint" role="status">Couldn’t check: {store.update.error}</span>
							{:else if check?.error}
								<span class="dx-hint" role="status">Couldn’t check: {check.error}</span>
							{:else if check?.available}
								<span class="dx-hint" role="status">
									Revision {check.latest} is ready{check.changes && changeWords(check.changes) ? ` (${changeWords(check.changes)})` : ''}. <a href={`/c/${store.id}`} onclick={() => (store.updateLater = 0)}>Apply it from the map</a>.
								</span>
							{:else if check}
								<span class="dx-hint" role="status">Up to date.</span>
							{/if}
						</div>
					{:else}
						<p class="line">Added from a <code>.cram</code> file{o.author ? ` from ${o.author}` : ''} {ago(o.importedAt)}. Files don’t bring updates; a share link does.</p>
					{/if}
				</div>
			{/if}
			<div class="dx-field">
				<span class="dx-label">Share this course</span>
				{#if g.course.share}
					{@const s = g.course.share}
					<p class="line">
						Published as a link, revision {s.revision}, {ago(s.publishedAt)}.{s.stale ? ' You’ve changed the course since; publish an update to send it.' : ''}
					</p>
				{:else}
					<p class="line">Send it as a <code>.cram</code> file or a link. Others start with fresh progress; yours stays here.</p>
				{/if}
				<div class="save">
					<Button variant="secondary" onclick={() => (ui.share = store.id)}>
						{#snippet icon()}<Share2 />{/snippet}
						{g.course.share ? 'Link and updates…' : 'Share…'}
					</Button>
				</div>
			</div>
		</fieldset>

		<fieldset>
			<legend class="dx-label">Scheduler</legend>
			<div class="dx-field">
				<span class="dx-label">When cards come back</span>
				{#if scheduler}
					{@const sc = scheduler}
					<p class="line">
						{#if sc.fitted && sc.fittedAt !== null}
							{sc.model} · fitted to your reviews on {shortDate(sc.fittedAt)}{sc.improvement === null
								? ''
								: ` (${sc.improvement >= 0.005 ? `${pct(sc.improvement)} better` : 'a little better'} at predicting what you’ll remember)`}.
						{:else}
							{sc.model} · default parameters.
						{/if}
					</p>
					<span class="dx-hint">
						Shared by all your courses.
						{#if sc.reviews < sc.needed}
							{sc.reviews} of {sc.needed} reviews needed to fit it to how you remember.
						{:else if sc.fitted}
							It fits itself again as your reviews add up.
						{:else}
							You have enough reviews to fit it to how you remember.
						{/if}
					</span>
					{#if sc.reviews >= sc.needed}
						<div class="save">
							<Button variant="secondary" busy={fitting || sc.fitting} disabled={fitting || sc.fitting} onclick={fitScheduler}>Fit now</Button>
							{#if schedulerError}
								<span class="dx-hint" role="status">Couldn’t fit it: {schedulerError}</span>
							{:else if kept}
								<span class="dx-hint" role="status">Your reviews don’t beat the defaults yet, so it keeps them.</span>
							{:else if sc.error}
								<span class="dx-hint" role="status">The last fit didn’t finish: {sc.error}</span>
							{/if}
						</div>
					{/if}
				{:else if schedulerError}
					<p class="line">Couldn’t load it: {schedulerError}</p>
				{/if}
			</div>
		</fieldset>

		<fieldset>
			<legend class="dx-label">This device</legend>
			<div class="dx-field">
				<span class="dx-label">Palette</span>
				<Segmented options={palettes} bind:value={theme.id} onchange={() => theme.save()} label="Palette" />
				<span class="dx-hint">{theme.p.about}</span>
			</div>
			<div class="dx-field">
				<span class="dx-label">Dots</span>
				<Segmented options={dots} bind:value={theme.dots} onchange={() => theme.save()} label="Dot style" />
			</div>
			<Toggle
				checked={theme.motion === 'reduce'}
				label="Reduce motion"
				hint="Dissolves become instant. Your system setting is followed either way."
				onchange={(v) => {
					theme.motion = v ? 'reduce' : 'system';
					theme.save();
				}}
			/>
		</fieldset>

		<fieldset class="danger">
			<legend class="dx-label">Delete the course</legend>
			{#if deleting}
				<p class="dx-hint">Units, cards, review history, quizzes, chats and files all go. Type the course name to confirm.</p>
				<input class="dx-input" bind:value={confirmText} placeholder={init.title} aria-label="Course name" />
				<div class="save">
					<Button variant="quiet" onclick={() => ((deleting = false), (confirmText = ''))}>Keep it</Button>
					<Button variant="secondary" disabled={confirmText.trim() !== init.title} onclick={remove}>Delete {init.title}</Button>
				</div>
			{:else}
				<button type="button" class="dx-link" onclick={() => (deleting = true)}>Delete this course…</button>
			{/if}
		</fieldset>
	</div>
</section>

<style>
	.page {
		position: absolute;
		inset: 0;
		overflow: auto;
		padding: 22px 24px 48px;
		display: grid;
		align-content: start;
		gap: 24px;
	}
	.form {
		display: grid;
		gap: 18px;
		max-inline-size: 760px;
	}
	fieldset {
		margin: 0;
		padding: 16px 18px 18px;
		border: 1px solid var(--dx-line);
		background: var(--dx-pane-solid);
		display: grid;
		gap: 16px;
		min-inline-size: 0;
	}
	legend {
		padding: 0 6px;
	}
	.two {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
		gap: 14px;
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
	.save {
		display: flex;
		align-items: center;
		gap: 12px;
		flex-wrap: wrap;
	}
	.line {
		font-size: 13.5px;
		color: var(--dx-ink-2);
		line-height: 1.5;
	}
	code {
		font-family: var(--dx-mono);
		font-size: 12.5px;
		color: var(--dx-ink);
	}
	.danger {
		border-style: dashed;
	}
	@media (max-width: 600px) {
		.page {
			padding: 16px 12px 40px;
		}
		.three {
			grid-template-columns: 1fr;
		}
		.week {
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}
	}
</style>
