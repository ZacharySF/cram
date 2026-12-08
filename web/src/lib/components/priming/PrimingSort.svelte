<script lang="ts">
	import Markdown from '#lib/components/Markdown.svelte';
	import type { Familiarity, Unit, UnitBelief } from '#lib/api/bindings.ts';
	import { LEVELS } from '#lib/priming.ts';

	/**
	 * Self-sort: every unit in scope, in learning order, with what it covers and three buttons. A choice saves at once
	 * and colours the map; nothing is final until "Done".
	 */
	let { units, beliefs, onrate }: { units: Unit[]; beliefs: UnitBelief[]; onrate: (unitId: string, level: Familiarity) => void } = $props();

	const levelOf = $derived(new Map(beliefs.map((b) => [b.unitId, b.level])));
	const sorted = $derived(units.filter((u) => levelOf.get(u.id)).length);
</script>

<p class="dx-hint">Go down the list. Know it comes off the plan after a short check; Some of it gets a refresher; New gets the full lesson. {sorted} of {units.length} sorted.</p>
<ol class="list">
	{#each units as u (u.id)}
		{@const level = levelOf.get(u.id) ?? null}
		<li class:done={!!level}>
			<div class="what">
				<strong>{u.title}</strong>
				{#if u.objectives.length}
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
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 6px;
	}
	.list > li {
		display: grid;
		gap: 10px;
		padding: 12px;
		border: 1px solid var(--dx-line);
		background: var(--dx-pane-solid);
	}
	.list > li.done {
		background: var(--dx-sunk);
	}
	.what {
		display: grid;
		gap: 4px;
	}
	strong {
		font-size: 15px;
		font-weight: 600;
	}
	.objectives {
		margin: 0;
		padding-inline-start: 1.1em;
		font-size: 13px;
		color: var(--dx-ink-2);
	}
	.levels {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 4px;
	}
	.levels button {
		min-block-size: var(--dx-tap);
		padding: 0 8px;
		border: 1px solid var(--dx-line-2);
		background: none;
		font-size: 13px;
		color: var(--dx-ink-2);
		cursor: pointer;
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
</style>
