<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Maximize from '@lucide/svelte/icons/maximize';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import Explain from './Explain.svelte';
	import Frame from './Frame.svelte';
	import type { LabOption, LabQuestion } from './types.ts';

	/**
	 * One option to pick. The whole card is the pick button (its live mock is a picture here); "Look closer" sits on
	 * top and opens the mock large without picking. Picked: an accent frame, the dither rising and a Picked badge;
	 * once something else is picked, the rest step back.
	 */
	let {
		option,
		question,
		picked,
		dim,
		frameHeight,
		onpick,
		oncloser
	}: {
		option: LabOption;
		question: LabQuestion;
		picked: boolean;
		dim: boolean;
		frameHeight: string;
		onpick: () => void;
		oncloser: () => void;
	} = $props();
</script>

<article class="card dx-pane" class:picked class:dim data-option={option.id}>
	{#if picked}<DitherFill ramp="up" from={-0.7} to={0.22} cell={3} />{/if}
	<header>
		<span class="letter dx-pixel">{option.id}</span>
		<h3>{option.name}</h3>
		{#if option.recommended}<span class="badge rec dx-label">Recommended</span>{/if}
		{#if picked}<span class="badge on dx-mono"><Check />Picked</span>{/if}
	</header>
	{#if option.why}<p class="why">{option.why}</p>{/if}
	{#if option.preview}
		<div class="shot">
			<Frame {option} canvas={question.canvas} height={frameHeight} />
			<button class="closer dx-mono" type="button" onclick={oncloser}><Maximize />Look closer</button>
		</div>
	{/if}
	{#if option.explain || option.diagram}<Explain {option} />{/if}
	<button class="hit" type="button" aria-pressed={picked} aria-label={`${option.id}: ${option.name}`} onclick={onpick}></button>
</article>

<style>
	.card {
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding: 16px;
		border-color: var(--dx-line-2);
		border-radius: 0;
		isolation: isolate;
		transition:
			opacity 160ms var(--dx-ease),
			border-color 160ms var(--dx-ease);
	}
	.card:hover {
		border-color: var(--dx-line-3);
	}
	.card:has(.hit:focus-visible) {
		outline: 1px solid var(--dx-accent-ink);
		outline-offset: 2px;
	}
	.card.picked {
		border-color: var(--dx-accent-ink);
		box-shadow:
			0 0 0 1px var(--dx-accent-ink),
			0 0 0 5px color-mix(in oklch, var(--dx-accent) 22%, transparent);
	}
	.card.dim {
		opacity: 0.55;
	}
	.card.dim:hover {
		opacity: 0.85;
	}
	header {
		display: flex;
		align-items: center;
		gap: 12px;
		min-block-size: 32px;
	}
	.letter {
		display: grid;
		place-items: center;
		inline-size: 32px;
		block-size: 32px;
		flex: none;
		font-size: 20px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		color: var(--dx-ink-2);
	}
	.picked .letter {
		background: var(--dx-accent-ink);
		border-color: var(--dx-accent-ink);
		color: var(--dx-ground);
	}
	h3 {
		margin: 0;
		font-size: 17px;
		font-weight: 600;
		line-height: 1.25;
		flex: 1;
	}
	.badge {
		flex: none;
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 2px 8px;
		border-radius: var(--dx-r-sm);
		white-space: nowrap;
	}
	.rec {
		color: var(--dx-accent-ink);
		border: 1px solid color-mix(in oklch, var(--dx-accent-ink) 50%, transparent);
	}
	.on {
		font-size: 12px;
		font-weight: 600;
		color: var(--dx-ground);
		background: var(--dx-accent-ink);
	}
	.on :global(svg) {
		inline-size: 13px;
		block-size: 13px;
	}
	.why {
		color: var(--dx-ink-2);
		font-size: 14px;
		margin-block-start: -4px;
	}
	.hit {
		position: absolute;
		inset: 0;
		z-index: 1;
		margin: 0;
		padding: 0;
		background: none;
		border: 0;
		cursor: pointer;
	}
	.hit:focus-visible {
		outline: none;
	}
	.shot {
		position: relative;
	}
	.closer {
		position: absolute;
		z-index: 2;
		inset-block-start: 10px;
		inset-inline-end: 10px;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 5px 10px;
		font-size: 12px;
		color: var(--dx-ink);
		background: var(--dx-pane-2);
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		cursor: zoom-in;
		opacity: 0.85;
	}
	.closer:hover,
	.closer:focus-visible {
		opacity: 1;
		border-color: var(--dx-line-3);
	}
	.closer :global(svg) {
		inline-size: 13px;
		block-size: 13px;
	}
</style>
