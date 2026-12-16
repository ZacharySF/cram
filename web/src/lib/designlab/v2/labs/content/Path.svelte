<script lang="ts">
	import { tick } from 'svelte';
	import Btn from './Btn.svelte';
	import NotesBody from './NotesBody.svelte';
	import Run from './Run.svelte';
	import Switch from './Switch.svelte';
	import { unit, type Form, type Stage } from './data.ts';

	/** His friend's path, clickable: in-depth notes → Quiz me → fix your mistakes → next level, in four arrangements. */
	type Flow = 'scroll' | 'steps' | 'side' | 'sheet';
	let { flow = 'scroll' }: { flow?: Flow } = $props();

	let stage: Stage = $state('notes');
	let form: Form = $state('detailed');
	let page: HTMLElement | undefined = $state();
	let runAt: HTMLElement | undefined = $state();
	const steps: { id: Stage[]; label: string }[] = [
		{ id: ['notes'], label: 'Notes' },
		{ id: ['quiz', 'result'], label: 'Quiz' },
		{ id: ['fix'], label: 'Fix mistakes' },
		{ id: ['up'], label: 'Level 3' }
	];
	const at = $derived(steps.findIndex((s) => s.id.includes(stage)));

	async function quizMe() {
		stage = 'quiz';
		await tick();
		if (flow === 'scroll' && page && runAt) page.scrollTo({ top: runAt.offsetTop - 20, behavior: 'smooth' });
	}
	const toNotes = () => {
		stage = 'notes';
		page?.scrollTo({ top: 0 });
	};
</script>

{#snippet head()}
	<span class="mono dim">{unit.course}</span>
	<h1>{unit.title}</h1>
	<div class="bar"><span class="mono dim">Level 2 of 5 · Do it</span><Switch bind:value={form} /></div>
{/snippet}

<div class="page {flow}" bind:this={page}>
	{#if flow === 'steps'}
		<ol class="stepper">
			{#each steps as s, k (s.label)}<li class:done={k < at} class:cur={k === at}><span>{k + 1}</span>{s.label}</li>{/each}
		</ol>
		<div class="col">
			{#if stage === 'notes'}
				{@render head()}
				<NotesBody {form} />
				<div class="end"><Btn kind="accent" onclick={quizMe}>Quiz me →</Btn></div>
			{:else}
				<Run bind:stage onnotes={toNotes} />
			{/if}
		</div>
	{:else if flow === 'side'}
		<div class="col notes">
			{@render head()}
			<NotesBody {form} />
		</div>
		<aside class="rail">
			{#if stage === 'notes'}
				<div class="ready">
					<span class="mono dim">Read enough?</span>
					<Btn kind="accent" onclick={quizMe}>Quiz me</Btn>
					<span class="dim small">The notes stay here while you answer.</span>
				</div>
			{:else}
				<Run bind:stage />
			{/if}
		</aside>
	{:else}
		<div class="col">
			{#if flow === 'scroll'}
				<div class="top"><span class="mono dim">{unit.title}</span><Btn small kind="accent" onclick={quizMe}>Quiz me</Btn></div>
			{/if}
			{@render head()}
			<NotesBody {form} />
			<div class="end"><Btn kind="accent" onclick={quizMe}>Quiz me →</Btn></div>
			{#if flow === 'scroll' && stage !== 'notes'}
				<div class="inline" bind:this={runAt}><Run bind:stage onnotes={toNotes} /></div>
			{/if}
		</div>
		{#if flow === 'sheet' && stage !== 'notes'}
			<div class="scrim"></div>
			<div class="sheet">
				<div class="sheethead"><span class="mono dim">Implicit differentiation</span><Btn small kind="quiet" onclick={() => (stage = 'notes')}>✕ Close</Btn></div>
				<Run bind:stage onnotes={() => (stage = 'notes')} />
			</div>
		{/if}
	{/if}
</div>

<style>
	.page {
		position: relative;
		block-size: 100%;
		overflow: auto;
		scrollbar-width: thin;
		padding: 28px 48px 80px;
		background: var(--dx-ground);
		color: var(--dx-ink);
		font-family: var(--dx-sans);
	}
	.col {
		display: grid;
		align-content: start;
		gap: 14px;
		max-inline-size: 900px;
	}
	.side {
		display: grid;
		grid-template-columns: 1fr 440px;
		gap: 40px;
	}
	.rail {
		position: sticky;
		inset-block-start: 0;
		align-self: start;
		padding: 24px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane);
	}
	.ready {
		display: grid;
		justify-items: start;
		gap: 10px;
	}
	.mono {
		font: 11px var(--dx-mono);
		letter-spacing: 0.03em;
	}
	.dim {
		color: var(--dx-ink-3);
	}
	.small {
		font-size: 13px;
	}
	h1 {
		margin: 0;
		font: 400 38px/1.1 var(--dx-pixel);
	}
	.bar,
	.top {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding-block: 10px;
		border-block: 1px solid var(--dx-line);
	}
	.top {
		position: sticky;
		inset-block-start: -28px;
		z-index: 1;
		border-block-start: 0;
		background: var(--dx-ground);
	}
	.end {
		padding-block: 18px;
		border-block-start: 1px solid var(--dx-line);
	}
	.inline {
		padding: 24px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane);
	}
	.stepper {
		display: flex;
		gap: 4px;
		margin: 0 0 28px;
		padding: 0;
		list-style: none;
		font: 12px var(--dx-mono);
	}
	.stepper li {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 8px 14px;
		border: 1px solid var(--dx-line-2);
		border-radius: 4px;
		color: var(--dx-ink-3);
	}
	.stepper li span {
		font-family: var(--dx-pixel);
		font-size: 15px;
	}
	.stepper .done {
		color: var(--dx-ink-2);
		background: radial-gradient(color-mix(in oklch, var(--dx-accent) 30%, transparent) 0.7px, transparent 1.1px) 0 0 / 3px 3px;
	}
	.stepper .cur {
		border-color: var(--dx-accent);
		color: var(--dx-ink);
	}
	.scrim {
		position: fixed;
		inset: 0;
		background: color-mix(in oklch, var(--dx-ground) 55%, transparent);
	}
	.sheet {
		position: fixed;
		inset-inline: 48px;
		inset-block-end: 0;
		display: grid;
		gap: 14px;
		max-block-size: 70%;
		padding: 20px 28px 28px;
		overflow: auto;
		scrollbar-width: thin;
		border: 1px solid var(--dx-line-3);
		border-block-end: 0;
		border-radius: 4px 4px 0 0;
		background: var(--dx-pane-solid, var(--dx-pane));
	}
	.sheethead {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}
</style>
