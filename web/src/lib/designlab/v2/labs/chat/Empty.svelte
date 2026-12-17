<script lang="ts" module>
	export type EmptyV = 'now' | 'chips' | 'hello' | 'resume' | 'starters' | 'sky' | 'roles' | 'recent';
</script>

<script lang="ts">
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import History from '@lucide/svelte/icons/history';
	import Box from './Box.svelte';
	import Btn from './Btn.svelte';
	import Pane from './Pane.svelte';
	import { COURSE } from './data.ts';

	/** A new guide chat before anything is said, as `v`. Live: suggestions fill the box. */
	let { v, lift = false }: { v: EmptyV; lift?: boolean } = $props();

	let role = $state('Guide');
	let typed = $state('');
	const ROLES = [
		{ r: 'Tutor', about: 'Teaches a unit, step by step.' },
		{ r: 'Guide', about: 'Answers questions, plans, finds things.' },
		{ r: 'Builder', about: 'Changes the map and the notes.' }
	];
</script>

{#snippet head()}
	<p class="meta"><span class="chip">Guide</span><span class="k">{COURSE} · Limits</span></p>
{/snippet}

<Pane {lift}>
	{#if v === 'now'}
		{@render head()}
	{:else if v === 'chips'}
		<div class="chips">
			{#each ['Quiz me on limits', 'What’s due this week?', 'Explain the chain rule'] as s (s)}
				<button type="button" class="sug" onclick={() => (typed = s)}>{s}</button>
			{/each}
		</div>
	{:else if v === 'hello'}
		<div class="hello">
			<h2>What are we working on?</h2>
			<p class="k">{COURSE} · Limits</p>
		</div>
	{:else if v === 'resume'}
		<article class="resume">
			<p class="k">Where you left off</p>
			<p class="big"><span>Limits</span><span class="num">74%</span></p>
			<div class="meter"><span style:inline-size="74%"></span></div>
			<p class="next">Next: one-sided limits, then the diagnostic quiz.</p>
			<div class="row"><Btn kind="primary" small onclick={() => (typed = 'Pick up where I left off')}>Pick up <ArrowRight /></Btn><Btn kind="quiet" small>Something else</Btn></div>
		</article>
	{:else if v === 'starters'}
		<div class="grid">
			{#each [['Quiz me', 'Ten questions on Limits'], ['Plan my week', 'Around what’s due'], ['Explain a photo', 'Of a problem or a page'], ['What’s due', 'Across the course']] as [t, s] (t)}
				<button type="button" class="start" onclick={() => (typed = t)}><b>{t}</b><span>{s}</span></button>
			{/each}
		</div>
	{:else if v === 'sky'}
		<div class="sky"><span>Guide</span></div>
	{:else if v === 'roles'}
		<div class="roles">
			<div class="seg">
				{#each ROLES as x (x.r)}<button type="button" class:on={role === x.r} onclick={() => (role = x.r)}>{x.r}</button>{/each}
			</div>
			<p class="about">{ROLES.find((x) => x.r === role)?.about}</p>
		</div>
	{:else}
		<div class="recent">
			<p class="k"><History size={12} /> Pick up a chat</p>
			{#each [['Questions', 'Plan to the final', '2h'], ['Chain rule', 'Tutor · step 3 of 6', 'yesterday'], ['Limits review', 'Tutor · finished', 'Mon']] as [t, s, w] (t)}
				<button type="button" class="rc"><b>{t}</b><span>{s}</span><time>{w}</time></button>
			{/each}
		</div>
	{/if}
	{#snippet foot()}
		{#if v === 'hello'}
			<div class="hbox"><Box /></div>
		{:else}
			<div class="typed" class:has={!!typed}>
				{#if typed}<p class="k">In the box: “{typed}”</p>{/if}
				<Box who={v === 'roles' ? role.toLowerCase() : 'guide'} />
			</div>
		{/if}
	{/snippet}
</Pane>

<style>
	.k {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font: 11px/1.4 var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.meta {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.chip {
		padding: 1px 7px;
		font: 11px/1.4 var(--dx-mono);
		color: var(--dx-ink-2);
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r-sm);
		background: var(--dx-sunk);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.sug {
		padding: 5px 10px;
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r-sm);
		color: var(--dx-ink-2);
		font: 12px/1.2 var(--dx-mono);
		cursor: pointer;
	}
	.sug:hover {
		color: var(--dx-ink);
		border-color: var(--dx-accent);
	}
	.hello {
		display: grid;
		justify-items: center;
		gap: 8px;
		padding-block-start: 70px;
		text-align: center;
	}
	.hello h2 {
		margin: 0;
		font: 24px/1.15 var(--dx-pixel);
	}
	.hbox {
		padding-block-end: 70px;
	}
	.resume {
		display: grid;
		gap: 6px;
		padding: 12px 14px;
		background: var(--dx-pane-2);
		border: 1px solid var(--dx-line-2);
	}
	.big {
		display: flex;
		justify-content: space-between;
		font: 20px/1.2 var(--dx-pixel);
	}
	.meter {
		block-size: 6px;
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line);
	}
	.meter span {
		display: block;
		block-size: 100%;
		background: linear-gradient(90deg, var(--dx-a1), var(--dx-a2), var(--dx-a3));
		mask: var(--d10) 0 0 / 4px 4px;
	}
	.next {
		font-size: 13.5px;
		color: var(--dx-ink-2);
	}
	.row {
		display: flex;
		gap: 6px;
		margin-block-start: 4px;
	}
	.grid {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 6px;
		padding-block-start: 24px;
	}
	.start {
		display: grid;
		gap: 2px;
		padding: 12px;
		background: var(--dx-pane-2);
		border: 1px solid var(--dx-line);
		border-radius: 0;
		color: var(--dx-ink);
		text-align: start;
		cursor: pointer;
	}
	.start:hover {
		border-color: var(--dx-accent);
	}
	.start b {
		font: 14px/1.2 var(--dx-pixel);
		font-weight: 400;
	}
	.start span {
		font-size: 12.5px;
		color: var(--dx-ink-3);
	}
	.sky {
		display: grid;
		place-items: center;
		block-size: 190px;
	}
	.sky span {
		font: 40px/1 var(--dx-pixel);
		color: color-mix(in oklch, var(--dx-ink) 16%, transparent);
	}
	.roles {
		display: grid;
		justify-items: center;
		gap: 10px;
		padding-block-start: 60px;
	}
	.seg {
		display: flex;
		padding: 3px;
		gap: 2px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
	}
	.seg button {
		padding: 5px 14px;
		background: none;
		border: 0;
		border-radius: var(--dx-r-sm);
		color: var(--dx-ink-3);
		font: 12px/1.2 var(--dx-mono);
		cursor: pointer;
	}
	.seg button.on {
		background: var(--dx-ink);
		color: var(--dx-ground);
	}
	.about {
		font-size: 13.5px;
		color: var(--dx-ink-2);
	}
	.recent {
		display: grid;
		gap: 4px;
	}
	.rc {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 0 10px;
		padding: 7px 10px;
		background: var(--dx-pane-2);
		border: 1px solid var(--dx-line);
		color: var(--dx-ink);
		text-align: start;
		cursor: pointer;
	}
	.rc b {
		font-weight: 600;
		font-size: 13.5px;
	}
	.rc span {
		grid-row: 2;
		font-size: 12.5px;
		color: var(--dx-ink-3);
	}
	.rc time {
		grid-row: span 2;
		align-self: center;
		font: 11px var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.typed {
		display: grid;
		gap: 6px;
	}
</style>
