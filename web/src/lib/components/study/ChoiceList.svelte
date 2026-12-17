<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import X from '@lucide/svelte/icons/x';
	import Markdown from '#lib/components/Markdown.svelte';

	/**
	 * The choices of a multiple choice question, in our look: square rows, a key badge, faint dither on hover and the
	 * accent dither rising on the one picked. Before the reveal a click (or the parent's 1–9) picks, and can change.
	 * Once `revealed`, they stop taking clicks: the right one is solid in the right colour (purple) with a check, a
	 * wrong pick dashed in the wrong colour (orange) with a cross, and each says "Right answer" / "Your pick".
	 */
	let {
		choices,
		picked = $bindable(null),
		right = null,
		revealed = false,
		disabled = false,
		label = 'Choices',
		onpick
	}: {
		choices: string[];
		picked?: number | null;
		right?: number | null;
		revealed?: boolean;
		disabled?: boolean;
		label?: string;
		onpick?: (i: number) => void;
	} = $props();

	function pick(i: number) {
		if (revealed || disabled) return;
		picked = i;
		onpick?.(i);
	}
</script>

{#if revealed}
	<ul class="choices" aria-label={label}>
		{#each choices as c, i (i)}
			{@const mine = picked === i}
			<li class="row" class:right={right === i} class:mine class:missed={mine && right !== null && right !== i}>
				<kbd class="key">{i < 9 ? i + 1 : String.fromCharCode(65 + i)}</kbd>
				<span class="text"><Markdown text={c} inline /></span>
				<span class="tags">
					{#if right === i}<span class="tag dx-label good"><Check size={13} aria-hidden="true" />Right answer</span>{/if}
					{#if mine}<span class="tag dx-label" class:bad={right !== null && right !== i}>{#if right !== null && right !== i}<X size={13} aria-hidden="true" />{/if}Your pick</span>{/if}
				</span>
			</li>
		{/each}
	</ul>
{:else}
	<div class="choices" role="radiogroup" aria-label={label}>
		{#each choices as c, i (i)}
			<button type="button" role="radio" class="row dx-dith" class:on={picked === i} aria-checked={picked === i} {disabled} onclick={() => pick(i)}>
				<kbd class="key">{i < 9 ? i + 1 : String.fromCharCode(65 + i)}</kbd>
				<span class="text"><Markdown text={c} inline /></span>
			</button>
		{/each}
	</div>
{/if}

<style>
	.choices {
		display: grid;
		gap: 4px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.row {
		position: relative;
		isolation: isolate;
		display: flex;
		align-items: center;
		gap: 12px;
		min-block-size: var(--dx-tap);
		padding: 8px 12px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
		color: var(--dx-ink);
		font: inherit;
		font-size: 15px;
		text-align: start;
	}
	button.row {
		cursor: pointer;
	}
	button.row:hover {
		border-color: var(--dx-line-3);
	}
	button.row.on {
		border-color: var(--dx-accent);
	}
	button.row:disabled {
		cursor: default;
		opacity: 0.6;
	}
	.key {
		flex: none;
		display: inline-grid;
		place-items: center;
		min-inline-size: 22px;
		block-size: 22px;
		border: 1px solid var(--dx-line-3);
		border-radius: var(--dx-r-sm);
		font-family: var(--dx-mono);
		font-size: 11px;
		color: var(--dx-ink-2);
		background: var(--dx-pane-solid);
	}
	.on .key {
		border-color: var(--dx-accent);
		color: var(--dx-ink);
	}
	.text {
		flex: 1;
		min-inline-size: 0;
	}
	/* writers put figures in the prompt (the server refuses one in a choice); one that got here anyway is a small
	   still picture: a click on it picks the row, and it has no slider or readout of its own */
	.text :global(.fig) {
		max-inline-size: 280px;
		margin: 6px 0 0;
		pointer-events: none;
	}
	.text :global(.fig .slide) {
		display: none;
	}
	li.row {
		color: var(--dx-ink-3);
	}
	li.row.right {
		color: var(--dx-ink);
		border-color: var(--dx-right);
		background: color-mix(in oklab, var(--dx-right) 16%, var(--dx-sunk));
	}
	li.row.right .key {
		border-color: var(--dx-right);
		color: var(--dx-ink);
	}
	li.row.mine {
		color: var(--dx-ink-2);
	}
	li.row.missed {
		border-style: dashed;
		border-color: var(--dx-wrong);
		background: color-mix(in oklab, var(--dx-wrong) 10%, var(--dx-sunk));
	}
	li.row.missed .key {
		border-style: dashed;
		border-color: var(--dx-wrong);
	}
	.tags {
		display: flex;
		gap: 8px;
		margin-inline-start: auto;
	}
	.tag {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		white-space: nowrap;
	}
	.tag.good {
		color: var(--dx-right-ink);
	}
	.tag.bad {
		color: var(--dx-wrong-ink);
	}
</style>
