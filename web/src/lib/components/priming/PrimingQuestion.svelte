<script lang="ts">
	import Button from '#lib/dx/Button.svelte';
	import { dissolve } from '#lib/dx/dither.ts';
	import Markdown from '#lib/components/Markdown.svelte';
	import ConfidenceRail from '#lib/components/study/ConfidenceRail.svelte';
	import type { Confidence, PrimingAnswer, PrimingQuestion } from '#lib/api/bindings.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/**
	 * One priming question: pick (1–4) or type a number, say how sure (G, U, S), Enter answers. "I haven't learned this
	 * yet" (0) is a real answer, as big as the rest. Nothing is marked right or wrong here; the map shows what it means.
	 * Keyed by question id, so every question starts fresh.
	 */
	let { question: q, busy, onanswer }: { question: PrimingQuestion; busy: boolean; onanswer: (a: PrimingAnswer) => void } = $props();

	let pick = $state<number | null>(null);
	let response = $state('');
	let confidence = $state<Confidence | null>(null);
	let field = $state<HTMLInputElement>();
	let root = $state<HTMLElement>();
	const shownAt = Date.now();

	const choice = $derived(q.kind === 'mcq' || q.kind === 'trueFalse');
	const ready = $derived(choice ? pick !== null : response.trim() !== '');

	$effect(() => {
		if (field && matchMedia('(pointer: fine)').matches) field.focus();
	});

	function submit() {
		if (!ready || busy) return;
		onanswer({ questionId: q.id, response: choice ? String(pick) : response.trim(), confidence, dontKnow: false, elapsedMs: Date.now() - shownAt });
	}
	function notYet() {
		if (busy) return;
		onanswer({ questionId: q.id, response: '', confidence: null, dontKnow: true, elapsedMs: Date.now() - shownAt });
	}

	const SURE: Record<string, Confidence> = { g: 'guess', u: 'unsure', s: 'sure' };
	function key(e: KeyboardEvent) {
		if (ui.palette || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
		const t = e.target as HTMLElement;
		// the map's own keys (0 fits it) and the level menu on a unit keep theirs
		if (t.closest('.map, [data-picker], [role="dialog"]')) return;
		const typing = t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable;
		if (e.key === 'Enter') {
			// Enter answers from anywhere in the question (a picked choice, the confidence rail, the number field);
			// other controls on the page, and "I haven't learned this yet", keep their own Enter
			const here = t === document.body || (!!root?.contains(t) && !t.closest('.notyet'));
			if (!here || (typing && t !== field)) return;
			e.preventDefault();
			submit();
			return;
		}
		if (typing) return;
		const n = Number(e.key);
		if (e.key === '0') {
			e.preventDefault();
			notYet();
		} else if (choice && n >= 1 && n <= Math.min(4, q.choices.length)) {
			e.preventDefault();
			pick = n - 1;
		} else if (SURE[e.key.toLowerCase()]) {
			e.preventDefault();
			confidence = SURE[e.key.toLowerCase()];
		}
	}
</script>

<svelte:window onkeydown={key} />

<article class="q" bind:this={root} in:dissolve={{ duration: 200 }} aria-busy={busy || undefined}>
	<p class="dx-label about">From <span class="unit">{q.unitTitle}</span></p>
	<div class="prompt"><Markdown text={q.prompt} /></div>

	{#if choice}
		<div class="choices" role="radiogroup" aria-label="Pick one">
			{#each q.choices.slice(0, 4) as c, i (i)}
				<button type="button" role="radio" aria-checked={pick === i} class:on={pick === i} disabled={busy} onclick={() => (pick = i)}>
					<kbd>{i + 1}</kbd>
					<Markdown text={c} inline />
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
			disabled={busy}
		/>
	{/if}

	<ConfidenceRail bind:value={confidence} keys={false} />

	<div class="row">
		<Button variant="secondary" busy={busy} disabled={!ready || busy} onclick={submit}>Answer <kbd class="k">Enter</kbd></Button>
		<span class="dx-hint keys">{choice ? '1–4 choose · ' : ''}G U S how sure</span>
	</div>

	<button type="button" class="notyet" disabled={busy} onclick={notYet}>
		<kbd>0</kbd>
		<span>I haven’t learned this yet</span>
	</button>
</article>

<style>
	.q {
		display: grid;
		gap: 14px;
	}
	.about {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.unit {
		color: var(--dx-ink-2);
	}
	.prompt {
		font-size: 17px;
		line-height: 1.5;
		color: var(--dx-ink);
	}
	.choices {
		display: grid;
		gap: 6px;
	}
	.choices button {
		display: flex;
		align-items: center;
		gap: 12px;
		min-block-size: 46px;
		padding: 8px 12px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-sunk);
		text-align: start;
		font-size: 15px;
		cursor: pointer;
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
	.big {
		font-size: 18px;
		min-block-size: 46px;
		max-inline-size: 260px;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 14px;
	}
	.k {
		margin-inline-start: 6px;
	}
	.notyet {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 12px;
		min-block-size: 58px;
		margin-block-start: 4px;
		padding: 10px 16px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane-solid);
		font-size: 16px;
		font-weight: 550;
		color: var(--dx-ink);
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
	@media (pointer: coarse) {
		.keys,
		kbd {
			display: none;
		}
	}
</style>
