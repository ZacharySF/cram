<script lang="ts">
	import Markdown from '#lib/components/Markdown.svelte';

	/**
	 * A multiple-choice card's choices before it turns: big numbers in the accent, the words beside them, no boxes. A
	 * click (or the parent's 1–9) picks one and can change it; the one picked has its number set solid in the accent.
	 * `bracket` writes the numbers as `[1]`, the terminal look's keys. The words take the size of the type around them.
	 */
	let {
		choices,
		picked = null,
		bracket = false,
		label = 'Pick one',
		onpick
	}: { choices: string[]; picked?: number | null; bracket?: boolean; label?: string; onpick: (i: number) => void } = $props();
</script>

<div class="choices" role="radiogroup" aria-label={label}>
	{#each choices as c, i (i)}
		<button type="button" role="radio" class="c" class:on={picked === i} aria-checked={picked === i} onclick={() => onpick(i)}>
			<span class="n dx-pixel" aria-hidden="true">{bracket ? `[${i + 1}]` : i + 1}</span>
			<span class="text"><Markdown text={c} inline /></span>
		</button>
	{/each}
</div>

<style>
	/* the numbers one column, the words the next, so every choice starts at the same line whatever its number's width */
	.choices {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 14px 18px;
		line-height: 1.35;
	}
	.c {
		grid-column: 1 / -1;
		display: grid;
		grid-template-columns: subgrid;
		align-items: baseline;
		padding: 0;
		background: none;
		border: 0;
		color: var(--dx-ink);
		font: inherit;
		text-align: start;
		cursor: pointer;
	}
	.n {
		min-inline-size: 1.6em;
		padding: 0.12em 0.3em;
		font-size: 1.05em;
		line-height: 1;
		text-align: center;
		color: var(--dx-accent-ink);
		border-radius: var(--dx-r-sm);
		transition: background 120ms var(--dx-ease);
	}
	.c:hover:not(.on) .n {
		background: color-mix(in oklch, var(--dx-accent) 16%, transparent);
	}
	.c.on .n {
		color: var(--dx-ground);
		background: var(--dx-accent);
	}
	.c:focus-visible {
		outline: 1px solid var(--dx-accent);
		outline-offset: 4px;
	}
	/* writers put figures in the prompt; one in a choice is a small still picture, as in ChoiceList */
	.text :global(.fig) {
		max-inline-size: 280px;
		margin: 6px 0 0;
		pointer-events: none;
	}
	.text :global(.fig .slide) {
		display: none;
	}
</style>
