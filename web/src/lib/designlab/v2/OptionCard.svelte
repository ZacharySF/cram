<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Maximize from '@lucide/svelte/icons/maximize';
	import MessageSquarePlus from '@lucide/svelte/icons/message-square-plus';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { commenting } from './comments.svelte.ts';
	import Explain from './Explain.svelte';
	import Frame from './Frame.svelte';
	import Pins from './Pins.svelte';
	import type { LabOption, LabQuestion } from './types.ts';

	/**
	 * One option to pick. The whole card is the pick button (its live mock is a picture here); the pins on its mock,
	 * "Look closer", "Comment on B" and the comment field sit on top and never pick. In Comment mode (or with Alt) a
	 * click on the mock drops a pin and a click elsewhere on the card opens its comment. Picked: an accent frame, the
	 * dither rising and a Picked badge; once something else is picked, the rest step back.
	 */
	let {
		key,
		option,
		question,
		picked,
		dim,
		frameHeight,
		comment,
		onpick,
		oncloser,
		oncomment
	}: {
		key: string;
		option: LabOption;
		question: LabQuestion;
		picked: boolean;
		dim: boolean;
		frameHeight: string;
		/** The saved comment on this option as a whole; '' when none. */
		comment: string;
		onpick: () => void;
		oncloser: () => void;
		oncomment: (text: string) => void;
	} = $props();

	let writing = $state(false);
</script>

<article class="card dx-pane" class:picked class:dim class:commenting={commenting.on} data-option={option.id}>
	{#if picked}<DitherFill ramp="up" from={-0.7} to={0.22} cell={3} />{/if}
	<header>
		<span class="letter dx-pixel">{option.id}</span>
		<h3>{option.name}</h3>
		{#if option.recommended}<span class="badge rec dx-label">Recommended</span>{/if}
		{#if picked}<span class="badge on dx-mono"><Check />Picked</span>{/if}
	</header>
	{#if option.why}<p class="why">{option.why}</p>{/if}
	{#if option.preview}
		<Frame {option} canvas={question.canvas} height={frameHeight}>
			{#snippet overlay()}<Pins {key} option={option.id} surface="card" />{/snippet}
		</Frame>
	{/if}
	{#if option.explain || option.diagram}
		{#if option.preview}
			<Explain {option} />
		{:else}
			<div class="surface"><Explain {option} /><Pins {key} option={option.id} surface="card" /></div>
		{/if}
	{/if}
	<div class="acts">
		<span class="hint dx-mono">
			{#if commenting.on}Click the {option.preview ? 'mock' : 'explanation'} to pin a comment
			{:else if picked}<Check />Picked · click to unpick
			{:else}Click to pick {option.id}{/if}
		</span>
		<button class="act dx-mono" type="button" onclick={oncloser}><Maximize />Look closer</button>
		<button class="act dx-mono" type="button" aria-expanded={writing || !!comment} onclick={() => (writing = true)}>
			<MessageSquarePlus />Comment on {option.id}
		</button>
	</div>
	{#if writing || comment}
		<input
			class="say"
			type="text"
			maxlength={2000}
			placeholder={`Your comment on ${option.id} · Enter saves, Esc cancels`}
			aria-label={`Comment on ${option.id}: ${option.name}`}
			value={comment}
			onkeydown={(e) => {
				if (e.key === 'Enter') e.currentTarget.blur();
				else if (e.key === 'Escape') {
					e.currentTarget.value = comment;
					e.currentTarget.blur();
				} else return;
				e.preventDefault();
			}}
			onblur={(e) => {
				writing = false;
				if (e.currentTarget.value.trim() !== comment) oncomment(e.currentTarget.value);
			}}
			{@attach (el) => {
				if (writing) el.focus();
			}}
		/>
	{/if}
	<button
		class="hit"
		type="button"
		aria-pressed={picked}
		aria-label={`${option.id}: ${option.name}`}
		onclick={(e) => (commenting.on || e.altKey ? (writing = true) : onpick())}
	></button>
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
	.commenting .hit {
		cursor: text;
	}
	/* An explanation pins can sit on: above the pick button like a preview, clicks passing through to it. */
	.surface {
		position: relative;
		z-index: 2;
		pointer-events: none;
	}
	.acts {
		position: relative;
		z-index: 2;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		margin-block-start: auto;
		pointer-events: none;
	}
	.hint {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		margin-inline-end: auto;
		padding: 4px 8px;
		background: var(--dx-pane);
		border-radius: var(--dx-r-sm);
		font-size: 12px;
		color: var(--dx-ink-3);
		transition: color 120ms var(--dx-ease);
	}
	.card:hover .hint,
	.card:has(.hit:focus-visible) .hint,
	.picked .hint {
		color: var(--dx-accent-ink);
	}
	.hint :global(svg) {
		inline-size: 13px;
		block-size: 13px;
	}
	.act {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 5px 10px;
		font-size: 12px;
		color: var(--dx-ink);
		background: var(--dx-pane-2);
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		cursor: pointer;
		pointer-events: auto;
	}
	.act:hover,
	.act:focus-visible {
		border-color: var(--dx-accent-ink);
		outline: none;
	}
	.act :global(svg) {
		inline-size: 13px;
		block-size: 13px;
	}
	.say {
		position: relative;
		z-index: 2;
		min-block-size: 36px;
		padding: 0 10px;
		font: inherit;
		font-size: 14px;
		color: var(--dx-ink);
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
	}
	.say::placeholder {
		color: var(--dx-ink-3);
	}
	.say:focus {
		outline: none;
		border-color: var(--dx-accent-ink);
	}
</style>
