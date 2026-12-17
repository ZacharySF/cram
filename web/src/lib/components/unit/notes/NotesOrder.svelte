<script lang="ts">
	import Button from '#lib/dx/Button.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import { linkCitations, type Form } from '../notes.ts';
	import { shuffled, tap, type OrderState } from './blocks.ts';

	/**
	 * Steps in order: a method's steps. In Interactive notes they come shuffled (the same way on every visit) and he taps
	 * them in order; a wrong tap is marked and places nothing; Show order puts them all in place.
	 */
	let { title, steps, form, courseId }: { title: string; steps: string[]; form: Form; courseId: string } = $props();

	const shown = $derived(shuffled(steps));
	let s = $state<OrderState>({ placed: [], wrong: null });
	let misses = $state(0);
	let gave = $state(false);
	const done = $derived(s.placed.length === steps.length);
	const md = (t: string) => linkCitations(t, courseId);

	function pick(i: number) {
		s = tap(s, i);
		if (s.wrong !== null) misses++;
	}
	function show() {
		s = { placed: steps.map((_, i) => i), wrong: null };
		gave = true;
	}
	function again() {
		s = { placed: [], wrong: null };
		misses = 0;
		gave = false;
	}
</script>

<div class="box">
	<span class="dx-label">Steps in order</span>
	{#if title}<b><Markdown text={md(title)} inline /></b>{/if}
	{#if form !== 'interactive'}
		<ol>
			{#each steps as t, k (k)}<li><Markdown text={md(t)} inline /></li>{/each}
		</ol>
	{:else}
		{#if !done}
			<div class="pool" role="group" aria-label="Steps to put in order">
				{#each shown as i (i)}
					{@const placed = s.placed.includes(i)}
					<button
						type="button"
						class="step"
						class:placed
						class:wrong={s.wrong === i}
						disabled={placed}
						aria-pressed={placed}
						onclick={() => pick(i)}><Markdown text={md(steps[i])} inline /></button
					>
				{/each}
			</div>
		{/if}
		{#if s.placed.length}
			<ol>
				{#each s.placed as i (i)}<li><Markdown text={md(steps[i])} inline /></li>{/each}
			</ol>
		{/if}
		<div class="row">
			{#if done}
				<span class="ok" role="status">{gave ? 'The order' : misses ? `In order · ${misses} wrong ${misses === 1 ? 'tap' : 'taps'}` : 'In order'}</span>
				<Button variant="quiet" onclick={again}>Start over</Button>
			{:else}
				<span class="count dx-faint" role="status">
					{#if s.wrong !== null}<span class="no">Not that one yet</span> · {/if}{s.placed.length} of {steps.length}
				</span>
				<Button variant="quiet" onclick={show}>Show order</Button>
			{/if}
		</div>
	{/if}
</div>

<style>
	.box {
		display: grid;
		gap: 8px;
		padding: 14px 16px;
		border: 1px solid var(--dx-line-2);
	}
	ol {
		display: grid;
		gap: 4px;
		margin: 0;
		padding-inline-start: 22px;
	}
	.pool {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.step {
		padding: 5px 10px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
		color: var(--dx-ink);
		font: inherit;
		font-size: 14px;
		text-align: start;
		cursor: pointer;
		transition: border-color 140ms var(--dx-ease);
	}
	.step:hover:not(:disabled) {
		border-color: var(--dx-line-3);
	}
	.step.placed {
		border-color: var(--dx-accent);
		color: var(--dx-ink-3);
		cursor: default;
	}
	.step.wrong {
		border-color: oklch(0.72 0.16 var(--dx-wrong-h));
	}
	.row {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.count {
		font-size: 12.5px;
	}
	.no {
		color: oklch(0.72 0.16 var(--dx-wrong-h));
	}
	.ok {
		font-size: 13px;
		color: oklch(0.8 0.13 var(--dx-right-h));
	}
</style>
