<script lang="ts">
	import { flushSync } from 'svelte';
	import { goto, replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import Button from '#lib/dx/Button.svelte';
	import Segmented from '#lib/dx/Segmented.svelte';
	import Select from '#lib/dx/Select.svelte';
	import Slider from '#lib/dx/Slider.svelte';
	import Toggle from '#lib/dx/Toggle.svelte';
	import SchedulerSettings from '#lib/components/settings/SchedulerSettings.svelte';
	import SharingSettings from '#lib/components/settings/SharingSettings.svelte';
	import LookPicker from '#lib/components/settings/LookPicker.svelte';
	import VoiceSettings from '#lib/components/voice/VoiceSettings.svelte';
	import { SECTIONS, changedSections, sectionFromHash, sectionHref, type SectionId } from '#lib/components/settings/sections.ts';
	import CourseVisibility from '#lib/components/account/CourseVisibility.svelte';
	import EffortSlider from '#lib/components/EffortSlider.svelte';
	import { DOT_STYLES, theme, type DotStyle } from '#lib/dx/theme.svelte.ts';
	import { BLUR, TRANSPARENCY } from '#lib/dx/glass.ts';
	import { PALETTES, PALETTE_IDS, isPalette } from '#lib/dx/palettes.ts';
	import { api } from '#lib/api/client.ts';
	import { live, message } from '#lib/api/events.svelte.ts';
	import type { CourseSettings, Gating, QuestionTypes } from '#lib/api/bindings.ts';
	import { countdown, fromInputs, pct, toDateInput, toTimeInput } from '#lib/format.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/**
	 * A course's settings: an index of sections on the left, only the one picked showing beside it (sections.ts; the
	 * URL's hash names it, so a link can open any section). Every section is one form with one Save, so an edit in a
	 * section you have moved away from is kept and saved with the rest; the index marks the sections with unsaved
	 * edits. Who can see it and the appearance (the course's look, and this device's dots, glass, motion and unit page
	 * layout) save on their own as soon as they change (they say so); deleting the course is the last section. The
	 * account lives on the profile page only.
	 */
	const store = $derived(live.course(page.params.id ?? ''));
	const g = $derived(store.graph.value!);

	const init = live.course(page.params.id ?? '').graph.value!.course;
	let title = $state(init.title);
	let subject = $state(init.subject);
	let noExam = $state(init.examAt === null);
	let examDay = $state(toDateInput(init.examAt ?? Date.now() + 21 * 86_400_000));
	let examTime = $state(toTimeInput(init.examAt ?? new Date().setHours(9, 0, 0, 0)));
	let examLabel = $state(init.examLabel);
	let s = $state<CourseSettings>({ effort: 'normal', questionTypes: 'multipleChoice', flashcards: true, pretest: true, ...structuredClone($state.snapshot(init.settings)) });

	const TYPES_HINT: Record<QuestionTypes, string> = {
		multipleChoice: 'Pick one of four: quick, and what most college exams ask. A quiz can still ask other kinds when you choose them for it.',
		mixed: 'Also typed answers, numbers, fill in the blank, explaining it in your own words, and worked problems.'
	};
	const GATING_HINT: Record<Gating, string> = {
		strict: 'A unit stays locked until everything it needs is mastered.',
		soft: 'Every unit opens; the ones that aren’t ready say what they’re waiting on.'
	};
	let saving = $state(false);
	let error = $state<string | null>(null);
	let saved = $state(false);

	// what was last saved, to say when there are unsaved changes; the look saves on its own, so it never counts
	const snap = () => JSON.stringify({ title, subject, noExam, examDay, examTime, examLabel, s: { ...s, look: undefined } });
	let baseline = $state(snap());
	const dirty = $derived(snap() !== baseline);
	/** what each section Save covers holds, to mark the sections with unsaved edits */
	const bySection = () => ({
		general: { title, subject },
		exam: { noExam, examDay, examTime, examLabel },
		study: { flashcards: s.flashcards, pretest: s.pretest, questionTypes: s.questionTypes },
		sessions: { sessionMinutes: s.sessionMinutes, newCardsPerDay: s.newCardsPerDay, mockExamDaysBefore: s.mockExamDaysBefore },
		memory: { targetRetention: s.targetRetention, askConfidence: s.askConfidence, typedAnswers: s.typedAnswers },
		unlocking: { masteryThreshold: s.masteryThreshold, gating: s.gating },
		agents: { model: s.model, effort: s.effort }
	});
	type Saved = keyof ReturnType<typeof bySection>;
	let savedSections = $state(structuredClone(bySection()));
	const changed = $derived(changedSections(savedSections, bySection()));

	/**
	 * the section showing: the address's when a link lands here, then the one picked; picking rewrites the address in
	 * place (shallow, so `page.url` keeps the hash it arrived with and this follows only real navigations)
	 */
	let current = $state<SectionId>(sectionFromHash(page.url.hash));
	$effect(() => {
		current = sectionFromHash(page.url.hash);
	});
	/** Shows section `id` in place, the address naming it without a new history entry; a modified click opens a tab. */
	function pick(e: MouseEvent, id: SectionId) {
		if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		e.preventDefault();
		show(id);
	}
	function show(id: SectionId) {
		current = id;
		replaceState(sectionHref(id), page.state);
	}

	const examAt = $derived(noExam ? null : fromInputs(examDay, examTime));
	const models = $derived(live.agent.value?.models ?? []);
	/** The default, then the models there are under their providers (the part before the slash), and a saved one that is gone. */
	const modelChoices = $derived.by(() => {
		const provider = (m: string) => (m.includes('/') ? m.slice(0, m.indexOf('/')) : 'Other');
		const providers = [...new Set(models.map(provider))];
		return [
			{ value: '', label: 'Default' },
			...providers.flatMap((p) => models.filter((m) => provider(m) === p).map((m) => ({ value: m, label: m, group: p }))),
			...(s.model && !models.includes(s.model) ? [{ value: s.model, label: s.model, group: 'Not listed now' }] : [])
		];
	});

	// FSRS-6 with the default decay: an interval scales with r^(-2) − 1, so reviews scale with its inverse
	const load = (r: number) => (Math.pow(0.9, -2) - 1) / (Math.pow(r, -2) - 1);
	const tradeoff = $derived.by(() => {
		const x = load(s.targetRetention);
		const forget = pct(1 - s.targetRetention);
		if (Math.abs(x - 1) < 0.08) return `Balanced: you’d forget about ${forget} of cards before each review.`;
		return x > 1
			? `${x.toFixed(1)}× the reviews of 90%, and you’d forget about ${forget} before each one.`
			: `${Math.round((1 - x) * 100)}% fewer reviews than 90%, and you’d forget about ${forget} before each one.`;
	});

	// a field that fails validation in a hidden section shows its section, so the browser can point at it; the first
	// invalid field wins, since the section showing then holds one
	function reveal(e: Event) {
		const form = e.currentTarget as HTMLFormElement;
		if (form.querySelector(`[data-section="${current}"] :invalid`)) return;
		const id = (e.target as Element).closest<HTMLElement>('[data-section]')?.dataset.section;
		if (!id) return;
		show(sectionFromHash(id));
		flushSync();
	}

	async function save(e: SubmitEvent) {
		e.preventDefault();
		saving = true;
		error = null;
		saved = false;
		const sent = snap();
		const sentSections = structuredClone(bySection());
		try {
			const c = await api.patchCourse(store.id, {
				title: title.trim() || init.title,
				subject: subject.trim(),
				examLabel: examLabel.trim(),
				...(noExam ? { clearExam: true } : { examAt }),
				settings: $state.snapshot(s)
			});
			g.course = c;
			baseline = sent;
			savedSections = sentSections;
			saved = true;
			void store.plan.load();
			void live.courses.load();
		} catch (err) {
			error = message(err);
		} finally {
			saving = false;
		}
	}

	/** the course's own look, or (`app`) the app's from your profile */
	const looks = $derived([
		{ id: 'app', palette: theme.app, name: 'Same as the app', about: `${PALETTES[theme.world].name}, as in your profile` },
		...PALETTE_IDS.map((id) => ({ id, palette: PALETTES[id], name: PALETTES[id].name, about: PALETTES[id].about }))
	]);
	let lookError = $state<string | null>(null);
	/** Saves the look at once: the course (and its pane on Home) recolours as soon as it's picked. */
	async function setLook(id: string) {
		const look = isPalette(id) ? id : null;
		const before = g.course;
		if ((before.settings.look ?? null) === look) return;
		lookError = null;
		g.course = { ...before, settings: { ...before.settings, look } };
		s.look = look;
		try {
			g.course = await api.patchCourse(store.id, { settings: { ...$state.snapshot(before.settings), look } });
			void live.courses.load();
		} catch (err) {
			g.course = before;
			s.look = before.settings.look ?? null;
			lookError = `Couldn’t change the look: ${message(err)}`;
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
	<h1 class="dx-title">Settings</h1>
	<div class="split">
		<nav class="index" aria-label="Settings sections">
			{#each SECTIONS as sec (sec.id)}
				{#if 'more' in sec}<p class="dx-label group">More</p>{/if}
				<a href={sectionHref(sec.id)} class="dx-dith" aria-current={current === sec.id ? 'true' : undefined} onclick={(e) => pick(e, sec.id)}>
					{sec.name}
					{#if changed.includes(sec.id as Saved)}<span class="unsaved" title="Unsaved changes"></span><span class="sr-only">, unsaved changes</span>{/if}
				</a>
			{/each}
		</nav>

		<div class="panel">
			<form class="col" onsubmit={save} oninvalidcapture={reveal} hidden={current === 'delete'}>
				<fieldset data-section="general" hidden={current !== 'general'}>
					<legend>General</legend>
					<div class="two">
						<label class="dx-field"><span class="dx-label">Name</span><input class="dx-input" bind:value={title} /></label>
						<label class="dx-field"><span class="dx-label">Subject</span><input class="dx-input" bind:value={subject} /></label>
					</div>
				</fieldset>

				<fieldset data-section="exam" hidden={current !== 'exam'}>
					<legend>Exam</legend>
					{#if !noExam}
						<div class="three">
							<label class="dx-field"><span class="dx-label">Called</span><input class="dx-input" bind:value={examLabel} placeholder="Final exam" /></label>
							<label class="dx-field"><span class="dx-label">Day</span><input class="dx-input" type="date" bind:value={examDay} required /></label>
							<label class="dx-field"><span class="dx-label">Time</span><input class="dx-input" type="time" bind:value={examTime} required /></label>
						</div>
						<p class="dx-hint">{countdown(examAt).words}. Reviews are spaced so every card comes back in the 36 hours before it.</p>
					{/if}
					<Toggle bind:checked={noExam} label="No exam, just keep it fresh" hint="Plans a rolling two weeks instead of counting down." />
				</fieldset>

				<fieldset data-section="study" hidden={current !== 'study'}>
					<legend>How you study</legend>
					<Toggle bind:checked={s.flashcards} label="Flashcards" hint="Off: no card reviews. Your cards wait until you turn it back on." />
					<Toggle bind:checked={s.pretest} label="Pretest" hint="Off: new units start with the lesson, not Find what you know." />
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
						<span class="dx-hint">{TYPES_HINT[s.questionTypes ?? 'multipleChoice']} The tutor, new quizzes and Find what you know follow it.</span>
					</div>
				</fieldset>

				<fieldset data-section="voice" hidden={current !== 'voice'}>
					<legend>Voice</legend>
					<VoiceSettings {store} />
				</fieldset>

				<fieldset data-section="sharing" hidden={current !== 'sharing'}>
					<legend>Sharing</legend>
					<CourseVisibility {store} />
					<SharingSettings {store} />
				</fieldset>

				<fieldset data-section="appearance" hidden={current !== 'appearance'}>
					<legend>Appearance</legend>
					<LookPicker small {looks} value={g.course.settings.look ?? 'app'} label="This course’s look" onpick={setLook} />
					{#if lookError}<p class="dx-hint" role="alert">{lookError}</p>{/if}
					<p class="dx-hint">This course’s colours, inside it and on its pane on Home. Saved as soon as you pick. The app’s look is in <a href="/profile#look">your profile</a>.</p>

					<h3 class="sub">On this device</h3>
					<div class="dx-field">
						<span class="dx-label">Dots</span>
						<Segmented options={dots} bind:value={theme.dots} onchange={() => theme.save()} label="Dot style" />
						<span class="dx-hint">The dither’s grain, in the field and on what you point at. Saved on this computer.</span>
					</div>
					<div class="dx-field">
						<span class="dx-label">Transparency</span>
						<Slider
							bind:value={() => theme.transparencyInUse, (v) => (theme.transparency = v)}
							min={TRANSPARENCY.min}
							max={TRANSPARENCY.max}
							step={TRANSPARENCY.step}
							mark={TRANSPARENCY.default}
							label="Transparency"
							format={(v) => `${v}%`}
							onchange={() => theme.save()}
						/>
						<span class="dx-hint">How much of the sky shows through the panes and cards, from solid to clear. The notch is the usual. Until you move it, your system’s reduce transparency setting is followed.</span>
					</div>
					<div class="dx-field">
						<span class="dx-label">Blur</span>
						<Slider bind:value={theme.blur} min={BLUR.min} max={BLUR.max} step={BLUR.step} label="Blur" format={(v) => (v ? `${v}px` : 'Off')} onchange={() => theme.save()} />
						<span class="dx-hint">How much the sky behind them is blurred, up to frosted. The map itself stays sharp.</span>
					</div>
					<Toggle
						checked={theme.motion === 'reduce'}
						label="Reduce motion"
						hint="The sky holds still and dissolves become instant. Your system setting is followed either way."
						onchange={(v) => {
							theme.motion = v ? 'reduce' : 'system';
							theme.save();
						}}
					/>
					<Toggle
						checked={theme.width === 'narrow'}
						label="Narrow unit pages"
						hint="A unit’s notes and cards in a centred column, easier to read on a wide screen."
						onchange={(v) => {
							theme.width = v ? 'narrow' : 'wide';
							theme.save();
						}}
					/>
					<Toggle
						checked={theme.parts === 'left'}
						label="Parts on the left"
						hint="A unit’s parts listed down the empty margin beside its notes, not in a bar over them. Where there’s no room for the list, they stay on top."
						onchange={(v) => {
							theme.parts = v ? 'left' : 'top';
							theme.save();
						}}
					/>
				</fieldset>

				<fieldset data-section="sessions" hidden={current !== 'sessions'}>
					<legend>Sessions</legend>
					<div class="two">
						<label class="dx-field">
							<span class="dx-label">One session, minutes</span>
							<input class="dx-input num" type="number" min="5" max="180" step="5" bind:value={s.sessionMinutes} />
							<span class="dx-hint">A review ends here with a clear stop, even if more cards are ready.</span>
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

				<fieldset data-section="memory" hidden={current !== 'memory'}>
					<legend>Memory</legend>
					<div class="dx-field">
						<span class="dx-label">Target recall</span>
						<Slider bind:value={s.targetRetention} min={0.7} max={0.97} step={0.01} label="Target recall" format={pct} />
						<span class="dx-hint">How likely you are to remember a card when it comes back. {tradeoff}</span>
					</div>
					<Toggle
						bind:checked={s.askConfidence}
						label="Ask how sure I am before showing the answer"
						hint="Sure-but-wrong answers come back within a day, and you see how well you know what you think you know."
					/>
					<Toggle bind:checked={s.typedAnswers} label="Type my answers in review" hint="Slower, but recalling in words sticks better than recognizing. Explain and problem cards are always typed." />
					<SchedulerSettings />
				</fieldset>

				<fieldset data-section="unlocking" hidden={current !== 'unlocking'}>
					<legend>Unlocking</legend>
					<div class="dx-field">
						<span class="dx-label">Checkpoint pass mark</span>
						<Slider bind:value={s.masteryThreshold} min={0.5} max={1} step={0.05} label="Checkpoint pass mark" format={pct} />
						<span class="dx-hint">The score a checkpoint needs to master its unit and open what builds on it.</span>
					</div>
					<div class="dx-field">
						<span class="dx-label">Prerequisites</span>
						<Segmented
							options={[
								{ value: 'strict' as Gating, label: 'Locked until mastered' },
								{ value: 'soft' as Gating, label: 'Open, with a note' }
							]}
							bind:value={s.gating}
							label="Prerequisites"
						/>
						<span class="dx-hint">{GATING_HINT[s.gating]}</span>
					</div>
				</fieldset>

				<fieldset data-section="agents" hidden={current !== 'agents'}>
					<legend>Agents</legend>
					<div class="dx-field">
						<span class="dx-label" id="settings-model">Model</span>
						<Select options={modelChoices} bind:value={s.model} labelledby="settings-model" label="Model" />
						<span class="dx-hint">Used by every agent in this course: the builder, the tutor, quizzes and grading.</span>
					</div>
					<EffortSlider bind:value={s.effort} model={s.model} agent={live.agent.value} hint="The usual for this course; a chat, a quiz or a build can pick its own." />
				</fieldset>

				{#if SECTIONS.find((sec) => sec.id === current)?.save || dirty || error}
					<div class="save">
						{#if error}<div class="dx-error" role="alert"><span>Didn’t save: {error}</span><button type="submit" class="dx-link">Try again</button></div>{/if}
						<div class="row">
							<Button variant="secondary" size="lg" type="submit" busy={saving}>Save</Button>
							{#if dirty}
								<span class="dx-hint" role="status">Unsaved changes{changed.length ? `: ${changed.map((id) => SECTIONS.find((sec) => sec.id === id)?.name).join(', ')}` : ''}</span>
							{:else if saved}
								<span class="dx-hint" role="status">Saved. The plan is updated.</span>
							{/if}
						</div>
					</div>
				{/if}
			</form>

			<div class="col delete" hidden={current !== 'delete'}>
				<h2 class="legend">{init.quick ? 'Delete this quick cram' : 'Delete course'}</h2>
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
					<p class="dx-hint">{init.quick ? 'Removes this quick cram and everything in it.' : `Removes ${init.title} and its progress.`}</p>
					<div class="row"><Button variant="secondary" onclick={() => (deleting = true)}>Delete…</Button></div>
				{/if}
			</div>
		</div>
	</div>
</section>

<style>
	.page {
		position: absolute;
		inset: 0;
		overflow: auto;
		/* no bottom padding: the sticky Save would leave a gap under it; the panel carries the end space */
		padding: 28px 32px 0;
		display: grid;
		/* one column in the middle of the page, capped only where the form would stretch too far to read */
		grid-template-columns: minmax(0, 1280px);
		justify-content: center;
		align-content: start;
		gap: 24px;
		font-size: 15px;
		--dx-tap: 40px;
	}
	@media (pointer: coarse) {
		.page {
			--dx-tap: 44px;
		}
	}
	.split {
		display: grid;
		grid-template-columns: clamp(170px, 18%, 220px) minmax(0, 1fr);
		gap: clamp(24px, 3%, 40px);
		align-items: start;
	}
	/* the index: one row per section, the one showing marked like the sidebar's place */
	.index {
		position: sticky;
		inset-block-start: 0;
		display: grid;
		gap: 2px;
	}
	.index a {
		display: flex;
		align-items: center;
		gap: 8px;
		min-block-size: 40px;
		padding: 0 12px;
		font-size: 15px;
		color: var(--dx-ink-2);
		text-decoration: none;
		border-radius: var(--dx-r);
	}
	.index a:hover,
	.index a[aria-current='true'] {
		color: var(--dx-ink);
	}
	.index a[aria-current='true'] {
		box-shadow: inset 2px 0 0 var(--dx-accent);
	}
	.index .group {
		margin: 16px 12px 4px;
		font-size: 12px;
	}
	/* an edit not saved yet, in a section you may have moved away from */
	.unsaved {
		inline-size: 6px;
		block-size: 6px;
		margin-inline-start: auto;
		background: var(--dx-accent);
	}
	.panel {
		display: grid;
		min-inline-size: 0;
		padding-block-end: 40px;
	}
	.col {
		display: grid;
		gap: 32px;
		inline-size: 100%;
	}
	/* a notch up from the app's small type: field names, hints (kept to a readable line), switch labels */
	.panel :global(.dx-label) {
		font-size: 12.5px;
	}
	/* a part of a section, under its name */
	.sub {
		margin: 18px 0 0;
		font-family: var(--dx-pixel);
		font-size: 17px;
		font-weight: 400;
		line-height: 1.2;
		color: var(--dx-ink);
	}
	.panel :global(.dx-hint) {
		font-size: 13.5px;
		max-inline-size: 80ch;
	}
	.panel :global(.toggle) {
		font-size: 15px;
	}
	[hidden] {
		display: none !important;
	}
	fieldset {
		margin: 0;
		padding: 0;
		border: 0;
		display: grid;
		gap: 14px;
		min-inline-size: 0;
	}
	/* floated, so the legend lays out as a plain first row of the grid; a section name */
	legend,
	.legend {
		float: left;
		inline-size: 100%;
		padding: 0;
		margin: 0 0 6px;
		font-family: var(--dx-pixel);
		font-size: 24px;
		font-weight: 400;
		line-height: 1.2;
		color: var(--dx-ink);
	}
	.dx-hint {
		margin: 0;
	}
	.two {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
		align-items: start;
		gap: 14px 16px;
	}
	.three {
		display: grid;
		grid-template-columns: 1.4fr 1fr 0.8fr;
		gap: 14px;
	}
	/* stays in reach as the page scrolls: a solid bar, so nothing reads through it */
	.save {
		position: sticky;
		inset-block-end: 0;
		z-index: 1;
		display: grid;
		gap: 10px;
		padding-block: 14px;
		background: var(--dx-pane-solid);
		border-block-start: 1px solid var(--dx-line);
	}
	.row {
		display: flex;
		align-items: center;
		gap: 12px;
		flex-wrap: wrap;
	}
	.delete {
		gap: 12px;
	}
	@media (max-width: 760px) {
		.page {
			padding: 16px 12px 0;
		}
		/* the index becomes a row along the top that scrolls sideways */
		.split {
			grid-template-columns: minmax(0, 1fr);
			gap: 18px;
		}
		.index {
			position: static;
			display: flex;
			overflow-x: auto;
		}
		.index a {
			flex: none;
		}
		.index a[aria-current='true'] {
			box-shadow: inset 0 -2px 0 var(--dx-accent);
		}
		.index .group {
			display: none;
		}
		.three {
			grid-template-columns: 1fr;
		}
	}
</style>
