<script lang="ts">
	import DitherFill from './DitherFill.svelte';
	import { ink } from './theme.svelte.ts';

	/** The dithered rail: a square track whose filled part is the accent dither, a block for the knob. Native input underneath for keys and a11y. */
	let {
		value = $bindable(),
		min,
		max,
		step = 1,
		label,
		format = (v: number) => String(v),
		onchange
	}: {
		value: number;
		min: number;
		max: number;
		step?: number;
		label: string;
		format?: (v: number) => string;
		onchange?: (v: number) => void;
	} = $props();

	const t = $derived((value - min) / (max - min || 1));
</script>

<div class="slider">
	<div class="track" aria-hidden="true">
		<div class="fill" style:inline-size={`${t * 100}%`}><DitherFill ramp="right" from={0.2} to={0.9} cell={2} colors={[ink.accent]} /></div>
		<span class="knob" style:inset-inline-start={`calc(${t * 100}% - ${t * 12}px)`}></span>
	</div>
	<input
		type="range"
		{min}
		{max}
		{step}
		bind:value
		aria-label={label}
		aria-valuetext={format(value)}
		onchange={() => onchange?.(value)}
	/>
	<output class="num">{format(value)}</output>
</div>

<style>
	.slider {
		position: relative;
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: 12px;
		min-block-size: var(--dx-tap);
	}
	.track {
		position: relative;
		grid-column: 1;
		grid-row: 1;
		block-size: 10px;
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line-2);
		border-radius: 2px;
	}
	.fill {
		position: absolute;
		inset-block: 0;
		inset-inline-start: 0;
		overflow: hidden;
	}
	.knob {
		position: absolute;
		inset-block: -5px;
		inline-size: 12px;
		border-radius: 2px;
		background: var(--dx-ink);
		transition: inset-inline-start 80ms var(--dx-ease);
	}
	input {
		grid-column: 1;
		grid-row: 1;
		inline-size: 100%;
		margin: 0;
		opacity: 0;
		block-size: var(--dx-tap);
		cursor: pointer;
	}
	.slider:has(input:focus-visible) .track {
		outline: 1px solid var(--dx-accent-ink);
		outline-offset: 4px;
	}
	output {
		min-inline-size: 7ch;
		text-align: end;
		font-family: var(--dx-mono);
		font-size: 12px;
		color: var(--dx-ink-2);
	}
</style>
