<script lang="ts">
	import DitherFill from './DitherFill.svelte';
	import { ink } from './theme.svelte.ts';

	/** A range input on a square track; the filled part is the dither. Native input underneath for keys and a11y. */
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
	<output class="dx-mono num">{format(value)}</output>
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
	}
	.fill {
		position: absolute;
		inset-block: 0;
		inset-inline-start: 0;
	}
	.knob {
		position: absolute;
		inset-block: -5px;
		inline-size: 12px;
		background: var(--dx-ink);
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
		outline-offset: 3px;
	}
	output {
		min-inline-size: 7ch;
		text-align: end;
		color: var(--dx-ink-2);
	}
</style>
