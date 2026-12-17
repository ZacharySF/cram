<script lang="ts">
	/** A recipe's steps as boxes joined by arrows. `lit` lights the first n (the reveal); the rest wait faintly. */
	let { steps, lit = Infinity, small = false }: { steps: readonly string[]; lit?: number; small?: boolean } = $props();
</script>

<ol class="strip" class:small>
	{#each steps as s, i (i)}
		<li class:off={i >= lit}>{#if i}<span class="arrow" aria-hidden="true">→</span>{/if}<span class="box">{s}</span></li>
	{/each}
</ol>

<style>
	.strip {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
		margin: 0;
		padding: 0;
		list-style: none;
		font: 12px / 1.2 var(--dx-mono);
	}
	.small {
		gap: 4px;
		font-size: 11px;
	}
	li {
		display: flex;
		align-items: center;
		gap: 6px;
		transition: opacity 300ms var(--dx-ease);
	}
	.small li {
		gap: 4px;
	}
	.box {
		padding: 5px 8px;
		border: 1px solid var(--dx-line-3);
		border-radius: var(--dx-r-sm);
		color: var(--dx-ink);
	}
	.small .box {
		padding: 3px 6px;
	}
	li:first-child .box {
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
