<script lang="ts">
	import DialBar from '../parts/DialBar.svelte';
	import type { Dial } from '../learn.ts';

	/**
	 * q48: one dial as the living type shows it: the shared DialBar, and, when it is moving (`from`), a dashed ghost
	 * where it was, the trail it travelled and a mono "from → to" readout; `does` adds what the tutor now does on the
	 * side the marker sits on.
	 */
	let {
		dial,
		value,
		from,
		state = 'rest',
		does = false
	}: { dial: Dial; value: number; from?: number; state?: 'rest' | 'drag'; does?: boolean } = $props();

	const side = $derived(value >= 50 ? dial.high : dial.low);
	const lo = $derived(from == null ? 0 : Math.min(from, value));
	const hi = $derived(from == null ? 0 : Math.max(from, value));
</script>

<div class="row">
	<div class="bar">
		<DialBar {dial} {value} {state} />
		{#if from != null}
			<span class="readout"><span class="was">{from}</span><span class="arrow">→</span><span class="now">{value}</span></span>
			<span class="trail" style:inset-inline-start={`calc(${lo}% + 11px)`} style:inline-size={`calc(${hi - lo}% - 20px)`} aria-hidden="true"></span>
			<span class="ghost" style:inset-inline-start={`${from}%`} aria-hidden="true"></span>
		{/if}
	</div>
	{#if does}<p class="does"><span class="who">Tutor</span>{side.does}</p>{/if}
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
		font: 400 12px / 1.3 var(--dx-mono);
		font-variant-numeric: tabular-nums;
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
	/* the way the marker came, drawn over the track's foot */
	.trail {
		position: absolute;
		inset-block-end: 5px;
		block-size: 2px;
		translate: 0 50%;
		background: repeating-linear-gradient(to right, var(--dx-accent) 0 3px, transparent 3px 6px);
		opacity: 0.85;
	}
	.ghost {
		position: absolute;
		inset-block-end: 5px;
		inline-size: 14px;
		block-size: 14px;
		translate: -50% 50%;
		border: 1px dashed var(--dx-ink-3);
		border-radius: 3px;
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
