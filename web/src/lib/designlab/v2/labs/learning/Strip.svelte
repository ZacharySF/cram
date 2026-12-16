<script lang="ts">
	/** Steps as hairline boxes joined by arrows. `lit` lights the first n (the reveal); a step starting with `*` is the accent one. */
	let { steps, lit = Infinity, small = false }: { steps: string[]; lit?: number; small?: boolean } = $props();
</script>

<div class="strip" class:small>
	{#each steps as s, i (i)}
		{#if i}<span class="arrow" aria-hidden="true">→</span>{/if}
		<span class="box" class:hot={s.startsWith('*')} class:off={i >= lit} style:--i={i}>{s.replace(/^\*/, '')}</span>
	{/each}
</div>

<style>
	.strip {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
		font-family: var(--dx-mono);
		font-size: 12px;
	}
	.small {
		font-size: 11px;
		gap: 4px;
	}
	.box {
		padding: 5px 9px;
		border: 1px solid var(--dx-line-3);
		border-radius: var(--dx-r-sm);
		color: var(--dx-ink);
		transition: opacity 300ms var(--dx-ease), border-color 300ms;
	}
	.small .box {
		padding: 3px 6px;
	}
	.hot {
		border-color: var(--dx-accent);
		color: var(--dx-accent-ink);
	}
	.off {
		opacity: 0.25;
	}
	.arrow {
		color: var(--dx-ink-3);
	}
</style>
