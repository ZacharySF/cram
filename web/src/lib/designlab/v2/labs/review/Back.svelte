<script lang="ts">
	import Markdown from '#lib/components/Markdown.svelte';
	import ChoiceList from '#lib/components/study/ChoiceList.svelte';
	import type { Card } from '#lib/api/bindings.ts';
	import { clozeShow } from '#lib/model.ts';
	import type { Choices } from '#lib/components/study/choices.ts';
	import { sentences } from './mc.ts';
	import type { BackStyle } from './spec.ts';

	/**
	 * The card turned over, with its real answer and Why, in one of the styles asked about. `today` is the Review page's
	 * back as it is. The styles about choices (`marked`, `versus`) fall back to today's on a card without them, except
	 * that `versus` sets what you typed beside the worked answer. `split` lays it out as two columns: what was asked
	 * and the choices marked on the left, the answer and Why on the right.
	 */
	let {
		card,
		mc,
		right,
		picked,
		response,
		style,
		split = false
	}: { card: Card; mc: Choices | null; right: number | null; picked: number | null; response: string; style: BackStyle; split?: boolean } = $props();

	const letter = (i: number) => String.fromCharCode(65 + i);
	/** the answer without its letter, when the choice it names is known */
	const answer = $derived(mc && right !== null ? mc.choices[right] : card.back);
	const why = $derived(card.explanation);
	const typedVs = $derived(style === 'versus' && !mc && !!response.trim());
	const kind = $derived<BackStyle>((style === 'marked' || style === 'versus') && !mc && !typedVs ? 'today' : style);
</script>

{#snippet asked()}
	{#if card.kind === 'cloze'}
		<div class="question"><Markdown text={clozeShow(card.front)} /></div>
	{:else if mc && kind !== 'today'}
		<div class="asked"><Markdown text={mc.prompt} /></div>
	{:else}
		<div class="asked"><Markdown text={card.front} /></div>
	{/if}
{/snippet}

{#snippet yours()}
	{#if response.trim() && !typedVs}<div class="yours"><span class="dx-label">You wrote</span><Markdown text={response} /></div>{/if}
{/snippet}

{#snippet whyBlock()}
	{#if why}<div class="why"><span class="dx-label">Why</span><Markdown text={why} /></div>{/if}
	{#if card.hint}<div class="why"><span class="dx-label">Remember it by</span><Markdown text={card.hint} /></div>{/if}
{/snippet}

{#snippet marked()}
	{#if mc}<div class="marked"><ChoiceList choices={mc.choices} {picked} {right} revealed /></div>{/if}
{/snippet}

{#if split}
	<div class="split">
		<div class="col">
			{#if mc}<div class="asked"><Markdown text={mc.prompt} /></div>{@render marked()}{:else}{@render asked()}{@render yours()}{/if}
		</div>
		<div class="col right">
			{#if card.kind !== 'cloze'}<div class="answertext"><Markdown text={answer} /></div>{/if}
			{@render whyBlock()}
		</div>
	</div>
{:else if kind === 'today'}
	{@render asked()}
	{@render yours()}
	{#if card.back && card.kind !== 'cloze'}<div class="answertext"><Markdown text={card.back} /></div>{/if}
	{@render whyBlock()}
{:else if kind === 'big'}
	{@render asked()}
	{@render yours()}
	{#if card.kind !== 'cloze'}
		<div class="hero">
			{#if mc && right !== null}<span class="letter dx-pixel">{letter(right)}</span>{/if}
			<div class="answertext large"><Markdown text={answer} /></div>
		</div>
	{/if}
	{#if why || card.hint}
		<details class="fold">
			<summary class="dx-label">Why</summary>
			{#if why}<div class="why"><Markdown text={why} /></div>{/if}
			{#if card.hint}<div class="why"><span class="dx-label">Remember it by</span><Markdown text={card.hint} /></div>{/if}
		</details>
	{/if}
{:else if kind === 'marked'}
	{@render asked()}
	{@render marked()}
	{@render whyBlock()}
{:else if kind === 'versus'}
	{@render asked()}
	<div class="vs">
		{#if mc}
			{@const wrong = picked !== null && picked !== right}
			<div class="side" class:wrong class:ok={!wrong && picked !== null}>
				<span class="dx-label">Your pick{picked === null ? '' : ` · ${letter(picked)}`}</span>
				{#if picked === null}<p class="none">You didn’t pick one</p>{:else}<Markdown text={mc.choices[picked]} />{/if}
			</div>
			<div class="side ok">
				<span class="dx-label">Right answer{right === null ? '' : ` · ${letter(right)}`}</span>
				<Markdown text={answer} />
			</div>
		{:else}
			<div class="side mine">
				<span class="dx-label">You wrote</span>
				<Markdown text={response} />
			</div>
			<div class="side ok">
				<span class="dx-label">Worked answer</span>
				<Markdown text={card.back} />
			</div>
		{/if}
	</div>
	{@render whyBlock()}
{:else if kind === 'margin'}
	<div class="margin">
		<div class="main">
			{@render asked()}
			{@render yours()}
			{#if card.kind !== 'cloze'}<div class="answertext"><Markdown text={card.back} /></div>{/if}
		</div>
		{#if why || card.hint}
			<aside class="note">
				{#if why}<span class="dx-label">Why</span><Markdown text={why} />{/if}
				{#if card.hint}<span class="dx-label">Remember it by</span><Markdown text={card.hint} />{/if}
			</aside>
		{/if}
	</div>
{:else}
	{@render asked()}
	{@render yours()}
	{#if card.kind !== 'cloze'}<div class="answertext"><Markdown text={card.back} /></div>{/if}
	{#if why}
		<ol class="steps">
			{#each sentences(why) as s, i (i)}<li><span class="n dx-pixel">{i + 1}</span><Markdown text={s} /></li>{/each}
		</ol>
	{/if}
	{#if card.hint}<div class="why"><span class="dx-label">Remember it by</span><Markdown text={card.hint} /></div>{/if}
{/if}

<style>
	.question {
		font-size: var(--rc-q);
		line-height: 1.25;
		letter-spacing: -0.01em;
	}
	.asked {
		padding-block-end: 20px;
		border-block-end: 1px solid var(--dx-line-2);
		font-size: var(--rc-asked);
		line-height: 1.45;
		color: var(--dx-ink-3);
	}
	.answertext {
		font-size: var(--rc-a);
		line-height: 1.4;
		color: var(--dx-ink);
	}
	.why,
	.yours {
		display: grid;
		gap: 8px;
		font-size: var(--rc-w);
		line-height: 1.5;
		color: var(--dx-ink-2);
	}
	.yours {
		padding-inline-start: 14px;
		border-inline-start: 1px solid var(--dx-line-3);
		font-style: italic;
	}

	/* the answer big */
	.hero {
		display: flex;
		align-items: center;
		gap: 26px;
	}
	.letter {
		font-size: calc(var(--rc-a) * 3);
		line-height: 0.85;
		color: var(--dx-accent-ink);
	}
	.answertext.large {
		font-size: calc(var(--rc-a) * 1.15);
	}
	.fold summary {
		cursor: pointer;
		list-style: none;
		inline-size: fit-content;
		padding: 6px 10px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r-sm);
	}
	.fold summary::before {
		content: '▸ ';
	}
	.fold[open] summary::before {
		content: '▾ ';
	}
	.fold[open] summary {
		margin-block-end: 14px;
	}

	/* the choices marked */
	.marked :global(.choices) {
		gap: 8px;
	}
	.marked :global(.choices .row) {
		font-size: var(--rc-c);
		line-height: 1.35;
		padding: 12px 16px;
		gap: 16px;
	}

	/* your pick beside the right one */
	.vs {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 16px;
		font-size: var(--rc-c);
		line-height: 1.4;
	}
	.side {
		display: grid;
		align-content: start;
		gap: 10px;
		padding: 16px 18px 18px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
	}
	.side.ok {
		border-color: var(--dx-right);
		background: color-mix(in oklab, var(--dx-right) 14%, var(--dx-sunk));
	}
	.side.ok .dx-label {
		color: var(--dx-right-ink);
	}
	.side.wrong {
		border-style: dashed;
		border-color: var(--dx-wrong);
		background: color-mix(in oklab, var(--dx-wrong) 9%, var(--dx-sunk));
	}
	.side.wrong .dx-label {
		color: var(--dx-wrong-ink);
	}
	.none {
		color: var(--dx-ink-3);
	}

	/* Why as a note in the margin */
	.margin {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 300px;
		gap: 40px;
		align-items: start;
	}
	.main {
		display: grid;
		gap: 26px;
	}
	.note {
		display: grid;
		gap: 8px;
		padding-inline-start: 18px;
		border-inline-start: 2px solid var(--dx-accent);
		font-size: 14.5px;
		line-height: 1.5;
		color: var(--dx-ink-2);
	}

	/* Why in numbered steps */
	.steps {
		display: grid;
		gap: 12px;
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: var(--rc-w);
		line-height: 1.45;
		color: var(--dx-ink-2);
	}
	.steps li {
		display: grid;
		grid-template-columns: 30px minmax(0, 1fr);
		align-items: baseline;
	}
	.n {
		color: var(--dx-accent-ink);
	}

	/* two columns */
	.split {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 48px;
	}
	.col {
		display: grid;
		align-content: start;
		gap: 24px;
	}
	.col.right {
		padding-inline-start: 48px;
		border-inline-start: 1px solid var(--dx-line);
	}
</style>
