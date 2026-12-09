<script lang="ts">
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import type { Confidence } from '#lib/api/bindings.ts';
	import { CONFIDENCES } from '#lib/model.ts';

	/**
	 * How sure, before seeing the answer: learnharness's rail with three stops (Guess, Unsure, Sure). The rail fills
	 * with the dither up to the chosen stop; keys 1/2/3 pick when `keys` is on (the parent routes them). Read-only
	 * shows the answered state. `large` runs the rail the full width of its container with bigger stops (review).
	 */
	let {
		value = $bindable(null),
		readonly = false,
		keys = true,
		label = 'How sure are you?',
		size = 'base',
		onchange
	}: { value?: Confidence | null; readonly?: boolean; keys?: boolean; label?: string; size?: 'base' | 'large'; onchange?: (c: Confidence) => void } = $props();

	const at = $derived(value === null ? -1 : CONFIDENCES.findIndex((c) => c.value === value));

	function pick(c: Confidence) {
		if (readonly) return;
		value = c;
		onchange?.(c);
	}
</script>

<div class="rail" class:readonly class:large={size === 'large'} role="radiogroup" aria-label={label}>
	<span class="dx-label head">{label}</span>
	<div class="track" aria-hidden="true">
		{#if at >= 0}
			<div class="fill" style:inline-size={`${(at / 2) * 100}%`}><DitherFill ramp="right" from={0.25} to={0.95} cell={2} colors={ink.sweep} /></div>
		{/if}
		{#each CONFIDENCES as _, i (i)}<span class="tick" class:on={i <= at} style:inset-inline-start={`${(i / 2) * 100}%`}></span>{/each}
	</div>
	<div class="stops">
		{#each CONFIDENCES as c, i (c.value)}
			<button
				type="button"
				role="radio"
				aria-checked={value === c.value}
				disabled={readonly && value !== c.value}
				class:on={value === c.value}
				style:justify-self={i === 0 ? 'start' : i === 2 ? 'end' : 'center'}
				onclick={() => pick(c.value)}
			>
				{#if keys && !readonly}<kbd>{c.key}</kbd>{/if}
				{c.label}
			</button>
		{/each}
	</div>
</div>

<style>
	.rail {
		display: grid;
		gap: 6px;
		max-inline-size: 420px;
	}
	.track {
		position: relative;
		block-size: 6px;
		margin-inline: 6px;
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line-2);
	}
	.fill {
		position: absolute;
		inset-block: 0;
		inset-inline-start: 0;
	}
	.tick {
		position: absolute;
		inset-block-start: -5px;
		inline-size: 9px;
		block-size: 14px;
		margin-inline-start: -4.5px;
		background: var(--dx-pane-solid);
		border: 1px solid var(--dx-line-3);
	}
	.tick.on {
		background: var(--dx-ink);
		border-color: var(--dx-ink);
	}
	.stops {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
	}
	button {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-block-size: var(--dx-tap);
		padding: 0 6px;
		background: none;
		border: 1px solid transparent;
		color: var(--dx-ink-3);
		font-family: var(--dx-sans);
		font-size: 13px;
		cursor: pointer;
	}
	button:hover:not(:disabled) {
		color: var(--dx-ink);
	}
	button.on {
		color: var(--dx-ink);
		border-color: var(--dx-line-2);
	}
	.readonly button {
		cursor: default;
	}
	button:disabled {
		opacity: 0.45;
	}
	.large {
		max-inline-size: none;
		gap: 10px;
	}
	.large .track {
		block-size: 10px;
		margin-inline: 10px;
	}
	.large .tick {
		inset-block-start: -6px;
		inline-size: 13px;
		block-size: 20px;
		margin-inline-start: -6.5px;
	}
	.large button {
		min-block-size: max(40px, var(--dx-tap));
		padding: 0 12px;
		font-size: 15px;
	}
</style>
