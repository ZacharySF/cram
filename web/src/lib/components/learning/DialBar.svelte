<script lang="ts">
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import type { DialDef } from '#lib/api/bindings.ts';

	/**
	 * One dial of a learning type: its name over a track from the low pole to the high pole, the theme's sweep
	 * dithered in from the middle toward the value, a square marker on it. `compact` drops the name and shrinks the
	 * poles' words; `state: 'drag'` marks the dial being moved (accent marker); `from` leaves a hollow ghost where it
	 * was. The marker glides when the value changes.
	 */
	let {
		dial,
		value,
		compact = false,
		state = 'rest',
		from
	}: { dial: DialDef; value: number; compact?: boolean; state?: 'rest' | 'drag'; from?: number } = $props();
	const high = $derived(value >= 50);
</script>

<div class="dial" class:compact class:drag={state === 'drag'}>
	{#if !compact}<span class="name dx-label">{dial.name}</span>{/if}
	<div class="poles">
		<span class:on={!high}>{dial.low.label}</span>
		<span class:on={high}>{dial.high.label}</span>
	</div>
	<div class="track" role="meter" aria-label={dial.name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} aria-valuetext={`${value}, ${high ? dial.high.label : dial.low.label}`}>
		<div class="fill" style:inset-inline={high ? `50% ${100 - value}%` : `${value}% 50%`}>
			<DitherFill ramp={high ? 'right' : 'left'} from={0.5} to={1.1} fill={0.85} cell={2} colors={ink.sweep} />
		</div>
		<span class="mid" aria-hidden="true"></span>
		{#if from !== undefined && from !== value}<span class="ghost" style:inset-inline-start={`${from}%`} aria-hidden="true"></span>{/if}
		<span class="mark" style:inset-inline-start={`${value}%`} aria-hidden="true"></span>
	</div>
</div>

<style>
	.dial {
		display: grid;
		gap: 6px;
	}
	.poles {
		display: flex;
		justify-content: space-between;
		gap: 12px;
		font-size: 13px;
		color: var(--dx-ink-3);
	}
	.poles .on {
		color: var(--dx-ink);
	}
	.compact .poles {
		font-size: 11.5px;
	}
	.track {
		position: relative;
		block-size: 10px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r-sm);
		background: var(--dx-sunk);
	}
	.fill {
		position: absolute;
		inset-block: 1px;
		transition: inset-inline 420ms var(--dx-ease);
	}
	.mid {
		position: absolute;
		inset-block: -3px;
		inset-inline-start: 50%;
		inline-size: 1px;
		background: var(--dx-line-3);
	}
	.mark,
	.ghost {
		position: absolute;
		inset-block-start: 50%;
		inline-size: 14px;
		block-size: 14px;
		translate: -50% -50%;
		border-radius: var(--dx-r-sm);
	}
	.mark {
		background: var(--dx-ink);
		box-shadow: 0 0 0 3px var(--dx-pane-solid);
		transition:
			inset-inline-start 420ms var(--dx-ease),
			inline-size 160ms,
			block-size 160ms;
	}
	.ghost {
		border: 1px dashed var(--dx-ink-3);
	}
	.drag .mark {
		inline-size: 18px;
		block-size: 18px;
		background: var(--dx-accent);
		box-shadow:
			0 0 0 3px var(--dx-pane-solid),
			0 0 0 6px color-mix(in oklch, var(--dx-accent) 35%, transparent);
	}
	@media (prefers-reduced-motion: reduce) {
		.fill,
		.mark {
			transition: none;
		}
	}
</style>
