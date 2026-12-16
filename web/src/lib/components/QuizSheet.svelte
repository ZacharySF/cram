<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import { goto } from '$app/navigation';
	import Button from '#lib/dx/Button.svelte';
	import Segmented from '#lib/dx/Segmented.svelte';
	import Select from '#lib/dx/Select.svelte';
	import Sheet from '#lib/dx/Sheet.svelte';
	import Slider from '#lib/dx/Slider.svelte';
	import Toggle from '#lib/dx/Toggle.svelte';
	import { api } from '#lib/api/client.ts';
	import { live, message, type CourseStore } from '#lib/api/events.svelte.ts';
	import type { QuestionKind, QuizConfig, QuizKind } from '#lib/api/bindings.ts';
	import { DIFFICULTIES, QUESTION_KINDS, QUIZ_KINDS, ancestors, defaultQuizConfig, maxQuizCount, setQuizCount, unitChoices } from '#lib/model.ts';
	import { quizKinds } from '#lib/options.ts';
	import { pct } from '#lib/format.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import EffortSlider from '#lib/components/EffortSlider.svelte';

	/** New quiz with every setting in view. An agent writes the questions; the quiz opens and waits for them. */
	let { store }: { store: CourseStore } = $props();

	const g = $derived(store.graph.value!);
	const start = ui.quizSheet!.config;
	let cfg = $state<QuizConfig>(structuredClone($state.snapshot(start)));
	let limited = $state(start.timeLimitMin !== null);
	let limit = $state(start.timeLimitMin ?? 20);
	let effort = $state(start.effort ?? 'normal');
	/** The number when it isn't Auto; kept while Auto is on, so switching back finds it. */
	let fixed = $state(start.autoCount ? setQuizCount(start.kind) : start.count);
	let busy = $state(false);
	let error = $state<string | null>(null);

	// no pretest or placement while the course's pretest is off
	const offered = $derived(quizKinds(QUIZ_KINDS.map((k) => k.value), g.course));
	const kinds = $derived(QUIZ_KINDS.filter((k) => offered.includes(k.value)).map((k) => ({ value: k.value, label: k.label })));
	const countModes = [
		{ value: 'auto', label: 'Auto' },
		{ value: 'set', label: 'A number' }
	] as const;
	const about = $derived(QUIZ_KINDS.find((k) => k.value === cfg.kind)?.about ?? '');
	const prereqCount = $derived(cfg.includePrereqs ? new Set(cfg.unitIds.flatMap((u) => ancestors(g.prereqs, u))).size : 0);
	const agentOff = $derived(live.agent.value?.available === false);
	const needsScope = $derived((cfg.kind === 'checkpoint' || cfg.kind === 'placement' || cfg.kind === 'pretest') && cfg.unitIds.length === 0);
	const valid = $derived(cfg.kinds.length > 0 && !needsScope);

	function toggleKind(k: QuestionKind) {
		cfg.kinds = cfg.kinds.includes(k) ? cfg.kinds.filter((x) => x !== k) : [...cfg.kinds, k];
	}

	function setKind(k: QuizKind) {
		const keep = cfg.unitIds;
		const d = defaultQuizConfig(k, keep, g.course);
		cfg = { ...d, instructions: cfg.instructions };
		fixed = setQuizCount(k);
		limited = d.timeLimitMin !== null;
		limit = d.timeLimitMin ?? limit;
	}

	async function create(e: SubmitEvent) {
		e.preventDefault();
		if (!valid || busy) return;
		busy = true;
		error = null;
		try {
			// Auto: the writer plans as many as the units need, at most the kind's most.
			const count = cfg.autoCount ? maxQuizCount(cfg.kind) : fixed;
			const q = await api.createQuiz(store.id, { ...$state.snapshot(cfg), count, effort, timeLimitMin: limited ? Math.max(1, Math.round(limit)) : null });
			store.upsertQuiz(q);
			ui.quizSheet = null;
			await goto(`/c/${store.id}/quiz/${q.id}`);
		} catch (err) {
			error = message(err);
		} finally {
			busy = false;
		}
	}
</script>

<Sheet title="New quiz" {about} onclose={() => (ui.quizSheet = null)} width={720}>
	<form id="quiz-form" class="form" onsubmit={create}>
		<div class="dx-field">
			<span class="dx-label">Kind</span>
			<div class="wrap"><Segmented options={kinds} value={cfg.kind} onchange={setKind} label="Quiz kind" /></div>
		</div>

		<div class="dx-field">
			<span class="dx-label">Scope</span>
			<div class="chips">
				{#each cfg.unitIds as id (id)}
					<span class="dx-chip">
						{g.units.find((u) => u.id === id)?.title ?? id}
						<button type="button" class="x" aria-label="Remove from scope" onclick={() => (cfg.unitIds = cfg.unitIds.filter((x) => x !== id))}><X size={12} /></button>
					</span>
				{:else}
					<span class="dx-chip">Whole course</span>
				{/each}
				<Select
					look="add"
					reset
					options={unitChoices(g.units, (id) => cfg.unitIds.includes(id) && 'In scope')}
					placeholder="Add a unit"
					label="Add a unit to the scope"
					onchange={(v) => {
						if (!cfg.unitIds.includes(v)) cfg.unitIds = [...cfg.unitIds, v];
					}}
				/>
			</div>
			{#if needsScope}<p class="dx-hint">Pick the unit this quiz is for.</p>{/if}
			<Toggle
				bind:checked={cfg.includePrereqs}
				label="Also ask about what it builds on"
				hint={cfg.includePrereqs && prereqCount ? `About a quarter of the questions come from ${prereqCount} earlier unit${prereqCount === 1 ? '' : 's'}.` : 'Mixing in earlier units (interleaving) makes the memory stick.'}
			/>
		</div>

		<div class="grid">
			<div class="dx-field">
				<span class="dx-label">Questions</span>
				<div class="wrap"><Segmented options={countModes} value={cfg.autoCount ? 'auto' : 'set'} onchange={(v) => (cfg.autoCount = v === 'auto')} label="How many questions" /></div>
				{#if cfg.autoCount}
					<p class="dx-hint">As many as the units need, no repeats (at most {maxQuizCount(cfg.kind)}).</p>
				{:else}
					<Slider bind:value={fixed} min={3} max={maxQuizCount(cfg.kind)} label="Number of questions" format={(v) => `${v}`} />
				{/if}
			</div>
			<div class="dx-field">
				<span class="dx-label">Pass mark</span>
				<Slider bind:value={cfg.passMark} min={0.5} max={1} step={0.05} label="Pass mark" format={pct} />
				{#if cfg.kind === 'checkpoint'}<p class="dx-hint">Passing masters the unit and unlocks what depends on it.</p>{/if}
			</div>
		</div>

		<div class="dx-field">
			<span class="dx-label">Question types</span>
			<div class="kinds" role="group" aria-label="Question types">
				{#each QUESTION_KINDS as k (k.value)}
					<button type="button" class="kind dx-dith" class:on={cfg.kinds.includes(k.value)} aria-pressed={cfg.kinds.includes(k.value)} onclick={() => toggleKind(k.value)}>{k.label}</button>
				{/each}
			</div>
			<p class="dx-hint">{cfg.kinds.length ? 'Typed, number and written answers are checked as you go; explain and problem answers are graded by an agent.' : 'Pick at least one.'}</p>
		</div>

		<div class="grid">
			<div class="dx-field">
				<span class="dx-label">Difficulty</span>
				<div class="wrap"><Segmented options={DIFFICULTIES} bind:value={cfg.difficulty} label="Difficulty" /></div>
			</div>
			<div class="dx-field">
				<span class="dx-label">Feedback</span>
				<Segmented
					options={[
						{ value: 'immediate', label: 'After each question' },
						{ value: 'end', label: 'At the end' }
					]}
					bind:value={cfg.feedback}
					label="When to show feedback"
				/>
			</div>
		</div>

		<div class="grid">
			<div class="dx-field">
				<Toggle bind:checked={limited} label="Time limit" hint={limited ? 'Finishes on its own when time runs out.' : 'Take as long as you need.'} />
				{#if limited}
					<label class="limit"><input class="dx-input num" type="number" min="1" max="240" bind:value={limit} aria-label="Minutes" /> <span class="dx-soft">minutes</span></label>
				{/if}
			</div>
			<div class="dx-field toggles">
				<Toggle bind:checked={cfg.askConfidence} label="Ask how sure I am" hint="Sure-but-wrong answers get flagged and come back sooner." />
				<Toggle bind:checked={cfg.shuffle} label="Shuffle questions and choices" />
			</div>
		</div>

		<label class="dx-field">
			<span class="dx-label">For the question writer <span class="dx-faint">(optional)</span></span>
			<textarea class="dx-textarea" bind:value={cfg.instructions} rows="2" placeholder="Like the 2024 final. More proofs, fewer computations."></textarea>
		</label>

		<EffortSlider bind:value={effort} model={g.course.settings.model} agent={live.agent.value} />

		{#if error}<div class="dx-error" role="alert"><span>Couldn’t start the quiz: {error}</span><button type="submit" class="dx-link">Try again</button></div>{/if}
	</form>
	{#snippet footer()}
		{#if agentOff}<span class="dx-hint off">Quizzes are written by an agent, and the agents are off.</span>{/if}
		<Button variant="quiet" onclick={() => (ui.quizSheet = null)}>Cancel</Button>
		<Button variant="primary" type="submit" form="quiz-form" disabled={!valid || agentOff} {busy}>Write the quiz</Button>
	{/snippet}
</Sheet>

<style>
	.form {
		display: grid;
		gap: 20px;
	}
	.grid {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 20px;
	}
	.wrap :global(.seg) {
		flex-wrap: wrap;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		align-items: center;
	}
	.x {
		display: inline-grid;
		place-items: center;
		padding: 0;
		background: none;
		border: 0;
		color: var(--dx-ink-3);
		cursor: pointer;
	}
	.limit {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.limit input {
		inline-size: 90px;
	}
	.toggles {
		gap: 10px;
	}
	.kinds {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.kind {
		position: relative;
		isolation: isolate;
		min-block-size: 32px;
		padding: 0 12px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
		color: var(--dx-ink-2);
		font-family: var(--dx-mono);
		font-size: 12px;
		cursor: pointer;
	}
	.kind.on {
		border-color: var(--dx-accent);
		color: var(--dx-ink);
	}
	.off {
		margin-inline-end: auto;
	}
	@media (max-width: 600px) {
		.grid {
			grid-template-columns: 1fr;
		}
	}
</style>
