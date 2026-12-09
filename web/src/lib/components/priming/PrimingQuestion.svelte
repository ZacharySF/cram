<script lang="ts">
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import CircleX from '@lucide/svelte/icons/circle-x';
	import CircleDashed from '@lucide/svelte/icons/circle-dashed';
	import CircleHelp from '@lucide/svelte/icons/circle-help';
	import Flag from '@lucide/svelte/icons/flag';
	import Button from '#lib/dx/Button.svelte';
	import { dissolve } from '#lib/dx/dither.ts';
	import Markdown from '#lib/components/Markdown.svelte';
	import SureSlider from '#lib/components/study/SureSlider.svelte';
	import type { PrimingAnswer, PrimingFeedback, PrimingQuestion } from '#lib/api/bindings.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/**
	 * One priming question on two slides. Slide 1: the question alone, Flag at the top right; pick (1–4) or type a
	 * number, Enter answers; side by side under it, "Not sure" (N: seen it, can't answer it) and "I haven't learned
	 * this yet" (0) are real answers, as big as the rest. Slide 2 (once the session holds its `feedback`): right or
	 * wrong, the answer and why, and in the same section "How confident were you?" on 1–10 (keys 1–9, 0; not after Not
	 * sure or not learned) and an optional note on what they knew and didn't (the tutor reads it; while typing in it
	 * digits and Enter are text, Ctrl/Cmd Enter goes on, Esc leaves it), then Next (Enter) makes the answer count. Flag
	 * works on both slides: the question stays on screen marked Flagged (`flagged`) until Next. Keyed by question id,
	 * so every question starts fresh.
	 */
	let {
		question: q,
		feedback,
		flagged = false,
		busy,
		onanswer,
		onconfidence,
		onflag,
		onnext
	}: {
		question: PrimingQuestion;
		feedback: PrimingFeedback | null;
		flagged?: boolean;
		busy: 'answer' | 'confidence' | 'flag' | null;
		onanswer: (a: PrimingAnswer) => void;
		onconfidence: (sure: number | null, note: string) => void;
		onflag: (q: PrimingQuestion) => void;
		/** After flagging: on to whatever the session asks next. */
		onnext: () => void;
	} = $props();

	let pick = $state<number | null>(null);
	let response = $state('');
	let sure = $state<number | null>(null);
	let note = $state('');
	let noting = $state(false);
	let field = $state<HTMLInputElement>();
	let root = $state<HTMLElement>();
	const shownAt = Date.now();

	const choice = $derived(q.kind === 'mcq' || q.kind === 'trueFalse');
	const ready = $derived(choice ? pick !== null : response.trim() !== '');
	const slide = $derived(flagged ? 'flagged' : feedback ? 'feedback' : 'ask');
	/** A response or key as the learner saw it: the choice for mcq/true-false, else the number. */
	const shown = (raw: string) => (choice ? (q.choices[Number(raw)] ?? raw) : raw);
	/** Slide 2 asks how confident only after a real answer: "Not sure" and "not learned yet" already say it. */
	const rated = $derived(!!feedback && !feedback.dontKnow && !feedback.notSure);
	const noteAsk = $derived(
		feedback?.notSure
			? { label: 'What part were you unsure about?', holder: 'e.g. I remembered the formula but not which way round it goes' }
			: feedback?.dontKnow
				? { label: 'What have you seen of this?', holder: 'e.g. I’ve heard the name but never worked one out' }
				: { label: 'What did you know, and what didn’t you?', holder: 'e.g. I knew the quotient rule but mixed up the order of the terms' }
	);

	$effect(() => {
		if (field && slide === 'ask' && matchMedia('(pointer: fine)').matches) field.focus();
	});

	function submit() {
		if (!ready || busy) return;
		onanswer({ questionId: q.id, response: choice ? String(pick) : response.trim(), dontKnow: false, elapsedMs: Date.now() - shownAt });
	}
	function notYet() {
		if (busy) return;
		onanswer({ questionId: q.id, response: '', dontKnow: true, elapsedMs: Date.now() - shownAt });
	}
	function notSure() {
		if (busy) return;
		onanswer({ questionId: q.id, response: '', dontKnow: false, notSure: true, elapsedMs: Date.now() - shownAt });
	}
	function next() {
		if (busy) return;
		if (slide === 'flagged') onnext();
		else if (slide === 'feedback') onconfidence(rated ? sure : null, note.trim());
	}

	/** The note's own keys: Enter is a new line (the window's Enter skips text fields), Ctrl/Cmd Enter goes on. */
	function noteKey(e: KeyboardEvent) {
		if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
			e.preventDefault();
			next();
		} else if (e.key === 'Escape') {
			e.preventDefault();
			(e.currentTarget as HTMLElement).blur();
		}
	}

	function key(e: KeyboardEvent) {
		if (ui.palette || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || e.repeat) return;
		const t = e.target as HTMLElement;
		// an open sheet or dialog keeps its own keys
		if (t.closest('[role="dialog"]')) return;
		const typing = t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable;
		if (e.key === 'Enter') {
			// Enter answers (or goes on) from anywhere in the question: a picked choice, the slider, the number field;
			// other controls on the page, Flag and "I haven't learned this yet" keep their own Enter
			const here = t === document.body || (!!root?.contains(t) && !t.closest('.notyet, .flag'));
			if (!here || (typing && t !== field)) return;
			e.preventDefault();
			if (slide === 'ask') submit();
			else next();
			return;
		}
		if (!typing && slide === 'ask' && (e.key === 'n' || e.key === 'N')) {
			e.preventDefault();
			notSure();
			return;
		}
		if (typing || !/^[0-9]$/.test(e.key)) return;
		const n = Number(e.key);
		if (slide === 'feedback' && rated) {
			e.preventDefault();
			sure = n === 0 ? 10 : n;
		} else if (slide === 'ask' && n === 0) {
			e.preventDefault();
			notYet();
		} else if (slide === 'ask' && choice && n >= 1 && n <= Math.min(4, q.choices.length)) {
			e.preventDefault();
			pick = n - 1;
		}
	}
</script>

<svelte:window onkeydown={key} />

<article class="q" bind:this={root} in:dissolve={{ duration: 200 }} aria-busy={!!busy || undefined}>
	<header class="top">
		<p class="dx-label about">From <span class="unit">{q.unitTitle}</span></p>
		<button
			type="button"
			class="flag"
			class:flagged
			aria-pressed={flagged}
			disabled={flagged || !!busy}
			title={flagged ? 'Flagged: it won’t count or be asked again' : 'Flag this question as wrong or unclear'}
			onclick={() => onflag(q)}
		>
			<Flag size={14} aria-hidden="true" fill={flagged ? 'currentColor' : 'none'} />
			<span>{busy === 'flag' ? 'Flagging…' : flagged ? 'Flagged' : 'Flag'}</span>
		</button>
	</header>

	{#if slide === 'ask'}
		<div class="prompt"><Markdown text={q.prompt} /></div>

		{#if choice}
			<div class="choices" role="radiogroup" aria-label="Pick one">
				{#each q.choices.slice(0, 4) as c, i (i)}
					<button type="button" role="radio" aria-checked={pick === i} class:on={pick === i} disabled={!!busy} onclick={() => (pick = i)}>
						<kbd>{i + 1}</kbd>
						<span class="text"><Markdown text={c} inline /></span>
					</button>
				{/each}
			</div>
		{:else}
			<input
				bind:this={field}
				class="dx-input big num"
				bind:value={response}
				inputmode="decimal"
				placeholder="A number"
				aria-label="Your answer"
				autocomplete="off"
				disabled={!!busy}
			/>
		{/if}

		<div class="row">
			<Button variant="primary" size="lg" busy={busy === 'answer'} disabled={!ready || !!busy} onclick={submit}>Answer <kbd class="k">Enter</kbd></Button>
			<span class="dx-hint keys">{choice ? '1–4 choose · ' : ''}Enter answer</span>
		</div>

		<div class="skips">
			<button type="button" class="notyet" disabled={!!busy} onclick={notSure}>
				<kbd>N</kbd>
				<span>Not sure</span>
			</button>
			<button type="button" class="notyet" disabled={!!busy} onclick={notYet}>
				<kbd>0</kbd>
				<span>I haven’t learned this yet</span>
			</button>
		</div>
	{:else}
		<div class="yours" in:dissolve={{ duration: 160 }}>
			<div class="small"><Markdown text={q.prompt} /></div>
			{#if feedback}
				<div class="mine">
					<span class="dx-label">Your answer</span>
					{#if feedback.dontKnow}
						<span>Not learned yet</span>
					{:else if feedback.notSure}
						<span>Not sure</span>
					{:else}
						{#if choice}<kbd>{Number(feedback.response) + 1}</kbd>{/if}
						<span class="text"><Markdown text={shown(feedback.response)} inline /></span>
					{/if}
				</div>
			{/if}
		</div>

		{#if slide === 'flagged'}
			<section class="after quiet" in:dissolve={{ duration: 160 }}>
				<p class="verdict"><span class="mark"><Flag size={20} aria-hidden="true" fill="currentColor" />Flagged</span></p>
				<p class="why">This question won’t count, and it won’t be asked again. If its unit runs out of questions, new ones are written.</p>
			</section>
		{:else if feedback}
			<section class="after" class:wrong={!feedback.correct} class:quiet={!rated} in:dissolve={{ duration: 160 }}>
				<div class="verdict">
					{#if feedback.dontKnow}
						<span class="mark"><CircleDashed size={26} aria-hidden="true" />Not learned yet</span>
					{:else if feedback.notSure}
						<span class="mark"><CircleHelp size={26} aria-hidden="true" />Not sure</span>
					{:else if feedback.correct}
						<span class="mark"><CircleCheck size={26} aria-hidden="true" />Right</span>
					{:else}
						<span class="mark"><CircleX size={26} aria-hidden="true" />Not quite</span>
					{/if}
					<span class="answer">The answer is <span class="text"><Markdown text={shown(feedback.answer)} inline /></span></span>
				</div>
				{#if feedback.explanation.trim()}
					<div class="why"><Markdown text={feedback.explanation} /></div>
				{/if}
				<hr />
				{#if rated}
					<SureSlider bind:value={sure} keys disabled={!!busy} />
				{/if}
				<label class="note">
					<span class="dx-label">{noteAsk.label}</span>
					<textarea
						class="dx-textarea"
						bind:value={note}
						rows="3"
						maxlength="2000"
						placeholder={noteAsk.holder}
						disabled={!!busy}
						onkeydown={noteKey}
						onfocus={() => (noting = true)}
						onblur={() => (noting = false)}
					></textarea>
				</label>
			</section>
		{/if}

		<div class="row">
			<Button variant="primary" size="lg" busy={busy === 'confidence'} disabled={!!busy} onclick={next}>Next <kbd class="k">{noting ? 'Ctrl Enter' : 'Enter'}</kbd></Button>
			{#if slide === 'feedback' && noting}
				<span class="dx-hint keys">Enter new line · Ctrl Enter next · Esc done</span>
			{:else if slide === 'feedback' && rated}
				<span class="dx-hint keys">1–0 how confident · Enter next</span>
			{/if}
		</div>
	{/if}
</article>

<style>
	.q {
		display: grid;
		gap: 22px;
		min-inline-size: 0;
	}
	.top {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.about {
		flex: 1;
		min-inline-size: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.unit {
		color: var(--dx-ink-2);
	}
	.flag {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		flex: none;
		block-size: 34px;
		padding: 0 14px 0 12px;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		background: var(--dx-sunk);
		color: var(--dx-ink-2);
		font: 500 14px / 1 var(--dx-sans);
		white-space: nowrap;
		cursor: pointer;
		transition:
			border-color 140ms var(--dx-ease),
			color 140ms var(--dx-ease);
	}
	.flag:hover:not(:disabled) {
		border-color: var(--dx-line-3);
		color: var(--dx-ink);
	}
	.flag:disabled {
		cursor: default;
	}
	.flag.flagged {
		border-color: color-mix(in oklch, var(--dx-accent) 60%, transparent);
		background: color-mix(in oklch, var(--dx-accent) 16%, var(--dx-sunk));
		color: var(--dx-accent-ink);
	}
	/* long prompts and maths wrap, or scroll inside their own box; nothing is clipped at the column's edge */
	.prompt,
	.small,
	.why,
	.text {
		min-inline-size: 0;
		max-inline-size: 100%;
		overflow-wrap: anywhere;
	}
	.prompt,
	.small,
	.why {
		overflow-x: auto;
		overflow-y: hidden;
	}
	.prompt :global(.katex-display),
	.small :global(.katex-display),
	.why :global(.katex-display) {
		overflow-x: auto;
		overflow-y: hidden;
	}
	.prompt {
		font-size: clamp(26px, 2.8vw, 38px);
		line-height: 1.3;
		letter-spacing: -0.01em;
		color: var(--dx-ink);
	}
	.prompt :global(p) {
		margin: 0;
	}
	.prompt :global(p + p) {
		margin-block-start: 0.5em;
	}
	.choices {
		display: grid;
		gap: 8px;
	}
	.choices button {
		display: flex;
		align-items: center;
		gap: 16px;
		min-inline-size: 0;
		min-block-size: 68px;
		padding: 12px 20px;
		border: 1px solid var(--dx-line-2);
		border-radius: 10px;
		background: var(--dx-sunk);
		text-align: start;
		font-size: clamp(18px, 1.7vw, 22px);
		line-height: 1.35;
		color: var(--dx-ink);
		cursor: pointer;
		transition: border-color 140ms var(--dx-ease);
	}
	.choices button > .text {
		flex: 1;
		overflow-x: auto;
		overflow-y: hidden;
	}
	.choices button:hover:not(:disabled) {
		border-color: var(--dx-line-3);
	}
	.choices button.on {
		border-color: var(--dx-ink);
		background: color-mix(in oklch, var(--dx-ink) 8%, var(--dx-sunk));
	}
	.choices button:disabled {
		cursor: default;
	}
	.choices kbd {
		flex: none;
		font-size: 13px;
	}
	/* a number: one big field across the column */
	.big {
		inline-size: 100%;
		min-block-size: 76px;
		padding-inline: 22px;
		font-size: clamp(26px, 2.6vw, 34px);
		text-align: center;
		border-radius: 10px;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px 16px;
	}
	.keys {
		font-size: 14px;
	}
	.k {
		margin-inline-start: 6px;
		border-color: color-mix(in oklch, currentColor 35%, transparent);
		color: inherit;
		opacity: 0.75;
	}
	/* "Not sure" and "I haven't learned this yet": side by side, the same size */
	.skips {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 10px;
	}
	.notyet {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 14px;
		min-inline-size: 0;
		min-block-size: 64px;
		padding: 12px 20px;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		background: var(--dx-pane-solid);
		font: 500 clamp(17px, 1.5vw, 19px) / 1.25 var(--dx-sans);
		color: var(--dx-ink);
		text-align: center;
		cursor: pointer;
		transition: border-color 140ms var(--dx-ease);
	}
	.notyet:hover:not(:disabled) {
		border-color: var(--dx-ink-3);
	}
	.notyet:disabled {
		opacity: 0.55;
		cursor: default;
	}
	.yours {
		display: grid;
		gap: 12px;
		min-inline-size: 0;
	}
	.small {
		font-size: clamp(18px, 1.6vw, 21px);
		line-height: 1.45;
		color: var(--dx-ink-2);
	}
	.small :global(p) {
		margin: 0;
	}
	.mine {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px;
		min-inline-size: 0;
		font-size: 18px;
	}
	.after {
		--tone: var(--dx-accent-ink);
		display: grid;
		gap: 18px;
		min-inline-size: 0;
		padding: clamp(18px, 2.4vw, 28px) clamp(16px, 2.6vw, 30px);
		border: 1px solid var(--dx-line-2);
		border-inline-start: 3px solid var(--tone);
		border-radius: 10px;
		background: var(--dx-pane-solid);
	}
	.after.wrong {
		--tone: var(--dx-a2);
	}
	.after.quiet {
		--tone: var(--dx-ink-3);
	}
	.verdict {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px 18px;
		min-inline-size: 0;
	}
	.mark {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		color: var(--tone);
		font: 600 clamp(24px, 2.2vw, 28px) / 1 var(--dx-sans);
	}
	.answer {
		display: inline-flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		min-inline-size: 0;
		max-inline-size: 100%;
		color: var(--dx-ink-2);
		font-size: clamp(18px, 1.6vw, 21px);
		line-height: 1.35;
	}
	.why {
		color: var(--dx-ink-2);
		font-size: clamp(16px, 1.4vw, 18px);
		line-height: 1.55;
	}
	.why :global(p) {
		margin: 0;
	}
	hr {
		margin: 2px 0;
		border: 0;
		border-block-start: 1px solid var(--dx-line);
	}
	.note {
		display: grid;
		gap: 8px;
		min-inline-size: 0;
	}
	/* three lines to start, growing with what's written */
	.note textarea {
		min-block-size: calc(3lh + 18px);
		max-block-size: 320px;
		field-sizing: content;
		resize: none;
		font-size: 16px;
	}
	@media (pointer: coarse) {
		.keys,
		kbd {
			display: none;
		}
	}
	@media (max-width: 760px) {
		.q {
			gap: 18px;
		}
		.prompt {
			font-size: 24px;
		}
		.choices button {
			min-block-size: 58px;
			padding: 10px 14px;
			font-size: 17px;
		}
		.big {
			min-block-size: 64px;
			font-size: 26px;
		}
		.notyet {
			min-block-size: 56px;
			font-size: 16.5px;
		}
	}
</style>
