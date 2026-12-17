<script lang="ts">
	import ChoiceList from '#lib/components/study/ChoiceList.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import type { ChoiceStyle } from './spec.ts';

	/**
	 * A multiple-choice card's choices, before the card turns, in one of the styles asked about. `rows` is the app's own
	 * ChoiceList (the quizzes' look); the others are drawn here. A click (or the screen's 1–4) picks one and can change
	 * it. `bracket` writes the keys as `[1]` (the terminal look).
	 */
	let {
		choices,
		style,
		picked,
		bracket = false,
		onpick
	}: { choices: string[]; style: Exclude<ChoiceStyle, 'bullets'>; picked: number | null; bracket?: boolean; onpick: (i: number) => void } = $props();

	const letter = (i: number) => String.fromCharCode(65 + i);
</script>

{#if style === 'rows'}
	<div class="rows">
		<ChoiceList {choices} {picked} label="Pick one" onpick={onpick} />
	</div>
{:else}
	<div class="choices {style}" role="radiogroup" aria-label="Pick one">
		{#each choices as c, i (i)}
			<button type="button" role="radio" class="c dx-dith" class:on={picked === i} aria-checked={picked === i} onclick={() => onpick(i)}>
				{#if style === 'tiles'}
					<span class="tilehead"><span class="big dx-pixel">{letter(i)}</span><kbd>{i + 1}</kbd></span>
				{:else if style === 'grid'}
					<span class="badge">{letter(i)}</span>
				{:else if style === 'pills'}
					<span class="dot">{letter(i)}</span>
				{:else if style === 'radio'}
					<span class="ring" aria-hidden="true"></span>
				{:else if style === 'numbered'}
					<span class="n dx-pixel">{bracket ? `[${i + 1}]` : i + 1}</span>
				{:else}
					<kbd>{i + 1}</kbd>
				{/if}
				<span class="text"><Markdown text={c} inline /></span>
				{#if style === 'grid'}<kbd class="corner">{i + 1}</kbd>{/if}
			</button>
		{/each}
	</div>
{/if}

<style>
	/* the app's ChoiceList, at the card's choice size */
	.rows :global(.choices) {
		gap: 8px;
	}
	.rows :global(.choices .row) {
		font-size: var(--rc-c);
		line-height: 1.35;
		padding: 12px 16px;
		gap: 16px;
	}
	.rows :global(.choices .key) {
		min-inline-size: 26px;
		block-size: 26px;
		font-size: 12px;
	}

	.choices {
		display: grid;
		gap: 10px;
		font-size: var(--rc-c);
		line-height: 1.35;
	}
	.c {
		position: relative;
		display: flex;
		align-items: center;
		gap: 14px;
		padding: 0;
		background: none;
		border: 0;
		color: var(--dx-ink);
		font: inherit;
		text-align: start;
		cursor: pointer;
	}
	.text {
		flex: 1;
		min-inline-size: 0;
	}
	kbd {
		flex: none;
	}

	/* lettered key tiles: four across, the letter big, the key in the corner */
	.tiles {
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 12px;
	}
	.tiles .c {
		flex-direction: column;
		align-items: stretch;
		gap: 12px;
		padding: 14px 16px 18px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
	}
	.tilehead {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	.big {
		font-size: 30px;
		line-height: 1;
		color: var(--dx-ink-3);
	}
	.tiles .c.on .big {
		color: var(--dx-accent-ink);
	}

	/* two by two */
	.grid {
		grid-template-columns: 1fr 1fr;
		gap: 12px;
	}
	.grid .c {
		align-items: flex-start;
		padding: 16px 44px 18px 16px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
	}
	.badge,
	.dot {
		flex: none;
		display: inline-grid;
		place-items: center;
		inline-size: 1.5em;
		block-size: 1.5em;
		font-family: var(--dx-mono);
		font-size: 0.7em;
		color: var(--dx-ink-2);
		border: 1px solid var(--dx-line-3);
		border-radius: var(--dx-r-sm);
	}
	.grid .badge {
		margin-block-start: 0.15em;
	}
	.corner {
		position: absolute;
		inset-block-start: 12px;
		inset-inline-end: 12px;
	}

	/* pills, wrapping like words */
	.pills {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
	}
	.pills .c {
		padding: 8px 20px 8px 8px;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		background: var(--dx-sunk);
	}
	.pills .dot {
		border-radius: 999px;
	}
	.pills .c::before {
		border-radius: 999px;
	}

	/* radio rows: no boxes, a hairline between */
	.ring {
		flex: none;
		inline-size: 18px;
		block-size: 18px;
		border: 1.5px solid var(--dx-line-3);
		border-radius: 999px;
	}
	.choices.radio {
		gap: 0;
	}
	.choices.radio .c {
		padding: 12px 4px;
		border-block-end: 1px solid var(--dx-line);
	}
	.choices.radio .c:first-child {
		border-block-start: 1px solid var(--dx-line);
	}
	.c.on .ring {
		border-color: var(--dx-accent);
		background: radial-gradient(circle, var(--dx-accent) 0 4px, transparent 4.5px);
	}

	/* numbered in the accent */
	.numbered {
		gap: 14px;
	}
	.numbered .c {
		align-items: baseline;
		gap: 18px;
	}
	.n {
		flex: none;
		min-inline-size: 1.6em;
		padding: 0.12em 0.3em;
		font-size: 1.05em;
		line-height: 1;
		text-align: center;
		color: var(--dx-accent-ink);
		border-radius: var(--dx-r-sm);
	}
	.numbered .c.on .n {
		color: var(--dx-on-accent, var(--dx-ground));
		background: var(--dx-accent);
	}

	/* cards that lift on hover */
	.lift {
		gap: 14px;
	}
	.lift .c {
		padding: 18px 22px;
		border: 1px solid var(--dx-line-2);
		border-radius: 6px;
		background: color-mix(in oklch, var(--dx-ink) 6%, var(--dx-pane-solid));
		box-shadow: 0 0 0 0 transparent;
		transition:
			translate 160ms var(--dx-ease),
			border-color 160ms var(--dx-ease),
			box-shadow 160ms var(--dx-ease);
	}
	.lift .c:hover,
	.lift .c.on {
		translate: 0 -4px;
		border-color: var(--dx-line-3);
		box-shadow: 0 6px 0 -1px color-mix(in oklch, var(--dx-accent) 30%, var(--dx-ground));
	}
	.lift .c::before {
		border-radius: 6px;
	}

	/* the one picked, in every boxed style */
	.tiles .c.on,
	.grid .c.on,
	.pills .c.on,
	.lift .c.on {
		border-color: var(--dx-accent);
	}
	.c.on .badge,
	.c.on .dot,
	.c.on kbd {
		border-color: var(--dx-accent);
		color: var(--dx-ink);
	}
	.tiles .c:hover:not(.on),
	.grid .c:hover:not(.on),
	.pills .c:hover:not(.on) {
		border-color: var(--dx-line-3);
	}
	/* rows without a box show no dither foot */
	.radio .c::before,
	.numbered .c::before {
		display: none;
	}
</style>
