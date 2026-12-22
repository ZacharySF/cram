<script lang="ts">
	import DitherFill from './DitherFill.svelte';

	/**
	 * A value on a rail, in the look's pixel terms: a square groove whose run up to the knob fills with the accent dither,
	 * densest at the knob; a square knob with a pixel at its heart; a dotted ruler of the steps under it when they are few
	 * enough to count; the value in mono beside it. Pointing at it thickens the dither and lights the knob's heart,
	 * holding it fills the knob with the accent, keyboard focus rings it. `mark` notches a value on the ruler (the usual
	 * one, to find the way back to). A native range input lies over it, unseen, for the pointer, the keys (arrows, Page
	 * Up/Down, Home/End) and assistive tech; its thumb is the knob's width, so a press lands where the knob is drawn.
	 */
	let {
		value = $bindable(),
		min,
		max,
		step = 1,
		label,
		mark,
		format = (v: number) => String(v),
		onchange
	}: {
		value: number;
		min: number;
		max: number;
		step?: number;
		label: string;
		/** a value to notch on the ruler */
		mark?: number;
		format?: (v: number) => string;
		onchange?: (v: number) => void;
	} = $props();

	/** where a value sits along the rail, 0 to 1 */
	const at = (v: number) => Math.min(1, Math.max(0, (v - min) / (max - min || 1)));
	/** how many steps the ruler shows: each one, while there are few enough to tell apart and they divide the rail evenly */
	const ruler = $derived.by(() => {
		const n = (max - min) / step;
		const whole = Math.round(n);
		return Math.abs(n - whole) < 1e-6 && whole >= 2 && whole <= 40 ? whole : 0;
	});

	let hover = $state(false);
	let held = $state(false);
</script>

<svelte:window onpointerup={() => (held = false)} onpointercancel={() => (held = false)} />

<div class="slider" class:held class:hover style:--t={at(value)}>
	<div class="rail" aria-hidden="true">
		<div class="track">
			<span class="fill"><DitherFill ramp="right" from={0.3} to={1} lift={held ? 0.3 : hover ? 0.15 : 0} cell={2} /></span>
		</div>
		{#if ruler}
			<span class="ruler">
				{#each { length: ruler + 1 }, i (i)}<i style:--m={i / ruler}></i>{/each}
			</span>
		{/if}
		{#if mark !== undefined}<span class="ruler"><i class="mark" style:--m={at(mark)}></i></span>{/if}
		<span class="knob"></span>
	</div>
	<input
		type="range"
		{min}
		{max}
		{step}
		bind:value
		aria-label={label}
		aria-valuetext={format(value)}
		onpointerenter={() => (hover = true)}
		onpointerleave={() => (hover = false)}
		onpointerdown={() => (held = true)}
		onchange={() => onchange?.(value)}
	/>
	<output class="num">{format(value)}</output>
</div>

<style>
	.slider {
		/* the knob's width: the native thumb is sized to match, so the pointer and the drawing agree */
		--k: 16px;
		position: relative;
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: 14px;
		min-block-size: var(--dx-tap);
	}
	.rail {
		position: relative;
		grid-column: 1;
		grid-row: 1;
		block-size: var(--k);
	}
	.track {
		position: absolute;
		inset-inline: 0;
		inset-block-start: calc(50% - 5px);
		block-size: 10px;
		overflow: hidden;
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line-2);
		border-radius: 2px;
		transition: border-color 120ms var(--dx-ease);
	}
	/* pointed at: the empty run takes the look's hover dither, as a row does */
	.hover .track,
	.held .track {
		border-color: var(--dx-line-3);
		background-image: var(--dx-dot-hover-flat);
		background-size: var(--dx-dot-flat-size);
	}
	/* up to the knob's middle, so the dither runs into it whatever the value */
	.fill {
		position: absolute;
		inset-block: 0;
		inset-inline-start: 0;
		inline-size: calc(var(--t) * (100% - var(--k) + 2px) + var(--k) / 2 - 1px);
		overflow: hidden;
	}
	/* a pixel under each step, from the knob's middle at one end to its middle at the other */
	.ruler {
		position: absolute;
		inset-block-start: calc(100% + 4px);
		inset-inline: calc(var(--k) / 2);
		block-size: 3px;
	}
	.ruler i {
		position: absolute;
		inset-block: 0;
		inset-inline-start: calc(var(--m) * 100% - 0.5px);
		inline-size: 1px;
		background: var(--dx-line-3);
	}
	/* the notched value: a taller, brighter tick */
	.ruler .mark {
		inset-block: -2px -3px;
		inset-inline-start: calc(var(--m) * 100% - 1px);
		inline-size: 2px;
		background: var(--dx-ink-3);
	}
	.knob {
		position: absolute;
		inset-block-start: 0;
		inset-inline-start: calc(var(--t) * (100% - var(--k)));
		inline-size: var(--k);
		block-size: var(--k);
		border: 2px solid var(--dx-ink);
		border-radius: 2px;
		/* its heart: one square pixel of the ink, the accent once pointed at */
		background:
			linear-gradient(var(--heart, var(--dx-ink)) 0 0) center / 4px 4px no-repeat,
			var(--dx-pane-solid);
		transition:
			inset-inline-start 60ms linear,
			background-color 120ms var(--dx-ease);
	}
	.hover .knob {
		--heart: var(--dx-accent-ink);
	}
	/* held: the knob fills with the accent, and keeps up with the pointer exactly */
	.held .knob {
		--heart: var(--dx-on-accent);
		border-color: var(--dx-accent-ink);
		background-color: var(--dx-accent);
		transition: none;
	}
	.slider:has(input:focus-visible) .knob {
		outline: 1px solid var(--dx-accent-ink);
		outline-offset: 2px;
	}
	input {
		grid-column: 1;
		grid-row: 1;
		inline-size: 100%;
		block-size: var(--dx-tap);
		margin: 0;
		opacity: 0;
		cursor: pointer;
		appearance: none;
		background: none;
	}
	input::-webkit-slider-thumb {
		appearance: none;
		inline-size: var(--k);
		block-size: var(--dx-tap);
	}
	input::-moz-range-thumb {
		inline-size: var(--k);
		block-size: var(--dx-tap);
		border: 0;
	}
	.held input {
		cursor: grabbing;
	}
	output {
		min-inline-size: 6ch;
		padding: 2px 6px;
		border: 1px solid var(--dx-line);
		border-radius: var(--dx-r-sm);
		font-family: var(--dx-mono);
		font-size: 12px;
		line-height: 18px;
		text-align: end;
		color: var(--dx-ink-2);
		transition:
			color 120ms var(--dx-ease),
			border-color 120ms var(--dx-ease);
	}
	.hover output,
	.slider:has(input:focus-visible) output {
		color: var(--dx-ink);
		border-color: var(--dx-line-2);
	}
	.held output {
		color: var(--dx-ink);
		border-color: var(--dx-accent);
	}
	@media (prefers-reduced-motion: reduce) {
		.knob {
			transition: none;
		}
	}
</style>
