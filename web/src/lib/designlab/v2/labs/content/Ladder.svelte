<script lang="ts">
	import Btn from './Btn.svelte';
	import { levels, quiz, unit } from './data.ts';

	/** The level ladder on the unit page and on a quiz result, in one of five looks. "Fix" works live. */
	type Look = 'line' | 'squares' | 'stairs' | 'checklist' | 'meter';
	let { look = 'line' }: { look?: Look } = $props();

	const fixed: boolean[] = $state([false, false, false]);
	const left = $derived(fixed.filter((x) => !x).length);
	const cur = $derived(left ? 2 : 3);
	const progress = $derived((3 - left) / 3);
	const name = $derived(levels[cur - 1].name);
	const fixOne = () => {
		const i = fixed.indexOf(false);
		if (i >= 0) fixed[i] = true;
	};
	const need = $derived(left ? `Fix ${left} mistake${left > 1 ? 's' : ''} to reach Level 3` : 'Level 3 open: Twist it');
</script>

{#snippet ladder(big: boolean)}
	{#if look === 'line'}
		<p class="line"><b>Level {cur} of 5 · {name}</b><span class="dim"> · {need}</span></p>
	{:else if look === 'squares'}
		<div class="squares">
			{#each levels as l (l.n)}
				<div class="sq" class:past={l.n < cur} class:cur={l.n === cur}>
					<span class="cell">{#if l.n === cur}<i style:inline-size="{(left ? progress : 0) * 100}%"></i>{/if}{l.n}</span>
					<span class="nm">{l.name}</span>
				</div>
			{/each}
		</div>
		<p class="dim">{need}</p>
	{:else if look === 'stairs'}
		<div class="stairs">
			{#each levels as l (l.n)}
				<div class="stair" class:past={l.n < cur} class:cur={l.n === cur} style:block-size="{18 + l.n * (big ? 22 : 14)}px">
					{#if l.n === cur}<span class="you">you</span>{/if}<span class="nm">{l.n} {l.name}</span>
				</div>
			{/each}
		</div>
		<p class="dim">{need}</p>
	{:else if look === 'checklist'}
		<p class="line"><b>Level {cur} · {name}</b></p>
		{#if left}
			<ul class="gate">
				<li class="ok">✓ 3 of your last 4 right</li>
				<li>○ Fix {left} mistake{left > 1 ? 's' : ''} <span class="dim">({3 - left}/3)</span></li>
			</ul>
		{:else}<p class="ok">✓ Both done. Level 3 is open.</p>{/if}
	{:else}
		<div class="meter">
			<span class="big">L{cur}</span>
			<div class="mbody">
				<span><b>{name}</b> <span class="dim">· Level {cur} of 5</span></span>
				<div class="bar"><i style:inline-size="{left ? 50 + progress * 50 : 100}%"></i></div>
				<span class="dim">{need}</span>
			</div>
		</div>
	{/if}
{/snippet}

<div class="wrap">
	<section class="panel">
		<span class="tag">Unit page</span>
		<span class="dim mono">← Map</span>
		<h1>{unit.title}</h1>
		<p class="dim">{unit.meta}</p>
		<div class="slot">{@render ladder(true)}</div>
		<div class="row"><Btn kind="accent">Quiz me</Btn><Btn kind="quiet">Move up anyway</Btn><Btn kind="quiet">Stay here</Btn></div>
	</section>
	<section class="panel">
		<span class="tag">Quiz result</span>
		<p class="score"><span class="big">5</span> of 8 right</p>
		<div class="slot">{@render ladder(false)}</div>
		{#if look === 'checklist'}
			<ul class="missed">
				{#each quiz as q, i (q.q)}
					<li><span class="m">{q.q}</span>{#if fixed[i]}<span class="ok mono">fixed</span>{:else}<Btn small onclick={() => (fixed[i] = true)}>Fix</Btn>{/if}</li>
				{/each}
			</ul>
		{:else if left}
			<div class="row"><Btn kind="accent" onclick={fixOne}>Fix mistakes ({left})</Btn><Btn kind="quiet">Review answers</Btn></div>
		{/if}
		{#if !left}<div class="row"><Btn kind="accent">Start Level 3</Btn></div>{/if}
	</section>
</div>

<style>
	.wrap {
		display: grid;
		grid-template-columns: 1fr 1fr;
		align-items: start;
		gap: 24px;
		block-size: 100%;
		padding: 28px;
		background: var(--dx-ground);
		color: var(--dx-ink);
		font: 14px/1.5 var(--dx-sans);
	}
	.panel {
		display: grid;
		align-content: start;
		gap: 12px;
		padding: 24px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane);
	}
	.tag,
	.mono {
		font: 11px var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.tag {
		text-transform: uppercase;
		letter-spacing: 0.06em;
	}
	h1 {
		margin: 0;
		font: 400 32px/1.1 var(--dx-pixel);
	}
	p {
		margin: 0;
	}
	.dim {
		color: var(--dx-ink-3);
	}
	.ok {
		color: var(--dx-accent);
	}
	.slot {
		display: grid;
		gap: 8px;
		padding-block: 14px;
		border-block: 1px solid var(--dx-line);
	}
	.row {
		display: flex;
		gap: 8px;
	}
	.line {
		font-family: var(--dx-mono);
		font-size: 13px;
	}
	.score {
		font-size: 16px;
	}
	.big {
		font: 400 44px/1 var(--dx-pixel);
	}
	.squares {
		display: grid;
		grid-template-columns: repeat(5, 1fr);
		gap: 4px;
	}
	.sq {
		display: grid;
		gap: 4px;
	}
	.cell {
		position: relative;
		display: grid;
		place-items: center;
		block-size: 38px;
		border: 1px solid var(--dx-line-3);
		border-radius: 4px;
		overflow: hidden;
		font: 12px var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.past .cell {
		background: radial-gradient(var(--dx-accent) 0.9px, transparent 1.2px) 0 0 / 3px 3px;
		color: var(--dx-ink);
	}
	.cur .cell {
		border: 2px solid var(--dx-accent);
		color: var(--dx-ink);
	}
	.cell i {
		position: absolute;
		inset-block: 0;
		inset-inline-start: 0;
		background: radial-gradient(color-mix(in oklch, var(--dx-accent) 60%, transparent) 0.8px, transparent 1.2px) 0 0 / 3px 3px;
		transition: inline-size 0.3s;
	}
	.nm {
		font: 11px var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.cur .nm {
		color: var(--dx-ink);
	}
	.stairs {
		display: flex;
		align-items: end;
		gap: 3px;
	}
	.stair {
		position: relative;
		flex: 1;
		display: flex;
		align-items: end;
		padding: 4px 6px;
		border: 1px solid var(--dx-line-3);
		border-radius: 4px 4px 0 0;
		transition: block-size 0.3s;
	}
	.stair.past {
		background: radial-gradient(color-mix(in oklch, var(--dx-accent) 70%, transparent) 0.9px, transparent 1.2px) 0 0 / 3px 3px;
	}
	.stair.cur {
		border-color: var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 18%, transparent);
	}
	.you {
		position: absolute;
		inset-block-start: -20px;
		inset-inline-start: 6px;
		font: 11px var(--dx-mono);
		color: var(--dx-accent);
	}
	.gate,
	.missed {
		display: grid;
		gap: 6px;
		margin: 0;
		padding: 0;
		list-style: none;
		font-family: var(--dx-mono);
		font-size: 13px;
	}
	.missed li {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 10px;
		padding: 8px 10px;
		border: 1px solid var(--dx-line);
		font-family: var(--dx-sans);
	}
	.m {
		font-family: 'Times New Roman', 'Liberation Serif', serif;
		font-size: 15px;
	}
	.meter {
		display: flex;
		gap: 16px;
		align-items: center;
	}
	.mbody {
		display: grid;
		flex: 1;
		gap: 6px;
	}
	.bar {
		block-size: 12px;
		border: 1px solid var(--dx-line-3);
		border-radius: 4px;
		overflow: hidden;
	}
	.bar i {
		display: block;
		block-size: 100%;
		background: radial-gradient(var(--dx-accent) 0.9px, transparent 1.2px) 0 0 / 3px 3px;
		transition: inline-size 0.3s;
	}
</style>
