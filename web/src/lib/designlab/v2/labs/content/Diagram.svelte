<script lang="ts">
	/** Explain-card drawing: boxes left to right joined by arrows; `mark` names the box that matters most (dithered). */
	let { steps, mark = -1 }: { steps: string[]; mark?: number } = $props();
</script>

<div class="flow">
	{#each steps as step, i (i)}
		{#if i}<span class="arrow" aria-hidden="true">→</span>{/if}
		<span class="box" class:mark={i === mark}>{step}</span>
	{/each}
</div>

<style>
	.flow {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
		font-family: var(--dx-mono);
		font-size: 11.5px;
	}
	.box {
		padding: 5px 9px;
		border: 1px solid var(--dx-line-3);
		border-radius: 4px;
		color: var(--dx-ink);
	}
	.mark {
		border-color: var(--dx-accent);
		background: radial-gradient(color-mix(in oklch, var(--dx-accent) 55%, transparent) 0.7px, transparent 1.1px) 0 0 / 3px 3px;
	}
	.arrow {
		color: var(--dx-ink-3);
	}
</style>
