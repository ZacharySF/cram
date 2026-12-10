<script lang="ts">
	import DitherFill from './DitherFill.svelte';
	import { ink } from './theme.svelte.ts';

	/** A square checkbox, corners just softened: checked fills with the dither; the done line goes quiet, never struck red. */
	let {
		checked = $bindable(false),
		label,
		disabled = false,
		quietWhenDone = false,
		onchange
	}: { checked?: boolean; label: string; disabled?: boolean; quietWhenDone?: boolean; onchange?: (v: boolean) => void } = $props();
</script>

<label class="check" class:checked class:quiet={quietWhenDone} class:disabled>
	<input type="checkbox" bind:checked {disabled} onchange={() => onchange?.(checked)} />
	<span class="box" aria-hidden="true">
		{#if checked}<DitherFill ramp="flat" from={0.7} to={0.7} cell={2} fill={1} colors={[ink.accent]} />{/if}
	</span>
	<span class="text">{label}</span>
</label>

<style>
	.check {
		position: relative;
		display: flex;
		align-items: flex-start;
		gap: 10px;
		cursor: pointer;
		line-height: 1.5;
		min-block-size: 24px;
	}
	.check.disabled {
		cursor: not-allowed;
		opacity: 0.5;
	}
	input {
		position: absolute;
		opacity: 0;
		inline-size: 1px;
		block-size: 1px;
	}
	.box {
		position: relative;
		flex: none;
		inline-size: 15px;
		block-size: 15px;
		margin-block-start: 0.25em;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r-sm);
		background: var(--dx-sunk);
		overflow: hidden;
	}
	.checked .box {
		border-color: var(--dx-accent);
	}
	input:focus-visible + .box {
		outline: 1px solid var(--dx-accent-ink);
		outline-offset: 1px;
	}
	.quiet.checked .text {
		color: var(--dx-ink-3);
	}
</style>
