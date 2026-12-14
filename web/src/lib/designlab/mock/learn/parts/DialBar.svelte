<script lang="ts">
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import type { Dial } from '../learn.ts';

	/**
	 * One dial of a learning type, the lab's shared look: its name over a track from the low pole to the high pole,
	 * the theme's sweep dithered in toward your value, and a square marker on it. `compact` drops the name and the
	 * poles' words shrink; `state` shows a dial being dragged (the stage takes no pointer input).
	 */
	let { dial, value, compact = false, state = 'rest' }: { dial: Dial; value: number; compact?: boolean; state?: 'rest' | 'drag' } = $props();
	const side = $derived(value >= 50 ? 'high' : 'low');
</script>

<div class="dial" class:compact class:drag={state === 'drag'}>
	{#if !compact}<span class="name pk-label">{dial.name}</span>{/if}
	<div class="poles">
		<span class:on={side === 'low'}>{dial.low.label}</span>
		<span class:on={side === 'high'}>{dial.high.label}</span>
	</div>
	<div class="track">
		<div class="fill" style:inset-inline={value >= 50 ? `50% ${100 - value}%` : `${value}% 50%`}>
			<DitherFill ramp={value >= 50 ? 'right' : 'left'} from={0.5} to={1.1} fill={0.85} cell={2} colors={ink.sweep} />
		</div>
		<span class="mid" aria-hidden="true"></span>
		<span class="mark" style:inset-inline-start={`${value}%`}></span>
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
		border-radius: 3px;
		background: var(--dx-sunk);
	}
	.fill {
		position: absolute;
		inset-block: 1px;
	}
	.mid {
		position: absolute;
		inset-block: -3px;
		inset-inline-start: 50%;
		inline-size: 1px;
		background: var(--dx-line-3);
	}
	.mark {
		position: absolute;
		inset-block-start: 50%;
		inline-size: 14px;
		block-size: 14px;
		translate: -50% -50%;
		border-radius: 3px;
		background: var(--dx-ink);
		box-shadow: 0 0 0 3px var(--dx-pane-solid);
	}
	.drag .mark {
		inline-size: 18px;
		block-size: 18px;
		background: var(--dx-accent);
		box-shadow:
			0 0 0 3px var(--dx-pane-solid),
			0 0 0 6px color-mix(in oklch, var(--dx-accent) 35%, transparent);
	}
</style>
