<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Shuffle from '@lucide/svelte/icons/shuffle';
	import RefreshCcw from '@lucide/svelte/icons/refresh-ccw';
	import GitBranch from '@lucide/svelte/icons/git-branch';
	import PencilLine from '@lucide/svelte/icons/pencil-line';
	import Target from '@lucide/svelte/icons/target';
	import Button from '#lib/dx/Button.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import { api } from '#lib/api/client.ts';
	import { message } from '#lib/api/events.svelte.ts';
	import type { LessonChoice, LessonStep } from '#lib/api/bindings.ts';
	import ReadAloud from '#lib/components/comfort/ReadAloud.svelte';
	import { comfort } from '#lib/comfort/comfort.svelte.ts';

	/**
	 * A lesson step the tutor taught (`teach_step`): the explanation, a picture, and a worked example revealed one step
	 * at a time (Space or "Next step" while the card has focus, or "Show all"). Under it the learner steers: Got it,
	 * another example, explain it differently, why does that work (a side branch), let me try one. `live`: the tutor
	 * is listening for that choice now.
	 */
	let {
		lesson,
		live,
		total = 0,
		onwhy
	}: { lesson: LessonStep; live: boolean; total?: number; onwhy: () => Promise<void> } = $props();

	const CHOICES: { choice: LessonChoice; label: string }[] = [
		{ choice: 'gotIt', label: 'Got it' },
		{ choice: 'anotherExample', label: 'Show me another example' },
		{ choice: 'differently', label: 'Explain it differently' },
		{ choice: 'tryOne', label: 'Let me try one' }
	];
	const LABEL: Record<LessonChoice, string> = Object.fromEntries(CHOICES.map((c) => [c.choice, c.label])) as Record<LessonChoice, string>;

	let card = $state<HTMLElement>();
	let busy = $state<LessonChoice | 'why' | null>(null);
	let error = $state<string | null>(null);
	let sent = $state<LessonStep['response']>(null);
	const response = $derived(lesson.response ?? sent);
	const steps = $derived(lesson.workedExample);
	// a step answered earlier is read whole; a fresh one unfolds as the learner follows it
	let revealed = $state<number | null>(null);
	const shown = $derived(revealed ?? (lesson.response ? steps.length : Math.min(1, steps.length)));
	const more = $derived(shown < steps.length);

	function next() {
		if (more) revealed = shown + 1;
	}

	async function choose(choice: LessonChoice) {
		if (busy) return;
		busy = choice;
		error = null;
		const r = { choice, text: '' };
		try {
			await api.replyLesson(lesson.id, r);
			sent = r;
		} catch (e) {
			error = message(e);
		} finally {
			busy = null;
		}
	}

	async function why() {
		if (busy) return;
		busy = 'why';
		error = null;
		try {
			await onwhy();
		} catch (e) {
			error = message(e);
		} finally {
			busy = null;
		}
	}

	function key(e: KeyboardEvent) {
		const t = e.target as HTMLElement;
		if (e.key !== ' ' || /^(BUTTON|TEXTAREA|INPUT|A)$/.test(t.tagName) || !more) return;
		e.preventDefault();
		next();
	}

	const ICON = { gotIt: Check, anotherExample: Shuffle, differently: RefreshCcw, tryOne: PencilLine } as const;
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<section class="lesson dx-pane" aria-label={`Lesson step: ${lesson.title}`} tabindex="0" onkeydown={key} bind:this={card}>
	<header data-read-skip>
		<span class="kind dx-pixel">Lesson</span>
		{#if lesson.outlineStep !== null}
			<span class="dx-label num">Step {lesson.outlineStep + 1}{total ? ` of ${total}` : ''}</span>
		{/if}
		{#if comfort.readAloud}<span class="read"><ReadAloud id={lesson.id} target={() => card} /></span>{/if}
	</header>
	<h4>{lesson.title}</h4>
	<div class="body"><Markdown text={lesson.explanation} /></div>

	{#if lesson.picture}
		<figure class="picture"><Markdown text={lesson.picture} /></figure>
	{/if}

	{#if steps.length}
		<div class="worked">
			<p class="dx-label">Worked example</p>
			<ol>
				{#each steps.slice(0, shown) as s, i (i)}
					<li>
						<span class="n dx-label num" aria-hidden="true">{i + 1}</span>
						<div class="step"><Markdown text={s.step} /></div>
						{#if s.why}<p class="why"><Markdown text={s.why} inline /></p>{/if}
					</li>
				{/each}
			</ol>
			{#if more}
				<div class="reveal">
					<button type="button" class="dx-link" onclick={next}>Next step <kbd>space</kbd></button>
					<span class="dx-label num">{shown} of {steps.length}</span>
					<button type="button" class="dx-link" onclick={() => (revealed = steps.length)}>Show all</button>
				</div>
			{/if}
		</div>
	{/if}

	{#if lesson.objective}
		<p class="goal"><Target size={13} aria-hidden="true" /><span><span class="dx-label">Goal</span> <Markdown text={lesson.objective} inline /></span></p>
	{/if}

	{#if response?.choice}
		<p class="chose dx-label"><Check size={12} aria-hidden="true" /> You chose: {LABEL[response.choice]}</p>
	{:else if live && !response}
		<div class="controls" role="group" aria-label="How did that land?">
			{#each CHOICES as c (c.choice)}
				{@const Icon = ICON[c.choice]}
				<Button variant="secondary" wide busy={busy === c.choice} disabled={busy !== null && busy !== c.choice} onclick={() => choose(c.choice)}>
					{#snippet icon()}<Icon aria-hidden="true" />{/snippet}
					{c.label}
				</Button>
			{/each}
			<Button variant="quiet" busy={busy === 'why'} disabled={busy !== null && busy !== 'why'} onclick={why}>
				{#snippet icon()}<GitBranch aria-hidden="true" />{/snippet}
				Why does that work?
			</Button>
		</div>
	{:else}
		<div class="controls">
			<Button variant="quiet" busy={busy === 'why'} onclick={why}>
				{#snippet icon()}<GitBranch aria-hidden="true" />{/snippet}
				Why does that work?
			</Button>
		</div>
	{/if}
	{#if error}<div class="dx-error" role="alert"><span>Didn’t send: {error}</span></div>{/if}
</section>

<style>
	.lesson {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 10px;
		padding: 14px 16px 12px;
		margin-block: 6px;
		background: var(--dx-pane-solid);
		border-color: var(--dx-line-2);
		outline-offset: 2px;
	}
	header {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 10px;
		padding-block-end: 8px;
		border-block-end: 1px solid var(--dx-line);
	}
	header .read {
		margin-inline-start: auto;
	}
	.kind {
		font-size: 13px;
		color: var(--dx-accent-ink);
	}
	h4 {
		margin: 0;
		font-size: 16px;
		font-weight: 600;
		line-height: 1.3;
		letter-spacing: -0.01em;
		text-wrap: balance;
	}
	.body {
		font-size: 14.5px;
		max-inline-size: 70ch;
	}
	.picture {
		margin: 0;
		padding: 10px 12px;
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line);
		color: var(--dx-ink-2);
		font-size: 13.5px;
	}
	.worked {
		display: grid;
		gap: 6px;
	}
	ol {
		display: grid;
		margin: 0;
		padding: 0;
		list-style: none;
		border-block-start: 1px solid var(--dx-line);
	}
	li {
		display: grid;
		grid-template-columns: 22px minmax(0, 1fr);
		column-gap: 10px;
		padding-block: 8px;
		border-block-end: 1px solid var(--dx-line);
		animation: unfold 260ms var(--dx-ease);
	}
	.n {
		padding-block-start: 2px;
		color: var(--dx-accent-ink);
	}
	.step {
		min-inline-size: 0;
	}
	.why {
		grid-column: 2;
		margin: 2px 0 0;
		font-size: 13px;
		color: var(--dx-ink-3);
	}
	.reveal {
		display: flex;
		align-items: center;
		gap: 14px;
	}
	.reveal .dx-link {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-block-size: var(--dx-tap);
	}
	.reveal .num {
		margin-inline-start: auto;
	}
	.goal {
		display: flex;
		align-items: baseline;
		gap: 8px;
		margin: 0;
		font-size: 13px;
		color: var(--dx-ink-2);
	}
	.goal :global(svg) {
		flex: none;
		color: var(--dx-ink-3);
		translate: 0 2px;
	}
	.controls {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 200px), 1fr));
		gap: 6px;
		padding-block-start: 4px;
	}
	.controls :global(.btn) {
		justify-content: flex-start;
	}
	.chose {
		display: flex;
		align-items: center;
		gap: 6px;
		margin: 0;
	}
	@keyframes unfold {
		from {
			opacity: 0;
			clip-path: inset(0 0 100% 0);
		}
		to {
			opacity: 1;
			clip-path: inset(0);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		li {
			animation: none;
		}
	}
	@media (pointer: coarse) {
		.reveal kbd {
			display: none;
		}
	}
</style>
