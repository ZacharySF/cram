<script lang="ts">
	import { sweepAt, warmth } from './heat.ts';

	/**
	 * q29 A's countdown chip: a pill toned from the theme's sweep, cool far out and hot near, its fill deepening as
	 * the day nears. `label` names the exam.
	 */
	let { days, label }: { days: number; label: string } = $props();

	const t = $derived(warmth(days));
</script>

<span class="chip" style:--tone={sweepAt(t)} style:--wash={`${8 + t * 14}%`}>
	<span class="dot"></span>
	<span class="what">{label}</span>
	<b class="days">{days} days</b>
</span>

<style>
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		block-size: 32px;
		padding: 0 14px 0 12px;
		border: 1px solid color-mix(in oklch, var(--tone) 60%, transparent);
		border-radius: 999px;
		background: color-mix(in oklch, var(--tone) var(--wash), var(--dx-sunk));
		font: 500 13.5px / 1 var(--pk-ui);
		white-space: nowrap;
	}
	.dot {
		inline-size: 8px;
		block-size: 8px;
		border-radius: 999px;
		background: var(--tone);
		box-shadow: 0 0 0 3px color-mix(in oklch, var(--tone) 25%, transparent);
	}
	.what {
		color: var(--dx-ink-2);
	}
	.days {
		font-weight: 600;
		color: var(--tone);
		font-variant-numeric: tabular-nums;
	}
</style>
