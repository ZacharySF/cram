<script lang="ts">
	import type { Mark } from './probe.ts';

	/**
	 * Obvious progress: "4 of 10" and one step per item, done steps coloured by what they found (`found`, in order),
	 * the current one ringed. `dots` draws round dots (B), else a segmented bar (A).
	 */
	let { at, total, found = [], dots = false, label }: { at: number; total: number; found?: Mark[]; dots?: boolean; label?: string } = $props();
</script>

<div class="steps" class:dots>
	<span class="count"><b>{at}</b> of {total}{#if label}<span class="pk-faint">&nbsp;{label}</span>{/if}</span>
	<span class="track" aria-hidden="true">
		{#each { length: total } as _, i (i)}
			<i class="step {found[i] ?? (i === at - 1 ? 'now' : 'todo')}"></i>
		{/each}
	</span>
</div>

<style>
	.steps {
		display: flex;
		align-items: center;
		gap: 16px;
	}
	.count {
		font: 400 15px / 1 var(--pk-ui);
		color: var(--dx-ink-2);
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}
	.count b {
		font-weight: 600;
		color: var(--dx-ink);
	}
	.track {
		display: flex;
		flex: 1;
		gap: 4px;
	}
	.step {
		flex: 1;
		block-size: 6px;
		border-radius: 999px;
		background: var(--dx-line);
	}
	.dots .track {
		flex: none;
		gap: 8px;
		align-items: center;
	}
	.dots .step {
		flex: none;
		inline-size: 10px;
		block-size: 10px;
	}
	.step.mastered {
		background: var(--dx-accent);
	}
	.step.shaky {
		background: var(--dx-a3);
	}
	.step.new {
		background: var(--dx-ink-3);
	}
	.step.now {
		background: transparent;
		box-shadow: inset 0 0 0 2px var(--dx-ink);
	}
	.dots .step.now {
		inline-size: 14px;
		block-size: 14px;
	}
</style>
