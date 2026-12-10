<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import X from '@lucide/svelte/icons/x';
	import LifeBuoy from '@lucide/svelte/icons/life-buoy';
	import Button from '#lib/dx/Button.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import ConfidenceRail from '#lib/components/study/ConfidenceRail.svelte';
	import SureSlider from '#lib/components/study/SureSlider.svelte';
	import Thinking from '#lib/components/study/Thinking.svelte';
	import { api } from '#lib/api/client.ts';
	import { message } from '#lib/api/events.svelte.ts';
	import type { StuckRung, Widget, WidgetChecked, WidgetKind, WidgetReply } from '#lib/api/bindings.ts';

	/**
	 * An agent's inline question (`ask_learner`): always multiple choice, pick one (1–9 while the card has focus);
	 * Predict is a pick before the explanation. Questions stored before that rule (no choices) keep a text box so an
	 * open one can still be answered. When the card asks how sure, Answer first checks the pick: the server grades it
	 * and the feedback step says Right or Not quite, marks their pick and the right choice, shows the tutor's why, and
	 * asks how sure they were (1–10) before Send. Otherwise Answer sends at once and the answered card shows the same
	 * feedback, with any thinking. Answered, it becomes a quiet answered card; the tutor follows up in its next message.
	 * "I'm stuck" (only before the pick is checked) sends no answer but the next
	 * rung of help (`rung`: hint, then the next step, then the solution), with any work so far.
	 */
	let { widget, rung = 'hint' }: { widget: Widget; rung?: StuckRung } = $props();

	const RUNG: Record<StuckRung, { button: string; asked: string }> = {
		hint: { button: 'I’m stuck: hint', asked: 'You asked for a hint' },
		step: { button: 'I’m stuck: next step', asked: 'You asked for the next step' },
		solution: { button: 'I’m stuck: solution', asked: 'You asked for the solution' }
	};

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
	let sure = $state<number | null>(null);
	let thinking = $state('');
	let busy = $state<'answer' | 'stuck' | null>(null);
	let error = $state<string | null>(null);
	let sent = $state<Widget['reply']>(null);
	/** After Answer, when the card asks how sure: the graded feedback (verdict, right choice, why) and the 1–10 slider. */
	let checked = $state<WidgetChecked | null>(null);

	const reply = $derived(widget.reply ?? sent);
	const picks = $derived(widget.choices.length > 0);
	// what the server stored wins; until the answered message arrives, the checked feedback stands in
	const verdict = $derived(widget.reply?.correct ?? checked?.correct ?? null);
	const right = $derived(widget.answer ?? checked?.answer ?? null);
	const why = $derived(widget.explanation ?? checked?.explanation ?? null);
	const ready = $derived(answer.trim().length > 0 && (!checked || sure !== null));

	async function send(r: WidgetReply, what: 'answer' | 'stuck') {
		if (busy) return;
		busy = what;
		error = null;
		try {
			await api.replyWidget(widget.id, r);
			sent = r;
		} catch (e) {
			error = message(e);
		} finally {
			busy = null;
		}
	}

	async function submit() {
		if (!ready || busy) return;
		if (widget.askConfidence && !checked) {
			busy = 'answer';
			error = null;
			try {
				checked = await api.checkWidget(widget.id, { answer: answer.trim() });
			} catch (e) {
				error = message(e);
			} finally {
				busy = null;
			}
			return;
		}
		void send({ answer: answer.trim(), confidence: null, sure: checked ? sure : null, thinking: thinking.trim() }, 'answer');
	}

	function stuck() {
		void send({ answer: answer.trim(), confidence: null, thinking: thinking.trim(), stuck: rung }, 'stuck');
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
		if (checked) return;
		if (picks && n >= 1 && n <= Math.min(9, widget.choices.length) && !e.ctrlKey && !e.altKey) {
			e.preventDefault();
			answer = widget.choices[n - 1];
		}
	}
</script>

{#snippet feedback(pick: string, open: boolean)}
	{#if verdict !== null}
		<p class="verdict" class:right={verdict} class:wrong={!verdict} role="status">
			{#if verdict}<Check size={16} aria-hidden="true" /> Right{:else}<X size={16} aria-hidden="true" /> Not quite{open ? '. The tutor walks through it next.' : ''}{/if}
		</p>
	{:else if open}
		<p class="verdict" role="status">The tutor checks this one next.</p>
	{/if}
	{#if picks}
		<ul class="choices">
			{#each widget.choices as c, i (i)}
				{@const mine = c === pick}
				<li class:picked={mine} class:right={right === i} class:missed={mine && verdict === false}>
					<span class="letter dx-label">{String.fromCharCode(65 + i)}</span>
					<Markdown text={c} inline />
					<span class="tags">
						{#if right === i}<span class="tag dx-label">Right answer</span>{/if}
						{#if mine}<span class="tag dx-label">Your pick</span>{/if}
					</span>
				</li>
			{/each}
		</ul>
	{:else}
		<div class="given"><Markdown text={pick} /></div>
	{/if}
	{#if why}<div class="why"><Markdown text={why} /></div>{/if}
{/snippet}

{#if reply}
	<div class="card answered dx-pane" aria-label="Answered question">
		<p class="dx-label">{HEAD[widget.kind]} · {reply.stuck ? 'stuck' : 'answered'}</p>
		<div class="prompt"><Markdown text={widget.prompt} /></div>
		{#if reply.stuck}
			<p class="asked"><LifeBuoy size={14} aria-hidden="true" /> {RUNG[reply.stuck].asked}</p>
			{#if reply.answer}<div class="given"><Markdown text={reply.answer} /></div>{/if}
		{:else}
			{@render feedback(reply.answer, false)}
		{/if}
		{#if reply.sure}<SureSlider value={reply.sure} disabled label="How sure you were" />
		{:else if reply.confidence}<ConfidenceRail value={reply.confidence} readonly label="How sure you were" />{/if}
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
		{#if checked}
			{@render feedback(answer.trim(), true)}
			<SureSlider bind:value={sure} label="How sure were you?" />
		{:else if picks}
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
		{#if widget.askThinking}<Thinking bind:value={thinking} />{/if}
		{#if error}
			<div class="dx-error" role="alert"><span>Didn’t send: {error}</span><button type="submit" class="dx-link">Try again</button></div>
		{/if}
		<div class="actions">
			<span class="dx-hint">{checked ? (sure === null ? 'Say how sure you were, then send.' : 'Ctrl Enter sends') : picks ? 'Keys 1–' + Math.min(9, widget.choices.length) + ' pick · Ctrl Enter answers' : 'Ctrl Enter answers'}</span>
			<span class="buttons">
				<Button variant="quiet" onclick={stuck} busy={busy === 'stuck'} disabled={busy === 'answer' || !!checked}>
					{#snippet icon()}<LifeBuoy aria-hidden="true" />{/snippet}
					{RUNG[rung].button}
				</Button>
				<Button variant="secondary" type="submit" disabled={!ready || busy === 'stuck'} busy={busy === 'answer'}>{checked ? 'Send' : 'Answer'}</Button>
			</span>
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
		border-color: var(--dx-chat);
		background: color-mix(in oklab, var(--dx-chat) 12%, var(--dx-sunk));
	}
	.choices li {
		color: var(--dx-ink-3);
	}
	.choices li.picked {
		color: var(--dx-ink);
	}
	.tags {
		display: flex;
		gap: 6px;
		margin-inline-start: auto;
	}
	.tag {
		white-space: nowrap;
	}
	.choices li.right {
		color: var(--dx-ink);
		border-color: var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 14%, var(--dx-sunk));
	}
	.choices li.missed {
		border-style: dashed;
		border-color: var(--dx-ink-3);
	}
	.verdict {
		display: flex;
		align-items: center;
		gap: 6px;
		margin: 0;
		padding-inline-start: 10px;
		border-inline-start: 3px solid var(--dx-ink-3);
		color: var(--dx-ink-2);
		font-weight: 600;
	}
	.verdict.right {
		border-color: oklch(0.78 0.15 var(--dx-right-h));
		color: oklch(0.78 0.15 var(--dx-right-h));
	}
	.verdict.wrong {
		border-color: oklch(0.78 0.15 var(--dx-wrong-h));
		color: oklch(0.78 0.15 var(--dx-wrong-h));
	}
	.why {
		padding: 8px 10px;
		border-inline-start: 2px solid var(--dx-line-3);
		font-size: 14px;
		color: var(--dx-ink-2);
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
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}
	.buttons {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 6px;
		margin-inline-start: auto;
	}
	.asked {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 0;
		font-size: 13.5px;
		color: var(--dx-ink-2);
	}
	.asked :global(svg) {
		color: var(--dx-accent-ink);
	}
</style>
