<script lang="ts">
	/** Sample diagram: boxes joined left to right by arrows, from `steps`. */
	let { steps }: { steps: string[] } = $props();
</script>

<div class="flow">
	{#each steps as step, i (i)}
		{#if i}<span class="arrow" aria-hidden="true">→</span>{/if}
		<span class="box">{step}</span>
	{/each}
</div>

<style>
	.flow {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		font-family: var(--dx-mono);
		font-size: 12px;
	}
	.box {
		padding: 6px 10px;
		border: 1px solid var(--dx-line-3);
		color: var(--dx-ink);
	}
	.arrow {
		color: var(--dx-ink-3);
	}
</style>
