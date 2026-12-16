<script lang="ts">
	import Emblem from './Emblem.svelte';
	import Strip from './Strip.svelte';
	import { recipe } from './data.ts';

	/** The end of every finder: the recipe in giant pixel type, its steps lighting up one by one, rules, then levers. */
	let { id = 'show', rules = [], levers = true }: { id?: string; rules?: string[]; levers?: boolean } = $props();
	const r = $derived(recipe(id));
	let lit = $state(0);

	$effect(() => {
		const n = r.steps.length;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return void (lit = n);
		lit = 0;
		const t = setInterval(() => (lit < n ? lit++ : clearInterval(t)), 420);
		return () => clearInterval(t);
	});
</script>

<div class="reveal">
	<span class="k">Your recipe</span>
	<div class="name"><Emblem size={56} glyph={r.name[0]} /><h3>{r.name}</h3></div>
	<Strip steps={r.steps} {lit} />
	{#if rules.length}
		<div class="rules">{#each rules as x, i (i)}<span>{x}</span>{/each}</div>
	{/if}
	{#if levers}
		<ul class="levers">
			<li><span>Exam in 3 days</span><b>→ Last-minute cram</b></li>
			<li><span>Skip the notes often</span><b>→ Quiz first</b></li>
		</ul>
	{/if}
	<button type="button">Start studying</button>
</div>

<style>
	.reveal {
		display: grid;
		justify-items: center;
		gap: 16px;
		text-align: center;
	}
	.k {
		font-family: var(--dx-mono);
		font-size: 12px;
		color: var(--dx-ink-3);
		text-transform: uppercase;
		letter-spacing: 0.12em;
	}
	.name {
		display: flex;
		align-items: center;
		gap: 16px;
	}
	h3 {
		margin: 0;
		font-family: var(--dx-pixel);
		font-size: 64px;
		font-weight: 400;
		line-height: 1;
		color: var(--dx-accent-ink);
	}
	.rules {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 6px;
	}
	.rules span {
		padding: 4px 9px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r-sm);
		font-size: 13px;
		color: var(--dx-ink-2);
	}
	.levers {
		display: grid;
		gap: 4px;
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: 13px;
		color: var(--dx-ink-3);
	}
	.levers b {
		margin-inline-start: 8px;
		font-weight: 500;
		color: var(--dx-ink);
	}
	button {
		block-size: 38px;
		padding-inline: 22px;
		border: 0;
		border-radius: var(--dx-r);
		background: var(--dx-ink);
		color: var(--dx-ground);
		font-family: var(--dx-mono);
		font-size: 13px;
		cursor: pointer;
	}
</style>
