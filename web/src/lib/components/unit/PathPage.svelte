<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import Check from '@lucide/svelte/icons/check';
	import Button from '#lib/dx/Button.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import Staircase from '#lib/components/levels/Staircase.svelte';
	import { api } from '#lib/api/client.ts';
	import { live, message, type CourseStore } from '#lib/api/events.svelte.ts';
	import type { Quiz, UnitPath } from '#lib/api/bindings.ts';
	import { STEPS } from '#lib/levels.ts';
	import { defaultQuizConfig } from '#lib/model.ts';
	import { pct } from '#lib/format.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import UnitNotes from './UnitNotes.svelte';
	import { parseNotes, type Form } from './notes.ts';
	import { PATH_STEPS, pathState, type PathStep } from './study.ts';
	import { unitHref } from './unit.ts';

	/**
	 * Working through a unit his friend's way, one screen per step: its notes, a quiz on it (the checkpoint, or Quiz me
	 * at its next level), Fix (the twins of the misses), and the staircase with the level reached. The steps across the
	 * top say which are done and which is current, and open any of them; the notes are always one click away. Where it
	 * stands comes from the unit's progress (`pathState`), so leaving and coming back picks up at the same step.
	 */
	let { store, unitId }: { store: CourseStore; unitId: string } = $props();

	const g = $derived(store.graph.value!);
	const unit = $derived(g.units.find((u) => u.id === unitId));
	const agentOff = $derived(live.agent.value?.available === false);
	const proven = $derived(!!unit && (unit.testedOut || unit.masteredAt !== null));

	$effect(() => {
		store.levels.ensure();
		store.quizzes.ensure();
	});
	const level = $derived(store.levels.value?.find((l) => l.unitId === unitId) ?? null);

	// the quizzes the path stands on, again whenever a quiz changes
	let path = $state<UnitPath | null>(null);
	$effect(() => {
		void store.quizzes.value?.map((q) => q.status).join();
		api.unitPath(unitId).then(
			(p) => (path = p),
			(e: unknown) => ui.say(`Couldn’t read where you are: ${message(e)}`)
		);
	});
	const quizNamed = (id: string | null | undefined): Quiz | null => (id ? (store.quizzes.value?.find((q) => q.id === id) ?? null) : null);
	const quiz = $derived(quizNamed(path?.quizId));
	const fixQuiz = $derived(quizNamed(path?.fixQuizId));
	const stand = $derived(pathState({ quiz, level }));

	// the step on screen: the one asked for in the address, else where the unit stands
	const asked = $derived(page.url.searchParams.get('step'));
	const view = $derived<PathStep>(PATH_STEPS.includes(asked as PathStep) ? (asked as PathStep) : stand.at);
	function show(step: PathStep) {
		const u = new URL(page.url.href);
		u.searchParams.set('step', step);
		void goto(u, { replace: true });
		top?.scrollTo({ top: 0 });
	}

	const levelNo = $derived(level?.level ?? 0);
	const LABEL: Record<PathStep, string> = $derived({ notes: 'Notes', quiz: 'Quiz', fix: 'Fix', level: `Level ${levelNo}` });

	// ── the notes, as on the unit page (the form read last is kept for every unit) ──
	const FORM_KEY = 'cram.notes.form';
	const FORMS: readonly string[] = ['detailed', 'summary', 'interactive'];
	let form = $state<Form>((() => {
		const v = localStorage.getItem(FORM_KEY);
		return v && FORMS.includes(v) ? (v as Form) : 'detailed';
	})());
	$effect(() => localStorage.setItem(FORM_KEY, form));
	// the resource in a derived of its own: one made inside a derived isn't tracked by it
	const notesRes = $derived(store.notesOf(unitId));
	const notes = $derived(notesRes.value);
	const text = $derived(notes ? (form === 'summary' ? notes.summary : notes.detailed) : '');
	const parsed = $derived(text ? parseNotes(text) : null);

	// ── quizzes ──
	const openQuiz = (q: Quiz) => goto(`/c/${store.id}/quiz/${q.id}?path=${encodeURIComponent(unitId)}`);
	let busy = $state<'checkpoint' | 'level' | 'fix' | null>(null);
	async function start(what: 'checkpoint' | 'level' | 'fix') {
		busy = what;
		try {
			const q =
				what === 'fix'
					? await api.fixLevel(unitId)
					: what === 'level'
						? await api.quizAtLevel(unitId)
						: await api.createQuiz(store.id, defaultQuizConfig('checkpoint', [unitId], g.course));
			store.upsertQuiz(q);
			await openQuiz(q);
		} catch (e) {
			ui.say(`Couldn’t start it: ${message(e)}`);
		} finally {
			busy = null;
		}
	}
	const rights = (q: Quiz) => q.answers.filter((a) => (a.score ?? 0) >= 1).length;
	const QUIZ_STATE: Record<string, string> = { writing: 'Being written', ready: 'Ready', inProgress: 'Under way', grading: 'Being graded' };

	let top = $state<HTMLElement>();
</script>

<section class="screen dx-pane" aria-label={unit ? `Notes, quiz, fix, level: ${unit.title}` : 'Unit'} bind:this={top}>
	{#if !unit}
		<p class="dx-soft">This unit was removed. <a href={`/c/${store.id}`}>Back to the map</a></p>
	{:else}
		<div class="top">
			<a class="back dx-soft" href={unitHref(store.id, unitId)}><ArrowLeft aria-hidden="true" />{unit.title}</a>
		</div>
		<ol class="stepper" aria-label="Steps">
			{#each PATH_STEPS as s, k (s)}
				<li>
					<button type="button" class={stand.states[s]} class:on={view === s} aria-current={view === s ? 'step' : undefined} onclick={() => show(s)}>
						<span class="no">{#if stand.states[s] === 'done'}<Check size={13} aria-label="done" />{:else}{k + 1}{/if}</span>{LABEL[s]}
					</button>
				</li>
			{/each}
		</ol>

		<div class="col">
			{#if view === 'notes'}
				<h1 class="dx-title">{unit.title}</h1>
				{#if level}<span class="dx-faint mono">Level {levelNo} of 5{levelNo ? ` · ${STEPS[levelNo - 1]}` : ''}</span>{/if}
				<UnitNotes {store} {unitId} {notes} {parsed} bind:form {agentOff} />
				<div class="end"><Button variant="primary" onclick={() => show('quiz')}>Quiz me →</Button></div>
			{:else if view === 'quiz'}
				<h2 class="dx-title">Quiz</h2>
				{#if quiz && quiz.status === 'done'}
					<p class="score"><span class="dx-figure">{rights(quiz)}</span> of {quiz.questions.length} right{quiz.score !== null ? ` · ${pct(quiz.score)}` : ''}</p>
					<div class="row">
						{#if stand.at === 'fix'}<Button variant="primary" onclick={() => show('fix')}>Fix {level?.toFix} {level?.toFix === 1 ? 'mistake' : 'mistakes'} →</Button>
						{:else}<Button variant="primary" onclick={() => show('level')}>Level {levelNo} →</Button>{/if}
						<Button variant="quiet" onclick={() => openQuiz(quiz)}>See the answers</Button>
					</div>
				{:else if quiz && quiz.status !== 'failed'}
					<p class="dx-soft">{quiz.title} · {QUIZ_STATE[quiz.status] ?? quiz.status}</p>
					<div class="row">
						<Button variant="primary" onclick={() => openQuiz(quiz)}>{quiz.status === 'ready' ? 'Start the quiz' : quiz.status === 'inProgress' ? 'Continue the quiz' : 'Open it'}</Button>
					</div>
				{:else}
					{#if quiz?.status === 'failed'}<p class="dx-soft">The last quiz wasn’t written. {quiz.error}</p>{/if}
					<div class="row">
						{#if levelNo < 5}
							<Button variant="primary" busy={busy === 'level'} disabled={agentOff || !!busy} title={agentOff ? 'The agents are off' : undefined} onclick={() => start('level')}>
								Quiz me at Level {levelNo + 1}
							</Button>
						{/if}
						{#if !proven}
							<Button busy={busy === 'checkpoint'} disabled={agentOff || !!busy} title={agentOff ? 'The agents are off' : 'Passing masters it'} onclick={() => start('checkpoint')}>Checkpoint quiz</Button>
						{/if}
					</div>
				{/if}
			{:else if view === 'fix'}
				<h2 class="dx-title">Fix</h2>
				{#if !level}
					<Loader kind="breathe" size={14} label="Loading" />
				{:else if level.toFix === 0}
					<p class="dx-soft">No mistakes to fix.</p>
					<div class="row"><Button variant="primary" onclick={() => show('level')}>Level {levelNo} →</Button></div>
				{:else}
					<p class="score"><span class="dx-figure">{level.toFix}</span> {level.toFix === 1 ? 'mistake' : 'mistakes'} to fix · a new question each</p>
					{#if level.making || level.later}
						<p class="dx-faint small">{[level.making && `${level.making} being made`, level.later && `${level.later} tomorrow`].filter(Boolean).join(' · ')}</p>
					{/if}
					<div class="row">
						{#if fixQuiz && fixQuiz.status !== 'done' && fixQuiz.status !== 'failed'}
							<Button variant="primary" onclick={() => openQuiz(fixQuiz)}>Continue the fixes</Button>
						{:else if level.fixable}
							<Button variant="primary" busy={busy === 'fix'} disabled={!!busy} onclick={() => start('fix')}>Fix {level.fixable === 1 ? 'it' : `${level.fixable}`}</Button>
						{/if}
					</div>
				{/if}
			{:else}
				<Staircase {store} {unitId} />
			{/if}
			{#if view !== 'notes'}
				<div class="row back-row"><Button variant="quiet" onclick={() => show('notes')}>Back to the notes</Button></div>
			{/if}
		</div>
	{/if}
</section>

<style>
	.screen {
		position: absolute;
		inset: 0;
		overflow: auto;
		scrollbar-width: thin;
		padding: 20px clamp(16px, 4cqi, 48px) 80px;
	}
	.top {
		margin-block-end: 14px;
	}
	.back {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 13px;
		text-decoration: none;
	}
	.back :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}
	.stepper {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
		margin: 0 0 28px;
		padding: 0;
		list-style: none;
	}
	.stepper button {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 8px 14px;
		border: 1px solid var(--dx-line-2);
		border-radius: 4px;
		background: none;
		color: var(--dx-ink-3);
		font: 12px var(--dx-mono);
		cursor: pointer;
	}
	.stepper button:hover {
		border-color: var(--dx-line-3);
	}
	.no {
		display: inline-flex;
		align-items: center;
		font-family: var(--dx-pixel);
		font-size: 15px;
	}
	.stepper .done {
		color: var(--dx-ink-2);
		background: radial-gradient(color-mix(in oklch, var(--dx-accent) 30%, transparent) 0.7px, transparent 1.1px) 0 0 / 3px 3px;
	}
	.stepper .current {
		border-color: var(--dx-accent);
		color: var(--dx-ink);
	}
	.stepper .on {
		box-shadow: inset 0 -2px 0 var(--dx-accent);
		color: var(--dx-ink);
	}
	.col {
		display: grid;
		align-content: start;
		gap: 14px;
		max-inline-size: 900px;
	}
	h1,
	h2 {
		margin: 0;
	}
	.mono {
		font: 12px var(--dx-mono);
	}
	.end {
		padding-block: 18px;
		border-block-start: 1px solid var(--dx-line);
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
	}
	.back-row {
		margin-block-start: 12px;
	}
	.score {
		display: flex;
		align-items: baseline;
		gap: 8px;
		margin: 0;
	}
	.small {
		margin: 0;
		font-size: 13px;
	}
</style>
