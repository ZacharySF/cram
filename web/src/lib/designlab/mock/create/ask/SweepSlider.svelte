<script lang="ts">
	import { at10, sweepAt } from './ask.ts';

	/**
	 * How sure, 1–10, static: a pill track painted with the theme's own sweep (a1 → a2 → a3, mixed in oklab so it
	 * stays one gradient instead of passing through other hues), dimmed past the thumb so the value reads; the thumb
	 * takes the colour under it. Ticks 1–10 under the track (`keys`: as the keys 1–9, 0), `ends` names the two ends,
	 * `readout` adds "7 / 10" beside the label. `lg` is the big version.
	 */
	let {
		value,
		label,
		readout = true,
		keys = false,
		ends,
		size = 'md'
	}: { value: number; label?: string; readout?: boolean; keys?: boolean; ends?: [string, string]; size?: 'md' | 'lg' } = $props();

	const t = $derived(at10(value));
	const STEPS = Array.from({ length: 10 }, (_, i) => i + 1);
</script>

<div class="slider {size}" role="slider" aria-label={label ?? 'How sure'} aria-valuemin={1} aria-valuemax={10} aria-valuenow={value}>
	{#if label || readout}
		<div class="top">
			{#if label}<span class="label">{label}</span>{/if}
			{#if readout}<span class="readout"><b style:color={sweepAt(t)}>{value}</b> / 10</span>{/if}
		</div>
	{/if}
	<div class="rail">
		<div class="track" aria-hidden="true">
			<i class="past" style:inset-inline-start={`calc(var(--h) / 2 + ${t} * (100% - var(--h)))`}></i>
		</div>
		<span class="thumb" style:inset-inline-start={`${t * 100}%`} style:--c={sweepAt(t)} aria-hidden="true"></span>
		<div class="ticks" aria-hidden="true">
			{#each STEPS as n (n)}
				<span class="tick" class:on={n === value} style:inset-inline-start={`${at10(n) * 100}%`}>
					<i></i>
					{#if keys}<span class="pk-kbd">{n % 10}</span>{:else}<span class="n">{n}</span>{/if}
				</span>
			{/each}
		</div>
	</div>
	{#if ends}
		<div class="ends"><span>{ends[0]}</span><span>{ends[1]}</span></div>
	{/if}
</div>

<style>
	.slider {
		--h: 10px;
		--th: 24px;
		display: grid;
		gap: 10px;
	}
	.lg {
		--h: 16px;
		--th: 38px;
		gap: 14px;
	}
	.top {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 12px;
	}
	.label {
		font: 600 15px / 1.3 var(--pk-ui);
		color: var(--dx-ink);
	}
	.readout {
		font: 400 14px / 1 var(--pk-ui);
		color: var(--dx-ink-3);
		font-variant-numeric: tabular-nums;
	}
	.readout b {
		font-weight: 600;
		font-size: 17px;
	}
	.rail {
		position: relative;
		margin-inline: calc(var(--th) / 2);
		padding-block-start: calc((var(--th) - var(--h)) / 2);
	}
	.track {
		position: relative;
		block-size: var(--h);
		margin-inline: calc(var(--h) / -2);
		border-radius: 999px;
		overflow: hidden;
		background: linear-gradient(to right in oklab, var(--dx-a1), var(--dx-a2), var(--dx-a3));
	}
	.past {
		position: absolute;
		inset-block: 0;
		inset-inline-end: 0;
		background: color-mix(in oklab, var(--dx-ground) 64%, transparent);
	}
	.thumb {
		position: absolute;
		inset-block-start: 0;
		inline-size: var(--th);
		block-size: var(--th);
		margin-inline-start: calc(var(--th) / -2);
		border-radius: 999px;
		background: var(--c);
		border: 3px solid var(--dx-pane-2);
		box-shadow:
			0 0 0 1.5px var(--dx-ink),
			0 6px 16px -4px oklch(0 0 0 / 0.6);
	}
	.ticks {
		position: relative;
		block-size: 30px;
		margin-block-start: calc((var(--th) - var(--h)) / 2 + 4px);
	}
	.lg .ticks {
		block-size: 36px;
	}
	.tick {
		position: absolute;
		inset-block-start: 0;
		display: grid;
		justify-items: center;
		gap: 4px;
		translate: -50% 0;
		color: var(--dx-ink-3);
		font: 500 12.5px / 1 var(--pk-ui);
		font-variant-numeric: tabular-nums;
	}
	.lg .tick {
		font-size: 14px;
	}
	.tick i {
		inline-size: 1px;
		block-size: 5px;
		background: var(--dx-line-3);
	}
	.tick.on {
		color: var(--dx-ink);
		font-weight: 700;
	}
	.tick.on i {
		background: var(--dx-ink);
	}
	.tick.on .pk-kbd {
		border-color: var(--dx-ink);
		color: var(--dx-ink);
	}
	.ends {
		display: flex;
		justify-content: space-between;
		margin-block-start: -4px;
		color: var(--dx-ink-2);
		font: 500 13px / 1.2 var(--pk-ui);
	}
</style>
