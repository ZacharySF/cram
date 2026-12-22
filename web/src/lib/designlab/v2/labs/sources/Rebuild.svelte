<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import MapIcon from '@lucide/svelte/icons/map';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import Button from '#lib/dx/Button.svelte';
	import EffortSlider from '#lib/components/EffortSlider.svelte';
	import { BUILT, FRESH } from './data.ts';
	import type { RebuildStyle } from './spec.ts';
	import { getUi } from './ui.ts';

	/**
	 * Rebuild the map, as `style` says: today's section (a note, the app's own Effort meter, the button), a Map card
	 * that says when it was built and what came in since, a button by the title with the rest in its pop-over, a bar
	 * along the foot of the page, or one button with the note and Effort folded behind its arrow.
	 */
	let { style }: { style: RebuildStyle } = $props();
	const ui = getUi();
</script>

{#snippet fields(rows: number)}
	<textarea class="dx-textarea" {rows} placeholder="Anything it should know (optional)"></textarea>
	<EffortSlider bind:value={ui.effort} model="" agent={null} />
{/snippet}

{#if style === 'block'}
	<section class="block">
		<h2 class="h">Rebuild the map from sources</h2>
		<p class="dx-hint">The builder re-reads everything and adds or adjusts units and links. Your progress stays.</p>
		{@render fields(2)}
		<div><Button>Rebuild the map</Button></div>
	</section>
{:else if style === 'card'}
	<section class="card">
		<header class="ch"><MapIcon /><h2>The map</h2><span class="new">{FRESH.length} new</span></header>
		<p class="built">Built {BUILT.on}. Since then: <b>kang final.pdf</b> and <b>4 photos</b>.</p>
		<input class="dx-input" placeholder="Anything it should know (optional)" />
		<EffortSlider bind:value={ui.effort} model="" agent={null} hint="" />
		<Button variant="primary" size="lg" wide>{#snippet icon()}<RefreshCw size={14} />{/snippet}Rebuild the map</Button>
		<p class="dx-hint">Re-reads everything; adds or adjusts units and links. Your progress stays.</p>
	</section>
{:else if style === 'header'}
	<span class="hdr">
		<Button variant="secondary" size="lg" aria-expanded={ui.pop} onclick={() => (ui.pop = !ui.pop)}
			>{#snippet icon()}<RefreshCw size={14} />{/snippet}Rebuild the map<span class="dot">{FRESH.length}</span></Button
		>
		{#if ui.pop}
			<div class="pop" role="dialog" aria-label="Rebuild the map">
				<p class="built">Built {BUILT.on}; {FRESH.length} sources added since.</p>
				{@render fields(2)}
				<Button variant="primary" size="lg" wide>Rebuild now</Button>
			</div>
		{/if}
	</span>
{:else if style === 'bar'}
	<div class="bar">
		<RefreshCw />
		<span class="bt"><b>{FRESH.length} sources added</b> since the map was built on {BUILT.on}.</span>
		<input class="dx-input" placeholder="Anything it should know (optional)" />
		<span class="effchip">Effort: Normal<ChevronDown /></span>
		<Button variant="primary" size="lg">Rebuild the map</Button>
	</div>
{:else}
	<section class="split">
		<h2 class="h">The map</h2>
		<p class="built">Built {BUILT.on} · {FRESH.length} new since</p>
		<span class="sb">
			<Button variant="secondary" size="lg">{#snippet icon()}<RefreshCw size={14} />{/snippet}Rebuild the map</Button>
			<button type="button" class="arrow" aria-expanded={ui.pop} aria-label="Options" onclick={() => (ui.pop = !ui.pop)}><ChevronDown /></button>
		</span>
		{#if ui.pop}<div class="fold">{@render fields(2)}</div>{/if}
	</section>
{/if}

<style>
	.h {
		margin: 0;
		font: 400 12.5px var(--dx-mono);
		color: var(--dx-ink-2);
	}
	.block,
	.card,
	.split {
		display: grid;
		gap: 10px;
		align-content: start;
	}
	.block {
		padding-block-start: 16px;
		border-block-start: 1px solid var(--dx-line);
	}
	.built {
		margin: 0;
		font-size: 13.5px;
		color: var(--dx-ink-2);
	}
	.built b {
		font-weight: 500;
		color: var(--dx-ink);
	}

	/* the Map card: what it is built on, what's new, the one primary on the page */
	.card {
		gap: 12px;
		padding: 16px;
		border: 1px solid var(--dx-line-2);
		background: linear-gradient(color-mix(in oklch, var(--dx-accent) 6%, transparent), transparent 60%), var(--dx-sunk);
	}
	.ch {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.ch :global(svg) {
		inline-size: 16px;
		block-size: 16px;
		color: var(--dx-accent-ink);
	}
	.ch h2 {
		margin: 0;
		font-family: var(--dx-pixel);
		font-weight: 400;
		font-size: 18px;
	}
	.new,
	.dot {
		margin-inline-start: auto;
		padding: 1px 7px;
		border: 1px solid color-mix(in oklch, var(--dx-accent) 50%, transparent);
		border-radius: var(--dx-r-sm);
		color: var(--dx-accent-ink);
		font: 11px var(--dx-mono);
	}
	.dot {
		margin-inline-start: 4px;
	}

	/* a button by the title, its pop-over */
	.hdr {
		position: relative;
		display: inline-block;
	}
	.pop {
		position: absolute;
		z-index: 6;
		inset-block-start: calc(100% + 8px);
		inset-inline-end: 0;
		display: grid;
		gap: 12px;
		inline-size: 380px;
		padding: 16px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane-2);
		box-shadow: 0 18px 48px -12px oklch(0 0 0 / 0.7);
	}

	/* the bar along the foot */
	.bar {
		display: flex;
		align-items: center;
		gap: 14px;
		padding: 12px 18px;
		border-block-start: 1px solid color-mix(in oklch, var(--dx-accent) 45%, transparent);
		background: var(--dx-pane-2);
		box-shadow: 0 -14px 40px -16px oklch(0 0 0 / 0.7);
	}
	.bar > :global(svg) {
		flex: none;
		inline-size: 16px;
		block-size: 16px;
		color: var(--dx-accent-ink);
	}
	.bt {
		white-space: nowrap;
		color: var(--dx-ink-2);
	}
	.bt b {
		font-weight: 500;
		color: var(--dx-ink);
	}
	.bar input {
		flex: 1;
		min-inline-size: 0;
	}
	.effchip {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 0 10px;
		block-size: 32px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		font: 12px var(--dx-mono);
		color: var(--dx-ink-2);
		white-space: nowrap;
	}
	.effchip :global(svg) {
		inline-size: 12px;
		block-size: 12px;
	}

	/* one button, the rest folded behind its arrow */
	.sb {
		display: flex;
	}
	.sb > :global(button:first-child) {
		flex: 1;
		border-start-end-radius: 0;
		border-end-end-radius: 0;
	}
	.arrow {
		display: grid;
		place-items: center;
		inline-size: 40px;
		border: 1px solid var(--dx-line-2);
		border-inline-start: 0;
		border-radius: 0 var(--dx-r) var(--dx-r) 0;
		background: none;
		color: var(--dx-ink-2);
		cursor: pointer;
	}
	.arrow[aria-expanded='true'] {
		color: var(--dx-ink);
		background: var(--dx-sunk);
	}
	.arrow :global(svg) {
		inline-size: 15px;
		block-size: 15px;
	}
	.fold {
		display: grid;
		gap: 12px;
		padding: 14px;
		border: 1px solid var(--dx-line-2);
		border-block-start: 0;
		margin-block-start: -10px;
		background: var(--dx-sunk);
	}
</style>
