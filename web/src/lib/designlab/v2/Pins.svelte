<script lang="ts">
	import Trash from '@lucide/svelte/icons/trash-2';
	import { pins } from './answers.ts';
	import { commenting, type Surface } from './comments.svelte.ts';
	import { lab } from './store.svelte.ts';

	/**
	 * The pins on one option's preview (or explanation), laid over it as fractions of its box so they move and scale
	 * with the mock. Hovering a pin shows its words, clicking one edits or deletes it, and in Comment mode (or with
	 * Alt) a click anywhere on the box starts a new one there (Lab.svelte catches that click). Nothing here picks.
	 */
	let { key, option, surface }: { key: string; option: string; surface: Surface } = $props();

	const mine = $derived(pins(lab.doc.answers[key], option));
	const draft = $derived.by(() => {
		const d = commenting.draft;
		return d && d.key === key && d.option === option && d.surface === surface ? d : null;
	});
	const next = $derived(pins(lab.doc.answers[key]).length + 1);

	function keys(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			e.preventDefault();
			e.stopPropagation();
			commenting.cancel();
		}
	}
</script>

<div
	class="board"
	class:on={commenting.on}
	data-pinboard
	data-key={key}
	data-option={option}
	data-surface={surface}
	title={commenting.on ? `Click to pin a comment on ${option}` : undefined}
>
	{#each mine as p (p.index)}
		{@const editing = draft?.index === p.index}
		<button
			type="button"
			class="pin dx-mono"
			class:editing
			data-pin-ui
			style:left={`${p.x * 100}%`}
			style:top={`${p.y * 100}%`}
			aria-label={`Pin ${p.number} on ${option}: ${p.text}. Click to edit`}
			onclick={(e) => {
				e.stopPropagation();
				commenting.open({ key, option, surface, x: p.x, y: p.y, index: p.index, text: p.text, was: p.text });
			}}
		>
			{p.number}
			{#if !editing}<span class="tip" class:left={p.x > 0.6} class:up={p.y > 0.7}>{p.text}</span>{/if}
		</button>
	{/each}
	{#if draft}
		{#if draft.index === null}
			<span class="pin new dx-mono" style:left={`${draft.x * 100}%`} style:top={`${draft.y * 100}%`}>{next}</span>
		{/if}
		<form
			class="box dx-pane dx-raised"
			class:left={draft.x > 0.6}
			class:up={draft.y > 0.7}
			data-pin-ui
			style:left={`${draft.x * 100}%`}
			style:top={`${draft.y * 100}%`}
			onsubmit={(e) => {
				e.preventDefault();
				commenting.save();
			}}
		>
			<input
				type="text"
				maxlength={2000}
				placeholder="Your comment · Enter saves, Esc cancels"
				aria-label={`Comment on ${option} here`}
				bind:value={draft.text}
				onkeydown={keys}
				onblur={() => commenting.save()}
				{@attach (el) => el.focus({ preventScroll: true })}
			/>
			{#if draft.index !== null}
				<button
					type="button"
					class="del"
					aria-label="Delete this pin"
					onpointerdown={(e) => e.preventDefault()}
					onclick={() => commenting.remove()}><Trash /></button
				>
			{/if}
		</form>
	{/if}
</div>

<style>
	.board {
		position: absolute;
		inset: 0;
		z-index: 2;
		pointer-events: none;
	}
	.board.on {
		pointer-events: auto;
		cursor: crosshair;
		outline: 1px dashed color-mix(in oklch, var(--dx-accent-ink) 70%, transparent);
		outline-offset: -1px;
	}
	.pin {
		position: absolute;
		z-index: 1;
		display: grid;
		place-items: center;
		inline-size: 24px;
		block-size: 24px;
		margin: 0;
		padding: 0;
		translate: 0 -100%;
		font-size: 12px;
		font-weight: 700;
		color: var(--dx-ground);
		background: var(--dx-accent-ink);
		border: 2px solid var(--dx-ground);
		border-radius: 50% 50% 50% 0;
		box-shadow: 0 2px 6px rgb(0 0 0 / 0.45);
		pointer-events: auto;
		cursor: pointer;
	}
	.pin.new {
		opacity: 0.7;
		pointer-events: none;
	}
	.pin:hover,
	.pin:focus-visible,
	.pin.editing {
		z-index: 3;
		outline: 2px solid var(--dx-ink);
		outline-offset: 1px;
	}
	.tip {
		position: absolute;
		inset-block-start: calc(100% + 6px);
		inset-inline-start: 0;
		inline-size: max-content;
		max-inline-size: 280px;
		padding: 6px 9px;
		font-size: 13px;
		line-height: 1.35;
		font-weight: 400;
		text-align: start;
		white-space: normal;
		color: var(--dx-ink);
		background: var(--dx-pane-2);
		border: 1px solid var(--dx-line-3);
		border-radius: var(--dx-r);
		box-shadow: 0 4px 14px rgb(0 0 0 / 0.4);
		opacity: 0;
		visibility: hidden;
		pointer-events: none;
		transition: opacity 120ms var(--dx-ease);
	}
	.tip.left {
		inset-inline-start: auto;
		inset-inline-end: 0;
	}
	.tip.up {
		inset-block-start: auto;
		inset-block-end: calc(100% + 6px);
	}
	.pin:hover .tip,
	.pin:focus-visible .tip {
		opacity: 1;
		visibility: visible;
	}
	.box {
		position: absolute;
		z-index: 4;
		display: flex;
		gap: 6px;
		inline-size: min(320px, 80vw);
		margin: 16px 0 0 -12px;
		padding: 6px;
		pointer-events: auto;
		cursor: auto;
	}
	.box.left {
		translate: -100% 0;
		margin-inline-start: 12px;
	}
	.box.up {
		translate: 0 -100%;
		margin-block-start: -16px;
	}
	.box.left.up {
		translate: -100% -100%;
	}
	.box input {
		flex: 1;
		min-inline-size: 0;
		min-block-size: 34px;
		padding: 0 10px;
		font: inherit;
		font-size: 14px;
		color: var(--dx-ink);
		background: var(--dx-sunk);
		border: 1px solid var(--dx-accent-ink);
		border-radius: var(--dx-r);
	}
	.box input:focus {
		outline: none;
	}
	.del {
		display: grid;
		place-items: center;
		inline-size: 34px;
		background: none;
		color: var(--dx-ink-2);
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		cursor: pointer;
	}
	.del:hover {
		color: oklch(0.8 0.12 var(--dx-wrong-h));
		border-color: currentColor;
	}
	.del :global(svg) {
		inline-size: 15px;
		block-size: 15px;
	}
</style>
