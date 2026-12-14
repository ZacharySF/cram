<script lang="ts">
	import DialBar from '#lib/components/learning/DialBar.svelte';
	import { LEANS, MID, pole } from '#lib/learning.ts';
	import type { DialDef } from '#lib/api/bindings.ts';

	/**
	 * One dial of the learner's type: the shared DialBar and, while it moves (`from`), a mono "from → to" readout and the
	 * dashed trail it travelled. `does` adds what the tutor does on the side the marker sits on (both poles near the
	 * middle). With `oninput` / `oncommit` it takes a drag (a transparent range over the bar, so arrows and Home/End
	 * work too); `oncommit` fires on release.
	 */
	let {
		dial,
		value,
		from,
		state = 'rest',
		does = false,
		disabled = false,
		onstart,
		oninput,
		oncommit
	}: {
		dial: DialDef;
		value: number;
		from?: number;
		state?: 'rest' | 'drag';
		does?: boolean;
		disabled?: boolean;
		onstart?: () => void;
		oninput?: (v: number) => void;
		oncommit?: (v: number) => void;
	} = $props();

	const side = $derived(pole(dial, value));
	const lo = $derived(from == null ? 0 : Math.min(from, value));
	const hi = $derived(from == null ? 0 : Math.max(from, value));
</script>

<div class="row">
	<div class="bar">
		<DialBar {dial} {value} {state} {from} />
		{#if from != null && from !== value}
			<span class="readout"><span class="was">{from}</span><span class="arrow">→</span><span class="now">{value}</span></span>
			<span class="trail" style:inset-inline-start={`${lo}%`} style:inline-size={`${hi - lo}%`} aria-hidden="true"></span>
		{/if}
		{#if oncommit}
			<input
				type="range"
				min="0"
				max="100"
				step="1"
				{value}
				{disabled}
				aria-label={dial.name}
				aria-valuetext={`${value}: ${side.label}`}
				onpointerdown={() => onstart?.()}
				onkeydown={(e) => e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End' || e.key.startsWith('Page') ? onstart?.() : undefined}
				oninput={(e) => oninput?.(Number(e.currentTarget.value))}
				onchange={(e) => oncommit(Number(e.currentTarget.value))}
			/>
		{/if}
	</div>
	{#if does}<p class="does"><span class="who">Tutor</span>{Math.abs(value - MID) < LEANS ? `mixes “${dial.low.label}” and “${dial.high.label}” as each idea needs` : side.does}</p>{/if}
</div>

<style>
	.row {
		display: grid;
		gap: 8px;
	}
	.bar {
		position: relative;
	}
	.readout {
		position: absolute;
		inset-block-start: 0;
		inset-inline-end: 0;
		display: inline-flex;
		align-items: baseline;
		gap: 6px;
		padding-inline-start: 8px;
		background: inherit;
		font: 400 12px / 1.3 var(--dx-mono);
		font-variant-numeric: tabular-nums;
		pointer-events: none;
	}
	.was {
		color: var(--dx-ink-3);
		text-decoration: line-through;
		text-decoration-color: var(--dx-line-3);
	}
	.arrow {
		color: var(--dx-ink-3);
	}
	.now {
		color: var(--dx-ink);
	}
	/* the way the marker came, drawn under the track */
	.trail {
		position: absolute;
		inset-block-end: -5px;
		block-size: 2px;
		background: repeating-linear-gradient(to right, var(--dx-accent) 0 3px, transparent 3px 6px);
		opacity: 0.85;
		pointer-events: none;
	}
	input {
		position: absolute;
		inset: 0;
		inline-size: 100%;
		block-size: 100%;
		margin: 0;
		opacity: 0;
		cursor: ew-resize;
	}
	input:disabled {
		cursor: progress;
	}
	.bar:has(input:focus-visible) {
		outline: 2px solid var(--dx-accent);
		outline-offset: 4px;
	}
	.does {
		display: flex;
		gap: 8px;
		margin: 0;
		color: var(--dx-ink-2);
		font-size: 13px;
		line-height: 1.45;
	}
	.who {
		flex: none;
		padding-block-start: 1px;
		color: var(--dx-ink-3);
		font: 400 11px / 1.6 var(--dx-mono);
	}
</style>
