<script lang="ts">
	import Btn from './Btn.svelte';
	import { nextLevelQ, quiz, type Q, type Stage } from './data.ts';

	/** A Level 2 quiz → result → fix-your-mistakes round (fresh twins) → Level 3, driven by `stage`. */
	let { stage = $bindable('quiz'), onnotes }: { stage?: Stage; onnotes?: () => void } = $props();

	let i = $state(0);
	let pick = $state(-1);
	const missed: number[] = $state([]);
	const fixed: number[] = $state([]);
	let l3 = $state(false);

	const todo = $derived(missed.filter((m) => !fixed.includes(m)));
	const current: Q | undefined = $derived(stage === 'quiz' ? quiz[i] : stage === 'fix' ? quiz[todo[0]]?.twin : l3 ? nextLevelQ : undefined);

	function choose(c: number) {
		if (pick >= 0 || !current) return;
		pick = c;
		if (stage === 'quiz' && c !== current.right) missed.push(i);
	}
	function next() {
		const right = pick === current?.right;
		pick = -1;
		if (stage === 'quiz') {
			if (i < quiz.length - 1) i++;
			else stage = 'result';
		} else if (stage === 'fix') {
			if (right) fixed.push(todo[0]);
			if (!todo.length) stage = 'up';
		}
	}
</script>

<div class="run">
	{#if current && (stage !== 'up' || l3)}
		<span class="tag">
			{stage === 'quiz' ? `Level 2 quiz · ${i + 1} of ${quiz.length}` : stage === 'fix' ? `Fix your mistakes · ${todo.length} left · a new question each` : 'Level 3 · Twist it'}
		</span>
		<p class="q m">{current.q}</p>
		<div class="choices">
			{#each current.choices as c, k (c)}
				<button
					type="button"
					class="choice m"
					class:right={pick >= 0 && k === current.right}
					class:wrong={pick === k && k !== current.right}
					onclick={() => choose(k)}>{c}</button
				>
			{/each}
		</div>
		{#if pick >= 0 && stage !== 'up'}
			<div class="row">
				<span class={pick === current.right ? 'ok' : 'bad'}>{pick === current.right ? 'Right.' : stage === 'fix' ? 'Not yet. Try this one again.' : 'Not quite.'}</span>
				{#if stage === 'fix' && pick !== current.right}<Btn small onclick={() => (pick = -1)}>Again</Btn>{:else}<Btn small kind="solid" onclick={next}>Next</Btn>{/if}
			</div>
		{/if}
	{:else if stage === 'result'}
		<span class="tag">Result</span>
		<p class="score"><span class="big">{quiz.length - missed.length}</span> of {quiz.length} right · Level 2 of 5</p>
		{#if missed.length}
			<p>Fix {missed.length} mistake{missed.length > 1 ? 's' : ''} to reach Level 3.</p>
			<div class="row"><Btn kind="accent" onclick={() => (stage = 'fix')}>Fix them</Btn>{#if onnotes}<Btn kind="quiet" onclick={onnotes}>Back to the notes</Btn>{/if}</div>
		{:else}
			<p>No mistakes to fix.</p>
			<div class="row"><Btn kind="accent" onclick={() => (stage = 'up')}>Go to Level 3</Btn></div>
		{/if}
	{:else if stage === 'up'}
		<div class="up">
			<span class="tag">Level 3 open</span>
			<p class="score"><span class="big">3</span> Twist it</p>
			<p class="dim">Same skill, new look: from a point, in reverse, spot the error.</p>
		</div>
		<div class="row"><Btn kind="accent" onclick={() => (l3 = true)}>Start Level 3</Btn>{#if onnotes}<Btn kind="quiet" onclick={onnotes}>Notes for Level 3</Btn>{/if}</div>
	{/if}
</div>

<style>
	.run {
		display: grid;
		align-content: start;
		gap: 12px;
		color: var(--dx-ink);
		font: 15px/1.5 var(--dx-sans);
	}
	p {
		margin: 0;
	}
	.tag {
		font: 11px var(--dx-mono);
		color: var(--dx-ink-3);
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}
	.m {
		font-family: 'Times New Roman', 'Liberation Serif', serif;
	}
	.q {
		font-size: 20px;
	}
	.choices {
		display: grid;
		gap: 6px;
	}
	.choice {
		padding: 10px 14px;
		border: 1px solid var(--dx-line-3);
		border-radius: 4px;
		background: var(--dx-pane);
		color: var(--dx-ink);
		font-size: 16px;
		text-align: start;
		cursor: pointer;
	}
	.choice:hover {
		border-color: var(--dx-accent);
		background: radial-gradient(color-mix(in oklch, var(--dx-accent) 35%, transparent) 0.7px, transparent 1.1px) 0 0 / 3px 3px;
	}
	.right {
		border-color: oklch(0.7 0.15 var(--dx-right-h));
		background: color-mix(in oklch, oklch(0.6 0.15 var(--dx-right-h)) 22%, transparent);
	}
	.wrong {
		border-color: oklch(0.65 0.18 var(--dx-wrong-h));
		background: color-mix(in oklch, oklch(0.6 0.18 var(--dx-wrong-h)) 20%, transparent);
	}
	.row {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.ok {
		color: oklch(0.8 0.13 var(--dx-right-h));
	}
	.bad {
		color: oklch(0.72 0.16 var(--dx-wrong-h));
	}
	.dim {
		color: var(--dx-ink-3);
	}
	.score {
		font-size: 17px;
	}
	.big {
		font: 400 48px/1 var(--dx-pixel);
	}
	.up {
		display: grid;
		gap: 6px;
		padding: 18px;
		border: 1px solid var(--dx-accent);
		border-radius: 4px;
		background: radial-gradient(color-mix(in oklch, var(--dx-accent) 30%, transparent) 0.8px, transparent 1.2px) 0 0 / 4px 4px;
	}
</style>
