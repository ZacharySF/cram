<script lang="ts" generics="T extends string">
	import DitherFill from './DitherFill.svelte';
	import { ink } from './theme.svelte.ts';

	/** A pill row of pill choices; the chosen one holds a dither. Arrow keys move the choice (a radio group). */
	let {
		options,
		value = $bindable(),
		label,
		onchange
	}: { options: readonly { value: T; label: string }[]; value: T; label: string; onchange?: (v: T) => void } = $props();

	function pick(v: T) {
		value = v;
		onchange?.(v);
	}
	function key(e: KeyboardEvent, i: number) {
		const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
		if (!d) return;
		e.preventDefault();
		const next = options[(i + d + options.length) % options.length];
		pick(next.value);
		const group = (e.currentTarget as HTMLElement).parentElement;
		(group?.children[(i + d + options.length) % options.length] as HTMLElement | undefined)?.focus();
	}
</script>

<div class="seg" role="radiogroup" aria-label={label}>
	{#each options as o, i (o.value)}
		<button
			type="button"
			role="radio"
			aria-checked={value === o.value}
			tabindex={value === o.value ? 0 : -1}
			class:on={value === o.value}
			onclick={() => pick(o.value)}
			onkeydown={(e) => key(e, i)}
		>
			{#if value === o.value}<DitherFill ramp="up" from={-0.2} to={0.6} cell={2} colors={[ink.accent]} />{/if}
			<span>{o.label}</span>
		</button>
	{/each}
</div>

<style>
	.seg {
		display: inline-flex;
		gap: 2px;
		padding: 2px;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		background: var(--dx-sunk);
	}
	button {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		min-block-size: calc(var(--dx-tap) - 6px);
		padding: 0 12px;
		background: none;
		border: 1px solid transparent;
		border-radius: 999px;
		font-family: var(--dx-sans);
		font-size: 12.5px;
		font-weight: 500;
		color: var(--dx-ink-3);
		cursor: pointer;
	}
	button:hover {
		color: var(--dx-ink);
	}
	button.on {
		color: var(--dx-ink);
		border-color: var(--dx-accent);
	}
	span {
		position: relative;
	}
</style>
