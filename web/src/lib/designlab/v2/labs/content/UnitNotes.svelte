<script lang="ts">
	import { untrack } from 'svelte';
	import Btn from './Btn.svelte';
	import NotesBody from './NotesBody.svelte';
	import Switch from './Switch.svelte';
	import { cards, notes, unit, type Form } from './data.ts';

	/** A unit page with notes above the cards, in one of five layouts; the form switch works in every one. */
	type Layout = 'stack' | 'outline' | 'fold' | 'margin' | 'split';
	let { layout = 'stack' }: { layout?: Layout } = $props();

	let form: Form = $state(untrack(() => (layout === 'fold' ? 'summary' : 'detailed')));
	let cardsOpen = $state(false);
</script>

{#snippet head()}
	<a class="back" href="#map" onclick={(e) => e.preventDefault()}>← Map</a>
	<div class="chips"><span class="chip">■ Ready</span><span class="chip">knew it</span></div>
	<h1>{unit.title}</h1>
	<p class="meta">{unit.meta}</p>
{/snippet}

{#snippet cardList(n: number)}
	<div class="cards-head"><span class="lbl">Cards · 15</span><span class="add">+ Add a card</span></div>
	<ul class="cards">
		{#each cards.slice(0, n) as c (c.q)}
			<li><span class="chev">›</span><span class="m">{c.q}</span><span class="st" class:due={c.s === 'due now'}>{c.s}</span></li>
		{/each}
	</ul>
{/snippet}

<div class="page {layout}">
	{#if layout === 'stack'}
		<div class="col">
			{@render head()}
			<div class="bar"><span class="lbl">Notes</span><span class="cov">{unit.coverage}</span><Switch bind:value={form} /></div>
			<NotesBody {form} />
			{@render cardList(6)}
		</div>
	{:else if layout === 'outline'}
		<aside class="rail">
			<span class="lbl">On this page</span>
			{#each notes as s, i (s.id)}<a href="#{s.id}" class:cur={i === 0} onclick={(e) => e.preventDefault()}>{s.title}</a>{/each}
			<a href="#cards" onclick={(e) => e.preventDefault()}>Cards · 15</a>
			<span class="lbl gap">Goals</span>
			<span class="goal">✓ Find dy/dx implicitly</span>
			<span class="goal">✓ dy/dx for an implicit curve</span>
			<span class="goal">✓ Tangent line at a point</span>
			<span class="src">Stewart §3.5 · pp. 209–211</span>
		</aside>
		<div class="col">
			{@render head()}
			<div class="bar"><Switch bind:value={form} look="tabs" /></div>
			<NotesBody {form} />
			{@render cardList(6)}
		</div>
	{:else if layout === 'fold'}
		<div class="col">
			<div class="titlerow">
				<div>{@render head()}</div>
				<Switch bind:value={form} look="text" />
			</div>
			<NotesBody {form} fold />
			<div class="foldcards">
				<Btn kind="quiet" onclick={() => (cardsOpen = !cardsOpen)}>{cardsOpen ? '▾' : '▸'} Cards · 15</Btn>
				<Btn kind="accent">Quiz me</Btn>
			</div>
			{#if cardsOpen}{@render cardList(6)}{/if}
		</div>
	{:else if layout === 'margin'}
		<div class="col wide">
			<div class="band"></div>
			{@render head()}
			<div class="sticky"><Switch bind:value={form} /><span class="cov">{unit.coverage}</span><Btn kind="accent">Quiz me</Btn></div>
			<NotesBody {form} margin />
			{@render cardList(6)}
		</div>
	{:else}
		<div class="two">
			<div class="col">
				{@render head()}
				<div class="bar"><span class="lbl">Notes</span><Switch bind:value={form} /></div>
				<NotesBody {form} />
			</div>
			<aside class="side">
				<Btn kind="accent">Quiz me</Btn>
				{@render cardList(6)}
			</aside>
		</div>
	{/if}
</div>

<style>
	.page {
		block-size: 100%;
		overflow: auto;
		scrollbar-width: thin;
		padding: 28px 40px 60px;
		background: var(--dx-ground);
		color: var(--dx-ink);
		font-family: var(--dx-sans);
	}
	.col {
		display: grid;
		align-content: start;
		gap: 14px;
		max-inline-size: 960px;
	}
	.col.wide {
		max-inline-size: 1080px;
	}
	.outline {
		display: grid;
		grid-template-columns: 220px 1fr;
		gap: 40px;
	}
	.two {
		display: grid;
		grid-template-columns: 1fr 380px;
		gap: 40px;
	}
	.back {
		color: var(--dx-ink-2);
		font: 13px var(--dx-mono);
		text-decoration: none;
	}
	.chips {
		display: flex;
		gap: 6px;
	}
	.chip {
		padding: 3px 7px;
		border: 1px solid var(--dx-line-3);
		border-radius: 4px;
		font: 11px var(--dx-mono);
		color: var(--dx-ink-2);
	}
	h1 {
		margin: 0;
		font: 400 40px/1.1 var(--dx-pixel);
	}
	.meta {
		margin: 0;
		color: var(--dx-ink-3);
		font-size: 14px;
	}
	.bar,
	.sticky {
		display: flex;
		align-items: center;
		gap: 16px;
		padding-block: 10px;
		border-block: 1px solid var(--dx-line);
	}
	.bar :global(.sw),
	.sticky .cov {
		margin-inline-start: auto;
	}
	.sticky {
		position: sticky;
		inset-block-start: -28px;
		z-index: 1;
		background: var(--dx-ground);
	}
	.lbl {
		font: 11px var(--dx-mono);
		color: var(--dx-ink-3);
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}
	.cov {
		font: 11px var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.cards-head {
		display: flex;
		justify-content: space-between;
		margin-block-start: 18px;
	}
	.add {
		font: 12px var(--dx-mono);
		color: var(--dx-ink-2);
	}
	.cards {
		margin: 0;
		padding: 0;
		list-style: none;
		border: 1px solid var(--dx-line);
	}
	.cards li {
		display: flex;
		gap: 14px;
		padding: 12px 16px;
		font-size: 14px;
	}
	.cards li + li {
		border-block-start: 1px solid var(--dx-line);
	}
	.chev {
		color: var(--dx-ink-3);
	}
	.st {
		margin-inline-start: auto;
		font: 11px var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.st.due {
		color: var(--dx-accent);
	}
	.m {
		font-family: 'Times New Roman', 'Liberation Serif', serif;
		font-size: 15px;
	}
	.rail {
		position: sticky;
		inset-block-start: 0;
		display: grid;
		align-content: start;
		gap: 8px;
		padding-block-start: 120px;
		font-size: 13px;
	}
	.rail a {
		padding: 4px 8px;
		border-inline-start: 2px solid var(--dx-line);
		color: var(--dx-ink-2);
		text-decoration: none;
	}
	.rail a.cur {
		border-color: var(--dx-accent);
		color: var(--dx-ink);
	}
	.gap {
		margin-block-start: 18px;
	}
	.goal {
		color: var(--dx-ink-2);
	}
	.src {
		font: 11px var(--dx-mono);
		color: var(--dx-accent);
	}
	.titlerow {
		display: flex;
		justify-content: space-between;
		align-items: end;
		gap: 20px;
		padding-block-end: 12px;
		border-block-end: 1px solid var(--dx-line);
	}
	.titlerow > div {
		display: grid;
		gap: 12px;
	}
	.foldcards {
		display: flex;
		justify-content: space-between;
		padding-block-start: 12px;
		border-block-start: 1px solid var(--dx-line);
	}
	.band {
		block-size: 14px;
		margin: -28px -40px 8px;
		background: radial-gradient(color-mix(in oklch, var(--dx-accent) 50%, transparent) 0.8px, transparent 1.2px) 0 0 / 4px 4px;
		mask: linear-gradient(to bottom, #000, transparent);
	}
	.side {
		position: sticky;
		inset-block-start: 0;
		display: grid;
		align-content: start;
		gap: 4px;
		padding-block-start: 120px;
	}
	.side .cards li {
		padding: 10px 12px;
	}
</style>
