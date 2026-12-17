<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { goto } from '$app/navigation';
	import Button from '#lib/dx/Button.svelte';
	import Segmented from '#lib/dx/Segmented.svelte';
	import Select from '#lib/dx/Select.svelte';
	import Sheet from '#lib/dx/Sheet.svelte';
	import Slider from '#lib/dx/Slider.svelte';
	import Toggle from '#lib/dx/Toggle.svelte';
	import { api } from '#lib/api/client.ts';
	import { live, message, type CourseStore } from '#lib/api/events.svelte.ts';
	import type { QuizKind } from '#lib/api/bindings.ts';
	import { DIFFICULTIES, QUESTION_KINDS, QUIZ_KINDS, ancestors, maxQuizCount, unitChoices, unitTitle } from '#lib/model.ts';
	import { quizKinds } from '#lib/options.ts';
	import { blocker, quizForm, quizRequest, quizSummary, toggleQuestionKind, withKind } from '#lib/quizform.ts';
	import { pct } from '#lib/format.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import EffortSlider, { EFFORT_LABEL, canThink } from '#lib/components/EffortSlider.svelte';
	import { comfort } from '#lib/comfort/comfort.svelte.ts';

	/**
	 * New quiz, in the order people decide: the kind (each says what it is for), what it covers, how long and how
	 * hard, question types, how it runs, a note for the writer. Each kind preselects its defaults; the rarely changed
	 * settings sit under More, their values in its line. Beside Write, one line says what is about to be written. An
	 * agent writes the questions; the quiz opens and waits for them.
	 */
	let { store }: { store: CourseStore } = $props();

	const uid = $props.id();
	const g = $derived(store.graph.value!);
	const start = ui.quizSheet!.config;
	let form = $state(quizForm($state.snapshot(start), !comfort.noTimers));
	let busy = $state(false);
	let error = $state<string | null>(null);

	// no pretest or placement while the course's pretest is off
	const offered = $derived(quizKinds(QUIZ_KINDS.map((k) => k.value), g.course));
	const kinds = $derived(QUIZ_KINDS.filter((k) => offered.includes(k.value)));
	const countModes = [
		{ value: 'auto', label: 'Auto' },
		{ value: 'set', label: 'A number' }
	] as const;
	const feedbacks = [
		{ value: 'immediate', label: 'After each' },
		{ value: 'end', label: 'At the end' }
	] as const;
	const limits = [
		{ value: 'none', label: 'None' },
		{ value: 'set', label: 'Minutes' }
	] as const;
	const cfg = $derived(form.cfg);
	const prereqCount = $derived(cfg.includePrereqs ? new Set(cfg.unitIds.flatMap((u) => ancestors(g.prereqs, u))).size : 0);
	const agentOff = $derived(live.agent.value?.available === false);
	const missing = $derived(blocker(cfg));
	const summary = $derived(quizSummary(form, (id) => unitTitle(g, id)));
	const thinks = $derived(canThink(live.agent.value, g.course.settings.model));
	const more = $derived(
		[`Pass ${pct(cfg.passMark)}`, cfg.askConfidence && 'Asks how sure', cfg.shuffle ? 'Shuffled' : 'In order', thinks && `${EFFORT_LABEL[form.effort]} effort`].filter(Boolean).join(' · ')
	);

	function setKind(k: QuizKind) {
		form = withKind($state.snapshot(form), k, g.course, !comfort.noTimers);
	}

	async function create(e: SubmitEvent) {
		e.preventDefault();
		if (missing || busy) return;
		busy = true;
		error = null;
		try {
			const q = await api.createQuiz(store.id, quizRequest($state.snapshot(form)));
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

<Sheet title="New quiz" onclose={() => (ui.quizSheet = null)} width={720}>
	<form id="quiz-form" class="form" onsubmit={create}>
		<fieldset class="group">
			<legend class="dx-label">Kind</legend>
			<div class="picks">
				{#each kinds as k (k.value)}
					<label class="pick dx-dith" class:on={cfg.kind === k.value}>
						<!-- svelte-ignore a11y_autofocus -->
						<input type="radio" name={`${uid}-kind`} value={k.value} checked={cfg.kind === k.value} autofocus={k.value === start.kind} onchange={() => setKind(k.value)} />
						<span class="name">{k.label}</span>
						<span class="about">{k.about}</span>
					</label>
				{/each}
			</div>
		</fieldset>

		<fieldset class="group">
			<legend class="dx-label">Covers</legend>
			<div class="chips">
				{#each cfg.unitIds as id (id)}
					<span class="dx-chip">
						{unitTitle(g, id)}
						<button type="button" class="x" aria-label={`Remove ${unitTitle(g, id)}`} onclick={() => (form.cfg.unitIds = cfg.unitIds.filter((x) => x !== id))}><X size={12} /></button>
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
						if (!cfg.unitIds.includes(v)) form.cfg.unitIds = [...cfg.unitIds, v];
					}}
				/>
			</div>
			<Toggle
				bind:checked={form.cfg.includePrereqs}
				label="Also ask about what it builds on"
				hint={cfg.includePrereqs && prereqCount ? `About a quarter from ${prereqCount} earlier unit${prereqCount === 1 ? '' : 's'}.` : undefined}
			/>
		</fieldset>

		<div class="two">
			<div class="dx-field">
				<span class="dx-label">Questions</span>
				<div class="wrap"><Segmented options={countModes} value={cfg.autoCount ? 'auto' : 'set'} onchange={(v) => (form.cfg.autoCount = v === 'auto')} label="How many questions" /></div>
				{#if cfg.autoCount}
					<p class="dx-hint">As many as it needs, up to {maxQuizCount(cfg.kind)}.</p>
				{:else}
					<Slider bind:value={form.fixed} min={3} max={maxQuizCount(cfg.kind)} label="Number of questions" format={(v) => `${v}`} />
				{/if}
			</div>
			<div class="dx-field">
				<span class="dx-label">Difficulty</span>
				<div class="wrap"><Segmented options={DIFFICULTIES} bind:value={form.cfg.difficulty} label="Difficulty" /></div>
			</div>
		</div>

		<div class="dx-field">
			<span class="dx-label" id={`${uid}-types`}>Question types</span>
			<div class="types" role="group" aria-labelledby={`${uid}-types`}>
				{#each QUESTION_KINDS as k (k.value)}
					<button
						type="button"
						class="type dx-dith"
						class:on={cfg.kinds.includes(k.value)}
						aria-pressed={cfg.kinds.includes(k.value)}
						title={k.value === 'explain' || k.value === 'problem' ? 'Graded by an agent' : undefined}
						onclick={() => (form.cfg.kinds = toggleQuestionKind(cfg.kinds, k.value))}>{k.label}</button
					>
				{/each}
			</div>
		</div>

		<div class="two">
			<div class="dx-field">
				<span class="dx-label">Feedback</span>
				<div class="wrap"><Segmented options={feedbacks} bind:value={form.cfg.feedback} label="When to show feedback" /></div>
			</div>
			<!-- No timers (a comfort setting, or Calm mode): no time limit to set -->
			{#if !comfort.noTimers}
				<div class="dx-field">
					<span class="dx-label">Time limit</span>
					<div class="limit">
						<Segmented options={limits} value={form.limited ? 'set' : 'none'} onchange={(v) => (form.limited = v === 'set')} label="Time limit" />
						{#if form.limited}
							<label class="mins"><input class="dx-input num" type="number" min="1" max="240" bind:value={form.limit} aria-label="Minutes" /> <span class="dx-soft">min</span></label>
						{/if}
					</div>
				</div>
			{/if}
		</div>

		<details class="more">
			<summary>
				<ChevronRight class="chev" aria-hidden="true" />
				<span>More</span>
				<span class="dx-hint vals">{more}</span>
			</summary>
			<div class="more-body">
				<div class="two">
					<div class="dx-field">
						<span class="dx-label">Pass mark</span>
						<Slider bind:value={form.cfg.passMark} min={0.5} max={1} step={0.05} label="Pass mark" format={pct} />
					</div>
					<div class="dx-field toggles">
						<Toggle bind:checked={form.cfg.askConfidence} label="Ask how sure I am" />
						<Toggle bind:checked={form.cfg.shuffle} label="Shuffle questions and choices" />
					</div>
				</div>
				<EffortSlider bind:value={form.effort} model={g.course.settings.model} agent={live.agent.value} />
			</div>
		</details>

		<label class="dx-field">
			<span class="dx-label">Note for the writer <span class="dx-faint">(optional)</span></span>
			<textarea class="dx-textarea" bind:value={form.cfg.instructions} rows="2" placeholder="Like the 2024 final. More proofs, fewer computations."></textarea>
		</label>

		{#if error}<div class="dx-error" role="alert"><span>Couldn’t start the quiz: {error}</span><button type="submit" class="dx-link">Try again</button></div>{/if}
	</form>
	{#snippet footer()}
		{#if agentOff}
			<span class="dx-hint line">Quizzes are written by an agent, and the agents are off.</span>
		{:else}
			<span class="line" class:missing id={`${uid}-sum`}>{summary}</span>
		{/if}
		<Button variant="quiet" onclick={() => (ui.quizSheet = null)}>Cancel</Button>
		<Button variant="primary" type="submit" form="quiz-form" disabled={!!missing || agentOff} aria-describedby={agentOff ? undefined : `${uid}-sum`} {busy}>Write the quiz</Button>
	{/snippet}
</Sheet>

<style>
	.form {
		display: grid;
		gap: 14px;
	}
	.group {
		display: grid;
		gap: 6px;
		min-inline-size: 0;
		margin: 0;
		padding: 0;
		border: 0;
	}
	.group > legend {
		/* a legend sits outside the fieldset's grid; this gives it a field label's gap */
		padding: 0 0 6px;
		color: var(--dx-ink-2);
	}
	.two {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 20px;
	}
	.wrap :global(.seg) {
		flex-wrap: wrap;
	}

	/* the kinds: one square choice each, its name and what it is for */
	.picks {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(112px, 1fr));
		gap: 6px;
	}
	.pick {
		display: grid;
		align-content: start;
		gap: 2px;
		padding: 8px 10px 10px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
		cursor: pointer;
	}
	.pick:hover {
		border-color: var(--dx-line-3);
	}
	.pick.on {
		border-color: var(--dx-accent);
	}
	.pick:has(input:focus-visible) {
		outline: 1px solid var(--dx-accent-ink);
		outline-offset: 2px;
	}
	.pick input {
		position: absolute;
		inset: 0;
		inline-size: 100%;
		block-size: 100%;
		margin: 0;
		opacity: 0;
		cursor: pointer;
	}
	.name {
		font-size: 13.5px;
		color: var(--dx-ink-2);
	}
	.on .name {
		color: var(--dx-ink);
	}
	.about {
		font-size: 11.5px;
		line-height: 1.35;
		color: var(--dx-ink-3);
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

	.types {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.type {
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
	.type.on {
		border-color: var(--dx-accent);
		color: var(--dx-ink);
	}

	.limit {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 16px;
	}
	.mins {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.mins input {
		inline-size: 80px;
	}

	/* the rarely changed settings: one click away, their values in the line */
	.more {
		border-block: 1px solid var(--dx-line);
	}
	.more summary {
		display: flex;
		align-items: center;
		gap: 10px;
		min-block-size: var(--dx-tap);
		padding-block: 6px;
		color: var(--dx-ink-2);
		font-size: 13.5px;
		cursor: pointer;
		list-style: none;
	}
	.more summary::-webkit-details-marker {
		display: none;
	}
	.more summary:hover {
		color: var(--dx-ink);
	}
	.more summary:focus-visible {
		outline: 1px solid var(--dx-accent);
		outline-offset: 2px;
	}
	.more :global(.chev) {
		flex: none;
		inline-size: 16px;
		block-size: 16px;
		color: var(--dx-ink-3);
		transition: rotate 140ms var(--dx-ease);
	}
	.more[open] :global(.chev) {
		rotate: 90deg;
	}
	.vals {
		min-inline-size: 0;
	}
	.more-body {
		display: grid;
		gap: 18px;
		padding-block: 8px 18px;
	}
	.toggles {
		gap: 4px;
	}

	.line {
		flex: 1 1 260px;
		min-inline-size: 0;
		margin-inline-end: auto;
		font-size: 12.5px;
		text-wrap: balance;
		line-height: 1.45;
		color: var(--dx-ink-2);
	}
	.line.missing {
		color: var(--dx-accent-ink);
	}
	@media (max-width: 600px) {
		.two {
			grid-template-columns: 1fr;
		}
		/* the summary takes its own row; Cancel and Write share the next */
		.line {
			flex-basis: 100%;
		}
	}
</style>
