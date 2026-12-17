<script lang="ts">
	import type { Meta } from './spec.ts';

	/**
	 * The line about the card: its unit and why it's here (today), as a chip in your accent, or where you are in the
	 * session ("3 of 12" over a row of twelve marks). `bottom` is today's line, placed at the card's foot by the card.
	 */
	let { style, unit, reason, at, total }: { style: Exclude<Meta, 'gone'>; unit: string; reason: string; at: number; total: number } = $props();
</script>

{#if style === 'chip'}
	<p class="chips">
		<span class="dx-chip unit" style:--tone="var(--dx-accent-ink)"><span class="dx-dot"></span>{unit}</span>
		<span class="dx-chip">{reason}</span>
	</p>
{:else if style === 'progress'}
	<p class="progress">
		<span class="dx-label count">{at + 1} of {total}</span>
		<span class="marks" aria-hidden="true">
			{#each Array.from({ length: total }, (_, i) => i) as i (i)}<span class="mark" class:done={i < at} class:now={i === at}></span>{/each}
		</span>
	</p>
{:else}
	<p class="dx-label line" class:foot={style === 'bottom'}>{unit} · {reason}</p>
{/if}

<style>
	.line {
		margin-block-end: -14px;
	}
	.line.foot {
		margin-block: -10px 0;
	}
	.chips {
		display: flex;
		gap: 8px;
		margin-block-end: -10px;
	}
	.chips .dx-chip {
		min-block-size: 26px;
		padding: 0 10px;
		font-size: 12px;
	}
	.unit {
		border-color: color-mix(in oklch, var(--dx-accent) 55%, transparent);
		background: color-mix(in oklch, var(--dx-accent) 12%, var(--dx-sunk));
	}
	.progress {
		display: flex;
		align-items: center;
		gap: 14px;
		margin-block-end: -10px;
	}
	.count {
		color: var(--dx-ink-2);
	}
	.marks {
		display: flex;
		gap: 4px;
	}
	.mark {
		inline-size: 14px;
		block-size: 4px;
		background: var(--dx-line-2);
	}
	.mark.done {
		background: var(--dx-accent);
	}
	.mark.now {
		background: var(--dx-ink);
	}
</style>
