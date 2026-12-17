<script lang="ts" module>
	export type CardV = 'framed' | 'inline' | 'compact' | 'roomy' | 'strip' | 'edge' | 'steps' | 'pinned';
</script>

<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import LifeBuoy from '@lucide/svelte/icons/life-buoy';
	import FastForward from '@lucide/svelte/icons/fast-forward';
	import GitBranch from '@lucide/svelte/icons/git-branch';
	import Box from './Box.svelte';
	import Btn from './Btn.svelte';
	import Pane from './Pane.svelte';
	import { LESSON, QUESTION } from './data.ts';

	/**
	 * A lesson card (left) and a question card (right), each in a side-dock-wide chat, in style `v`. Live: pick a choice
	 * (or 1–4), set how sure, then Check. The order stays: choice, how sure, Check.
	 */
	let { v, lift = false }: { v: CardV; lift?: boolean } = $props();

	let picked = $state<number | null>(null);
	let sure = $state<number | null>(null);
	let checked = $state(false);
	let chose = $state<string | null>(null);
	const ready = $derived(picked !== null && sure !== null);
	const step = $derived(picked === null ? 1 : sure === null ? 2 : 3);
	const zone = $derived(sure === null ? null : sure <= 4 ? 'Guess' : sure <= 7 ? 'Unsure' : 'Sure');
	const LESSON_CHOICES = ['Got it', 'Show me another example', 'Explain it differently', 'Let me try one'];
</script>

{#snippet lesson()}
	<section class="card lesson {v}">
		<header>
			{#if v === 'edge' || v === 'framed' || v === 'pinned' || v === 'roomy'}<span class="px">Lesson</span>{:else}<span class="k">Lesson</span>{/if}
			<span class="k">Step {LESSON.step} of {LESSON.of}</span>
		</header>
		<h4>{LESSON.title}</h4>
		<p class="body">{LESSON.body}</p>
		{#if chose}
			<p class="k chose"><Check size={12} /> You chose: {chose}</p>
		{:else}
			<div class="controls">
				{#each LESSON_CHOICES as c (c)}
					<Btn kind={v === 'compact' || v === 'inline' ? 'quiet' : 'secondary'} small={v === 'compact'} wide={v === 'framed' || v === 'roomy' || v === 'pinned'} onclick={() => (chose = c)}>{c}</Btn>
				{/each}
				<Btn kind="quiet" small={v === 'compact'}><GitBranch /> Why does that work?</Btn>
			</div>
		{/if}
	</section>
{/snippet}

{#snippet rail()}
	{#if v === 'compact'}
		<div class="squares" role="group" aria-label="How sure">
			<span class="k">How sure</span>
			{#each Array.from({ length: 10 }, (_, i) => i + 1) as n (n)}
				<button type="button" class:on={sure !== null && n <= sure} aria-label={`${n}`} onclick={() => (sure = n)}></button>
			{/each}
		</div>
	{:else}
		<div class="sure">
			<p class="k row"><span>How sure are you?</span><span>{sure === null ? '– / 10' : `${sure} / 10 · ${zone}`}</span></p>
			<div class="track">
				{#if sure !== null}<span class="fill" style:inline-size={`${((sure - 1) / 9) * 100}%`}></span>{/if}
				{#each Array.from({ length: 10 }, (_, i) => i + 1) as n (n)}
					<button type="button" class="tick" class:on={sure !== null && n <= sure} class:at={n === sure} style:inset-inline-start={`${((n - 1) / 9) * 100}%`} aria-label={`${n}`} onclick={() => (sure = n)}></button>
				{/each}
			</div>
			<p class="zones k"><span class:on={zone === 'Guess'}>Guess</span><span class:on={zone === 'Unsure'}>Unsure</span><span class:on={zone === 'Sure'}>Sure</span></p>
		</div>
	{/if}
{/snippet}

{#snippet question()}
	<form class="card question {v}" onsubmit={(e) => (e.preventDefault(), ready && (checked = true))}>
		<header>
			{#if v === 'steps'}
				<span class="flow k">
					<span class:on={step === 1}>1 Pick</span>›<span class:on={step === 2}>2 How sure</span>›<span class:on={step === 3}>3 Check</span>
				</span>
			{:else if v === 'edge' || v === 'pinned'}
				<span class="px">Question</span><span class="k">2 of 5</span>
			{:else}
				<span class="k">Pick one</span>
			{/if}
		</header>
		<p class="prompt">{QUESTION.prompt}</p>
		<div class="choices">
			{#each QUESTION.choices as c, i (c)}
				<button type="button" class:on={picked === i} class:right={checked && i === 0} onclick={() => (picked = i)}><kbd>{i + 1}</kbd><span>{c}</span></button>
			{/each}
		</div>
		{@render rail()}
		{#if checked}
			<p class="verdict" class:right={picked === 0}>{picked === 0 ? '✓ Right' : '✕ Not quite'}</p>
		{:else if v === 'strip'}
			<div class="foot">
				<Btn kind="quiet" small><FastForward /> Just tell me</Btn>
				<span class="grow"></span>
				<Btn kind="quiet" small><LifeBuoy /> I’m stuck</Btn>
				<button type="submit" class="go" disabled={!ready}>Check</button>
			</div>
		{:else}
			<div class="actions">
				{#if v !== 'compact'}<span class="k">{picked === null ? 'Pick with 1–4 or a click' : sure === null ? 'Set how sure, then check' : 'Enter checks'}</span>{/if}
				<span class="grow"></span>
				<Btn kind="quiet" small={v === 'compact'}><LifeBuoy /> I’m stuck: hint</Btn>
				<button type="submit" class="go" class:small={v === 'compact'} disabled={!ready}>Check</button>
			</div>
			{#if v !== 'compact'}
				<p class="tell"><Btn small={v !== 'roomy'}><FastForward /> Just tell me</Btn>{#if v === 'framed' || v === 'roomy'}<span class="k">I’ll explain it, then ask one check.</span>{/if}</p>
			{:else}
				<p class="tell"><Btn kind="quiet" small><FastForward /> Just tell me</Btn></p>
			{/if}
		{/if}
	</form>
{/snippet}

<div class="two">
	<div class="half">
		<Pane {lift} bar={false} who="tutor">
			<p>Let’s start with the rule itself.</p>
			{@render lesson()}
		</Pane>
	</div>
	<div class="half">
		<Pane bar={false} who="tutor">
			{#if v === 'pinned'}
				<p>So the inside matters. Try this one:</p>
			{:else}
				<p>Try this one:</p>
				{@render question()}
			{/if}
			{#snippet foot()}
				{#if v === 'pinned'}<div class="dock">{@render question()}<Box who="tutor" /></div>{:else}<Box who="tutor" />{/if}
			{/snippet}
		</Pane>
	</div>
</div>

<style>
	.two {
		display: grid;
		grid-template-columns: 1fr 1fr;
		grid-template-rows: minmax(0, 1fr);
		gap: 16px;
		block-size: 100%;
		background: var(--dx-ground, black);
	}
	.half {
		min-inline-size: 0;
		block-size: 100%;
	}
	.card {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 10px;
		font-size: 14.5px;
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}
	.k {
		font: 11px/1.4 var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.px {
		font: 13px/1.2 var(--dx-pixel);
		color: var(--dx-accent-ink);
	}
	h4 {
		margin: 0;
		font-size: 16px;
		font-weight: 600;
	}
	.body {
		color: var(--dx-ink-2);
	}
	.controls {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.chose {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.prompt {
		font-size: 15px;
	}
	.choices {
		display: grid;
		gap: 5px;
	}
	.choices button {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 6px 10px;
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		color: var(--dx-ink);
		font-size: 14px;
		text-align: start;
		cursor: pointer;
	}
	.choices button.on {
		border-color: var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 10%, var(--dx-sunk));
	}
	.choices button.right {
		border-color: var(--dx-accent-ink);
	}
	kbd {
		font: 10.5px/16px var(--dx-mono);
		min-inline-size: 18px;
		text-align: center;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r-sm);
		color: var(--dx-ink-2);
	}
	.sure {
		display: grid;
		gap: 6px;
	}
	.row,
	.zones {
		display: flex;
		justify-content: space-between;
	}
	.zones .on {
		color: var(--dx-ink);
	}
	.track {
		position: relative;
		block-size: 6px;
		margin: 6px 6px;
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line-2);
	}
	.fill {
		position: absolute;
		inset-block: 0;
		inset-inline-start: 0;
		background: linear-gradient(90deg, var(--dx-a1), var(--dx-a2), var(--dx-a3));
		mask: var(--d10) 0 0 / 4px 4px;
	}
	.tick {
		position: absolute;
		inset-block-start: -6px;
		inline-size: 10px;
		block-size: 16px;
		margin-inline-start: -5px;
		padding: 0;
		background: var(--dx-pane-solid);
		border: 1px solid var(--dx-line-3);
		border-radius: 2px;
		cursor: pointer;
	}
	.tick.on {
		border-color: var(--dx-ink-3);
	}
	.tick.at {
		background: var(--dx-ink);
		border-color: var(--dx-ink);
	}
	.squares {
		display: flex;
		align-items: center;
		gap: 3px;
	}
	.squares .k {
		margin-inline-end: 6px;
	}
	.squares button {
		inline-size: 14px;
		block-size: 14px;
		padding: 0;
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line-3);
		cursor: pointer;
	}
	.squares button.on {
		background: var(--dx-accent);
		border-color: var(--dx-accent);
	}
	.actions,
	.foot {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.grow {
		flex: 1;
	}
	.go {
		min-block-size: 30px;
		padding: 0 14px;
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line-3);
		border-radius: var(--dx-r);
		color: var(--dx-ink);
		font: 500 12px/1 var(--dx-mono);
		cursor: pointer;
	}
	.go:disabled {
		color: var(--dx-ink-3);
		border-color: var(--dx-line);
		cursor: default;
	}
	.go.small {
		min-block-size: 24px;
		padding: 0 10px;
	}
	.tell {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.verdict {
		font: 12px/1.4 var(--dx-mono);
		text-transform: uppercase;
		color: var(--dx-ink-2);
	}
	.verdict.right {
		color: var(--dx-accent-ink);
	}

	/* framed (now): a pane, the question's edge in the accent */
	.framed,
	.roomy,
	.steps,
	.pinned {
		padding: 13px;
		background: var(--dx-pane);
		border: 1px solid var(--dx-line);
	}
	.question.framed,
	.question.roomy {
		border-color: color-mix(in oklch, var(--dx-accent) 45%, var(--dx-line-2));
	}
	/* inline: no frame, a hairline above and below */
	.inline {
		padding-block: 10px;
		border-block: 1px solid var(--dx-line-2);
	}
	/* compact: tight, choices two by two */
	.compact {
		gap: 8px;
		padding: 10px;
		background: var(--dx-pane);
		border: 1px solid var(--dx-line);
		font-size: 13.5px;
	}
	.compact .choices {
		grid-template-columns: 1fr 1fr;
		gap: 4px;
	}
	.compact .choices button {
		padding: 4px 8px;
		font-size: 13px;
	}
	.compact .tell {
		margin-block-start: -6px;
	}
	/* roomy: more air, bigger rows */
	.roomy {
		gap: 14px;
		padding: 18px;
		font-size: 15.5px;
	}
	.roomy .choices {
		gap: 8px;
	}
	.roomy .choices button {
		padding: 10px 12px;
		font-size: 15px;
	}
	/* strip: every action in one dark strip at the foot */
	.strip.question,
	.lesson.strip {
		padding: 13px 13px 0;
		background: var(--dx-pane);
		border: 1px solid var(--dx-line);
	}
	.strip .foot,
	.lesson.strip .controls {
		margin: 2px -13px 0;
		padding: 7px 8px 7px 6px;
		background: var(--dx-sunk);
		border-block-start: 1px solid var(--dx-line);
	}
	/* accent edge, pixel kind */
	.edge {
		padding: 12px 13px 12px 15px;
		background: var(--dx-pane);
		border: 1px solid var(--dx-line);
		border-inline-start: 3px solid var(--dx-accent);
	}
	.flow {
		display: flex;
		gap: 8px;
	}
	.flow .on {
		color: var(--dx-accent-ink);
	}
	.dock {
		display: grid;
		gap: 8px;
		padding-block-start: 8px;
	}
	.dock .card {
		border-color: color-mix(in oklch, var(--dx-accent) 45%, var(--dx-line-2));
		background: var(--dx-pane-2);
	}
</style>
