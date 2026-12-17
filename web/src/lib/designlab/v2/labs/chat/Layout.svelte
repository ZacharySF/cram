<script lang="ts" module>
	export type LayoutV = 'centre' | 'wide' | 'notes' | 'outline' | 'sheet' | 'log' | 'book' | 'split';
</script>

<script lang="ts">
	import Play from '@lucide/svelte/icons/play';
	import Activity from './Activity.svelte';
	import Agent from './Agent.svelte';
	import Bar from './Bar.svelte';
	import Box from './Box.svelte';
	import Btn from './Btn.svelte';
	import Pane from './Pane.svelte';
	import PlanTable from './PlanTable.svelte';
	import You from './You.svelte';
	import { CHAIN_RULE, PLAN, QUESTION, QUIZ, STEPS } from './data.ts';

	/** The dock at full screen (1400 × 900), the chat laid out as `v`; messages drawn as they ship. */
	let { v, lift = false }: { v: LayoutV; lift?: boolean } = $props();

	let picked = $state<number | null>(null);
</script>

{#snippet thread()}
	<Agent>
		<p>Here’s the plan to the final, heaviest first:</p>
		<PlanTable v="hair" />
		<p>The diagnostic quiz is today’s first step. Its results tell us which limits topics in week 1 you can skip.</p>
	</Agent>
	<You text="load up the quiz for me so i can take it" />
	<Activity />
	<Agent><p>It’s ready: {QUIZ.count} questions on limits, about {QUIZ.minutes} minutes. Start whenever you like; I’ll go through your misses after.</p></Agent>
{/snippet}

{#snippet quizCard()}
	<article class="quiz">
		<p class="k">Quiz · ready</p>
		<p class="qt">{QUIZ.title}</p>
		<p class="qs">{QUIZ.count} questions · ~{QUIZ.minutes} min</p>
		<Btn kind="primary" small><Play /> Start</Btn>
	</article>
{/snippet}

<Pane {lift} raw box={false} wash={v !== 'sheet' && v !== 'book'}>
	{#snippet head()}<Bar full />{/snippet}
	<div class="lay {v}">
		{#if v === 'log'}
			<div class="log mono">
				{#each STEPS as s (s.what)}<p class="row dim"><time>{s.at}</time><b>guide</b><span>{s.what}</span></p>{/each}
				<div class="row"><time>11:04</time><b class="g">guide</b>
					<div class="cell">
						<p>Here’s the plan to the final, heaviest first:</p>
						<PlanTable v="compact" />
						<p>The diagnostic quiz is today’s first step.</p>
					</div>
				</div>
				<p class="row"><time>11:06</time><b class="y">you</b><span>load up the quiz for me so i can take it</span></p>
				<p class="row"><time>11:06</time><b class="g">guide</b><span>It’s ready: {QUIZ.count} questions on limits, about {QUIZ.minutes} minutes.</span></p>
				<p class="row prompt"><time></time><b class="y">you</b><span>Ask the guide…<i></i></span></p>
			</div>
		{:else if v === 'split'}
			<div class="chat">
				<div class="msgs">{@render thread()}</div>
				<Box />
			</div>
			<section class="page">
				<header><span class="k">Quiz</span><span class="qt">{QUIZ.title}</span><span class="k">1 of {QUIZ.count}</span></header>
				<p class="prompt">{QUESTION.prompt}</p>
				<div class="choices">
					{#each QUESTION.choices as c, i (c)}
						<button type="button" class:on={picked === i} onclick={() => (picked = i)}><kbd>{i + 1}</kbd>{c}</button>
					{/each}
				</div>
			</section>
		{:else}
			<div class="main">
				{#if v === 'book'}<p class="running"><span>MATH 151 · Questions</span><span>Dec 16</span></p>{/if}
				<div class="msgs">{@render thread()}</div>
				{#if v === 'book'}<p class="folio">14</p>{/if}
				<Box wide />
			</div>
			{#if v === 'notes'}
				<aside class="side">
					<p class="k">In this chat</p>
					{@render quizCard()}
					<article>
						<p class="k">Plan to the final</p>
						{#each PLAN.rows as r (r[0])}<p class="mini"><span>{r[0]}</span>{r[1]}</p>{/each}
					</article>
					<article>
						<p class="k">Chain rule</p>
						<!-- eslint-disable-next-line svelte/no-at-html-tags -->
						<div class="tex">{@html CHAIN_RULE}</div>
					</article>
				</aside>
			{:else if v === 'outline'}
				<nav class="side outline">
					<p class="k">In this chat</p>
					<p>What’s left before the final</p>
					<p>Your weak spots</p>
					<p>Plan to the final</p>
					<p class="on">Diagnostic quiz</p>
				</nav>
			{/if}
		{/if}
	</div>
</Pane>

<style>
	.lay {
		block-size: 100%;
		display: grid;
		font-size: 16px;
		line-height: 1.6;
	}
	.main,
	.chat {
		display: grid;
		grid-template-rows: minmax(0, 1fr) auto;
		gap: 12px;
		min-block-size: 0;
		padding: 0 0 14px;
	}
	.msgs {
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		gap: 20px;
		min-block-size: 0;
		overflow: hidden;
	}
	.k {
		font: 11px/1.4 var(--dx-mono);
		color: var(--dx-ink-3);
	}

	/* centred and wide: one column in the middle */
	.centre,
	.wide {
		grid-template-columns: minmax(0, 760px);
		justify-content: center;
	}
	.wide {
		grid-template-columns: minmax(0, 1120px);
	}

	/* notes beside: the column and, to its right, what the chat made */
	.notes {
		grid-template-columns: minmax(0, 720px) 300px;
		justify-content: center;
		gap: 44px;
	}
	.side {
		display: grid;
		align-content: start;
		gap: 10px;
		padding-block-start: 24px;
	}
	.side article {
		display: grid;
		gap: 4px;
		padding: 10px 12px;
		background: var(--dx-pane-2);
		border: 1px solid var(--dx-line);
	}
	.quiz {
		border-color: color-mix(in oklch, var(--dx-accent) 45%, var(--dx-line-2)) !important;
		justify-items: start;
	}
	.qt {
		font-weight: 600;
		font-size: 15px;
	}
	.qs {
		font-size: 13px;
		color: var(--dx-ink-3);
		margin-block-end: 6px !important;
	}
	.mini {
		display: flex;
		gap: 10px;
		font-size: 13px;
		line-height: 1.4;
		color: var(--dx-ink-2);
	}
	.mini span {
		flex: none;
		inline-size: 88px;
		font: 11.5px/1.6 var(--dx-mono);
		color: var(--dx-accent-ink);
	}
	.tex :global(.katex-display) {
		margin: 4px 0;
		font-size: 0.8em;
	}

	/* left column and an outline of the chat at the right */
	.outline {
		grid-template-columns: minmax(0, 760px) 1fr 220px;
		padding-inline: 56px 28px;
	}
	.outline .main {
		grid-column: 1;
	}
	nav.side {
		grid-column: 3;
		gap: 2px;
		font-size: 13px;
		color: var(--dx-ink-3);
		border-inline-start: 1px solid var(--dx-line);
		padding-inline-start: 14px;
	}
	nav.side p {
		padding-block: 3px;
	}
	nav.side .on {
		color: var(--dx-ink);
		box-shadow: -15px 0 0 -13px var(--dx-accent);
	}

	/* a framed sheet on the sky */
	.sheet {
		grid-template-columns: minmax(0, 840px);
		justify-content: center;
		padding-block-start: 20px;
	}
	.sheet .main {
		padding: 0 40px 18px;
		background: color-mix(in oklch, var(--dx-pane-solid) 94%, transparent);
		border: 1px solid var(--dx-line-2);
		border-block-end: 0;
	}

	/* a log: mono, full width, a time and a name on every line */
	.log {
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		gap: 10px;
		padding: 0 40px 18px;
		overflow: hidden;
	}
	.mono {
		font: 13px/1.6 var(--dx-mono);
	}
	.row {
		display: grid;
		grid-template-columns: 60px 64px minmax(0, 860px);
		gap: 0;
	}
	.row time {
		color: var(--dx-ink-3);
	}
	.row b {
		font-weight: 500;
		color: var(--dx-ink-3);
	}
	.row .g {
		color: var(--dx-a3);
	}
	.row .y {
		color: var(--dx-chat-ink);
	}
	.dim span {
		color: var(--dx-ink-3);
	}
	.cell {
		display: grid;
		gap: 8px;
	}
	.cell :global(table) {
		font-family: var(--dx-mono);
	}
	.prompt span {
		color: var(--dx-ink-3);
	}
	.prompt i {
		display: inline-block;
		inline-size: 8px;
		block-size: 15px;
		margin-inline-start: 6px;
		vertical-align: -2px;
		background: var(--dx-chat);
		animation: blink 1s steps(2) infinite;
	}
	@keyframes blink {
		50% {
			opacity: 0;
		}
	}

	/* a book page: paper pane, running head, page number */
	.book {
		grid-template-columns: minmax(0, 780px);
		justify-content: center;
		padding-block-start: 22px;
	}
	.book .main {
		padding: 22px 64px 20px;
		background: var(--dx-pane-2);
		border: 1px solid var(--dx-line-2);
		border-block-end: 0;
		font-size: 16.5px;
		line-height: 1.7;
	}
	.running {
		display: flex;
		justify-content: space-between;
		padding-block-end: 10px;
		border-block-end: 1px solid var(--dx-line);
		font: 12px/1 var(--dx-pixel);
		color: var(--dx-ink-3);
	}
	.folio {
		text-align: center;
		font: 12px/1 var(--dx-pixel);
		color: var(--dx-ink-3);
	}

	/* the chat beside the thing it is about */
	.split {
		grid-template-columns: 560px minmax(0, 1fr);
	}
	.split .chat {
		padding: 0 24px 14px;
		border-inline-end: 1px solid var(--dx-line-2);
	}
	.page {
		display: grid;
		align-content: start;
		gap: 18px;
		padding: 28px 56px;
		background: color-mix(in oklch, var(--dx-pane-solid) 80%, transparent);
	}
	.page header {
		display: flex;
		align-items: baseline;
		gap: 14px;
	}
	.page header .qt {
		flex: 1;
		font: 22px/1.2 var(--dx-pixel);
	}
	.page .prompt {
		font-size: 19px;
	}
	.choices {
		display: grid;
		gap: 8px;
		max-inline-size: 560px;
	}
	.choices button {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px 12px;
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		color: var(--dx-ink);
		font-size: 16px;
		text-align: start;
		cursor: pointer;
	}
	.choices button.on {
		border-color: var(--dx-accent);
	}
	kbd {
		font: 11px/18px var(--dx-mono);
		min-inline-size: 20px;
		text-align: center;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r-sm);
		color: var(--dx-ink-2);
	}
</style>
