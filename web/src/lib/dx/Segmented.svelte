<script lang="ts" generics="T extends string">
	import DitherFill from './DitherFill.svelte';
	import { ink } from './theme.svelte.ts';

	/** A row of square choices; the chosen one holds the accent dither rising in a strip at its foot, under the words, the others a faint one on hover. Arrow keys move the choice (a radio group). */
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
			{#if value === o.value}<span class="foot" aria-hidden="true"><DitherFill ramp="up" from={0.1} to={0.75} cell={2} colors={[ink.accent]} /></span>{/if}
			<span>{o.label}</span>
		</button>
	{/each}
</div>

<style>
	.seg {
		display: inline-flex;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
		overflow: hidden;
	}
	button {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		min-block-size: calc(var(--dx-tap) - 2px);
		padding: 0 12px;
		background: none;
		border: 0;
		border-inline-start: 1px solid var(--dx-line);
		font-family: var(--dx-mono);
		font-size: 11.5px;
		color: var(--dx-ink-3);
		cursor: pointer;
	}
	button:first-child {
		border-inline-start: 0;
	}
	/* hover: a faint dither strip at the foot, under the words */
	button::after {
		content: '';
		position: absolute;
		inset: auto 0 0;
		block-size: 30%;
		background: var(--dx-dot-hover) left bottom / var(--dx-dot-hover-size) repeat-x;
		image-rendering: pixelated;
		pointer-events: none;
		opacity: 0;
		transition: opacity 140ms var(--dx-ease);
	}
	button:hover {
		color: var(--dx-ink);
	}
	button:hover:not(.on)::after {
		opacity: 1;
	}
	button.on {
		color: var(--dx-ink);
	}
	.foot {
		position: absolute;
		inset: auto 0 0;
		block-size: 30%;
		z-index: -1;
	}
	span:not(.foot) {
		position: relative;
	}
</style>
