<script lang="ts">
	import Markdown from '#lib/components/Markdown.svelte';
	import type { Familiarity, Unit } from '#lib/api/bindings.ts';
	import { LEVELS } from '#lib/priming.ts';

	/**
	 * Every unit in scope, in learning order, with three buttons: Know it, Some of it, New. A choice saves at once.
	 * Self-sort shows what each unit covers and how far down the list the learner is; `brief` is the same list for
	 * changing a level after the questions (titles only).
	 */
	let {
		units,
		levels,
		onrate,
		brief = false
	}: { units: Unit[]; levels: ReadonlyMap<string, Familiarity | null>; onrate: (unitId: string, level: Familiarity) => void; brief?: boolean } = $props();

	const sorted = $derived(units.filter((u) => levels.get(u.id)).length);
</script>

{#if !brief}
	<p class="dx-hint lead">Go down the list. Know it comes off the plan after a short check; Some of it gets a refresher; New gets the full lesson. {sorted} of {units.length} sorted.</p>
{/if}
<ol class="list" class:brief>
	{#each units as u (u.id)}
		{@const level = levels.get(u.id) ?? null}
		<li class:done={!brief && !!level}>
			<div class="what">
				<strong>{u.title}</strong>
				{#if !brief && u.objectives.length}
					<ul class="objectives">
						{#each u.objectives as o, i (i)}<li><Markdown text={o} inline /></li>{/each}
					</ul>
				{/if}
			</div>
			<div class="levels" role="radiogroup" aria-label={`What you know of ${u.title}`}>
				{#each LEVELS as l (l.value)}
					<button type="button" role="radio" class={l.value} aria-checked={level === l.value} onclick={() => onrate(u.id, l.value)}>{l.label}</button>
				{/each}
			</div>
		</li>
	{/each}
</ol>

<style>
	.lead {
		font-size: 16px;
		line-height: 1.5;
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 8px;
	}
	.list > li {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(280px, 360px);
		align-items: center;
		gap: 12px 24px;
		padding: 18px 20px;
		border: 1px solid var(--dx-line);
		background: var(--dx-pane-solid);
	}
	.list.brief {
		gap: 4px;
	}
	.brief > li {
		padding: 10px 14px 10px 18px;
	}
	.list > li.done {
		background: var(--dx-sunk);
	}
	.what {
		display: grid;
		gap: 6px;
		min-inline-size: 0;
	}
	strong {
		font-size: 18px;
		font-weight: 600;
		line-height: 1.3;
	}
	.brief strong {
		font-size: 16px;
		font-weight: 500;
	}
	.objectives {
		margin: 0;
		padding-inline-start: 1.1em;
		font-size: 14.5px;
		line-height: 1.45;
		color: var(--dx-ink-2);
	}
	.levels {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 4px;
	}
	.levels button {
		min-block-size: 46px;
		padding: 0 8px;
		border: 1px solid var(--dx-line-2);
		background: none;
		font-size: 15px;
		color: var(--dx-ink-2);
		cursor: pointer;
	}
	.brief .levels button {
		min-block-size: var(--dx-tap);
		font-size: 14px;
	}
	.levels button:hover {
		border-color: var(--dx-line-3);
		color: var(--dx-ink);
	}
	.levels button[aria-checked='true'] {
		color: var(--dx-ink);
	}
	.levels .known[aria-checked='true'] {
		border-color: var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 16%, transparent);
	}
	.levels .partial[aria-checked='true'] {
		border-color: var(--dx-a3);
		background: color-mix(in oklch, var(--dx-a3) 14%, transparent);
	}
	.levels .new[aria-checked='true'] {
		border-color: var(--dx-ink-2);
		background: color-mix(in oklch, var(--dx-ink) 8%, transparent);
	}
	@media (max-width: 760px) {
		.list > li {
			grid-template-columns: 1fr;
			padding: 14px;
		}
		.brief > li {
			padding: 10px 12px;
			gap: 8px;
		}
		strong {
			font-size: 16.5px;
		}
	}
</style>
