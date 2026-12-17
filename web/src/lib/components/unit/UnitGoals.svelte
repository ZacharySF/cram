<script lang="ts">
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Markdown from '#lib/components/Markdown.svelte';
	import { bandMask } from '#lib/components/exam/band.ts';
	import type { ReadinessBand } from '#lib/api/bindings.ts';
	import { goalCounts, type GoalRow } from './goals.ts';
	import { jump } from './jump.ts';
	import { foldOpen } from './fold.ts';

	/**
	 * A unit's goals, folded under one line (Goals · N; open or folded is kept on this device). Open: how many are
	 * strong, shaky and new, then each goal with how well you know it from your graded answers, as on the Exam prep
	 * road. A goal the notes have a part for goes to that part; one without is plain text.
	 */
	let { rows }: { rows: GoalRow[] } = $props();
	const id = $props.id();

	const KEY = 'cram.unit.goals';
	let open = $state(foldOpen(localStorage.getItem(KEY)));
	$effect(() => localStorage.setItem(KEY, open ? 'open' : 'folded'));

	const WORD: Record<ReadinessBand, string> = { strong: 'strong', shaky: 'shaky', notStarted: 'new' };
</script>

{#snippet goal(g: GoalRow)}
	<span class="band {g.band}" style:mask={bandMask(g.band)} aria-hidden="true"></span>
	<span class="t"><Markdown text={g.text} inline /></span>
	<span class="word {g.band}">{WORD[g.band]}</span>
{/snippet}

<div class="goals">
	<div class="head">
		<button type="button" class="fold" aria-expanded={open} aria-controls={id} onclick={() => (open = !open)}><ChevronRight class={open ? 'down' : ''} aria-hidden="true" />Goals · {rows.length}</button>
		{#if open}<span class="count">{goalCounts(rows)}</span>{/if}
	</div>
	{#if open}
		<ul {id}>
			{#each rows as g, i (i)}
				<li>
					{#if g.part}<a class="row" href="#{g.part}" onclick={jump}>{@render goal(g)}</a>{:else}<span class="row">{@render goal(g)}</span>{/if}
				</li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.goals {
		display: grid;
		gap: 6px;
		font-size: 13.5px;
	}
	.head {
		display: flex;
		align-items: baseline;
		flex-wrap: wrap;
		gap: 4px 14px;
	}
	.fold {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 4px 0;
		border: 0;
		background: none;
		color: var(--dx-ink-2);
		font: 12px var(--dx-mono);
		cursor: pointer;
	}
	.fold:hover {
		color: var(--dx-ink);
	}
	.fold :global(svg) {
		inline-size: 14px;
		block-size: 14px;
		transition: transform 0.15s;
	}
	.fold :global(svg.down) {
		transform: rotate(90deg);
	}
	.count {
		font: 12px var(--dx-mono);
		color: var(--dx-ink-3);
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0 0 4px 20px;
		display: grid;
		gap: 2px;
		max-inline-size: 760px;
	}
	.row {
		display: flex;
		align-items: baseline;
		gap: 10px;
		padding: 4px 6px;
		margin-inline: -6px;
		border-radius: var(--dx-r);
		color: var(--dx-ink-2);
		line-height: 1.4;
		text-decoration: none;
	}
	a.row:hover {
		color: var(--dx-ink);
		background: var(--dx-sunk);
	}
	span.row {
		color: var(--dx-ink-3);
	}
	.t {
		flex: 1;
		min-inline-size: 0;
	}
	/* strong and shaky wear the Exam prep road's dither; new is a short dash, never an empty box */
	.band {
		flex: none;
		inline-size: 10px;
		block-size: 10px;
		background: var(--dx-accent);
	}
	.band.notStarted {
		block-size: 2px;
		background: var(--dx-line-3);
		transform: translateY(-3px);
	}
	.word {
		flex: none;
		font: 11px var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.word.strong {
		color: var(--dx-accent-ink);
	}
	.word.shaky {
		color: var(--dx-ink-2);
	}
</style>
