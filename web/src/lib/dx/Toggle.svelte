<script lang="ts">
	import DitherFill from './DitherFill.svelte';
	import { ink } from './theme.svelte.ts';

	/** A square switch, corners just softened: on, the track fills with the dither sweep and the block moves right. */
	let {
		checked = $bindable(false),
		label,
		hint,
		disabled = false,
		onchange
	}: { checked?: boolean; label: string; hint?: string; disabled?: boolean; onchange?: (v: boolean) => void } = $props();
</script>

<label class="toggle" class:disabled>
	<button
		type="button"
		role="switch"
		aria-checked={checked}
		{disabled}
		onclick={() => {
			checked = !checked;
			onchange?.(checked);
		}}
	>
		{#if checked}<DitherFill ramp="right" from={0.15} to={0.85} cell={2} colors={ink.sweep} />{/if}
		<span class="knob" class:on={checked}></span>
	</button>
	<span class="text">
		<span>{label}</span>
		{#if hint}<span class="dx-hint">{hint}</span>{/if}
	</span>
</label>

<style>
	.toggle {
		display: inline-flex;
		align-items: flex-start;
		gap: 12px;
		font-size: 13.5px;
		color: var(--dx-ink);
		min-block-size: var(--dx-tap);
		cursor: pointer;
	}
	.toggle.disabled {
		opacity: 0.5;
	}
	.text {
		display: grid;
		gap: 2px;
		padding-block-start: 1px;
	}
	button {
		position: relative;
		isolation: isolate;
		flex: none;
		overflow: hidden;
		inline-size: 36px;
		block-size: 18px;
		margin-block-start: 2px;
		padding: 0;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
		cursor: pointer;
	}
	button[aria-checked='true'] {
		border-color: var(--dx-accent);
	}
	button:disabled {
		cursor: not-allowed;
	}
	.knob {
		position: absolute;
		inset-block: 2px;
		inset-inline-start: 2px;
		inline-size: 12px;
		border-radius: 2px;
		background: var(--dx-ink-3);
		transition: translate 180ms var(--dx-ease);
	}
	.knob.on {
		translate: 18px 0;
		background: var(--dx-ink);
	}
</style>
