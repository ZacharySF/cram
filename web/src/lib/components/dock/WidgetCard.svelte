<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Button from '#lib/dx/Button.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import ConfidenceRail from '#lib/components/study/ConfidenceRail.svelte';
	import Thinking from '#lib/components/study/Thinking.svelte';
	import { api } from '#lib/api/client.ts';
	import { message } from '#lib/api/events.svelte.ts';
	import type { Confidence, Widget, WidgetKind } from '#lib/api/bindings.ts';

	/**
	 * An agent's inline question (`ask_learner`). Choice: pick one (1–9 while the card has focus). Text, Predict,
	 * ExplainBack: write it. Then how sure, and optionally the thinking. Answered, it becomes a quiet answered card;
	 * these are never graded here, the agent answers in its next message.
	 */
	let { widget }: { widget: Widget } = $props();

	const HEAD: Record<WidgetKind, string> = {
		choice: 'Pick one',
		text: 'Your answer',
		predict: 'Predict first',
		explainBack: 'Explain it back'
	};
	const HOLDER: Record<WidgetKind, string> = {
		choice: '',
		text: 'Type your answer',
		predict: 'What do you expect, before I explain?',
		explainBack: 'In your own words, as if teaching a friend'
	};

	let answer = $state('');
	let confidence = $state<Confidence | null>(null);
	let thinking = $state('');
	let busy = $state(false);
	let error = $state<string | null>(null);
	let sent = $state<Widget['reply']>(null);

	const reply = $derived(widget.reply ?? sent);
	const ready = $derived(answer.trim().length > 0 && (!widget.askConfidence || confidence !== null));

	async function submit() {
		if (!ready || busy) return;
		busy = true;
		error = null;
		const r = { answer: answer.trim(), confidence, thinking: thinking.trim() };
		try {
			await api.replyWidget(widget.id, r);
			sent = r;
		} catch (e) {
			error = message(e);
		} finally {
			busy = false;
		}
	}

	function key(e: KeyboardEvent) {
		const t = e.target as HTMLElement;
		if (/^(TEXTAREA|INPUT)$/.test(t.tagName)) {
			if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
				e.preventDefault();
				void submit();
			}
			return;
		}
		const n = Number(e.key);
		if (widget.kind === 'choice' && n >= 1 && n <= Math.min(9, widget.choices.length) && !e.ctrlKey && !e.altKey) {
			e.preventDefault();
			answer = widget.choices[n - 1];
		}
	}
</script>

{#if reply}
	<div class="card answered dx-pane" aria-label="Answered question">
		<p class="dx-label">{HEAD[widget.kind]} · answered</p>
		<div class="prompt"><Markdown text={widget.prompt} /></div>
		{#if widget.kind === 'choice'}
			<ul class="choices">
				{#each widget.choices as c, i (i)}
					<li class:picked={c === reply.answer}>
						<span class="letter dx-label">{String.fromCharCode(65 + i)}</span>
						<Markdown text={c} inline />
						{#if c === reply.answer}<Check size={14} aria-label="Your pick" />{/if}
					</li>
				{/each}
			</ul>
		{:else}
			<div class="given"><Markdown text={reply.answer} /></div>
		{/if}
		{#if reply.confidence}<ConfidenceRail value={reply.confidence} readonly label="How sure you were" />{/if}
		{#if reply.thinking}<Thinking value={reply.thinking} readonly />{/if}
	</div>
{:else}
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<form
		class="card open dx-pane"
		aria-label="Question from the agent"
		onkeydown={key}
		onsubmit={(e) => {
			e.preventDefault();
			void submit();
		}}
	>
		<p class="dx-label">{HEAD[widget.kind]}</p>
		<div class="prompt"><Markdown text={widget.prompt} /></div>
		{#if widget.kind === 'choice'}
			<div class="choices" role="radiogroup" aria-label="Choices">
				{#each widget.choices as c, i (i)}
					<button type="button" role="radio" aria-checked={answer === c} class:picked={answer === c} onclick={() => (answer = c)}>
						<kbd>{i + 1}</kbd>
						<Markdown text={c} inline />
					</button>
				{/each}
			</div>
		{:else}
			<textarea class="dx-textarea" bind:value={answer} rows={widget.kind === 'explainBack' ? 4 : 2} placeholder={HOLDER[widget.kind]} aria-label={HEAD[widget.kind]}></textarea>
		{/if}
		{#if widget.askConfidence}<ConfidenceRail bind:value={confidence} keys={false} />{/if}
		{#if widget.askThinking}<Thinking bind:value={thinking} />{/if}
		{#if error}
			<div class="dx-error" role="alert"><span>Didn’t send: {error}</span><button type="submit" class="dx-link">Try again</button></div>
		{/if}
		<div class="actions">
			<span class="dx-hint">{widget.askConfidence && confidence === null && answer ? 'Say how sure you are, then answer.' : 'Ctrl Enter answers'}</span>
			<Button variant="secondary" type="submit" disabled={!ready} {busy}>Answer</Button>
		</div>
	</form>
{/if}

<style>
	.card {
		display: grid;
		gap: 12px;
		padding: 14px;
		margin-block: 6px;
	}
	.open {
		border-color: color-mix(in oklch, var(--dx-accent) 45%, var(--dx-line-2));
	}
	.answered {
		background: var(--dx-sunk);
	}
	.prompt {
		font-size: 14.5px;
	}
	.choices {
		display: grid;
		gap: 4px;
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.choices button,
	.choices li {
		display: flex;
		align-items: center;
		gap: 10px;
		min-block-size: var(--dx-tap);
		padding: 6px 10px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-sunk);
		text-align: start;
		font-size: 14px;
	}
	.choices button {
		cursor: pointer;
	}
	.choices button:hover {
		border-color: var(--dx-line-3);
	}
	.choices .picked {
		border-color: var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 12%, var(--dx-sunk));
	}
	.choices li {
		color: var(--dx-ink-3);
	}
	.choices li.picked {
		color: var(--dx-ink);
	}
	.choices li :global(svg) {
		margin-inline-start: auto;
		color: var(--dx-accent-ink);
	}
	.letter {
		inline-size: 1.2em;
	}
	.given {
		padding: 8px 10px;
		border: 1px solid var(--dx-line);
		background: var(--dx-pane-solid);
	}
	.actions {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}
</style>
