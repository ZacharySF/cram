<script lang="ts">
	/** The lab chrome's pill segment: one choice always pressed. */
	let { items, value = $bindable(''), label }: { items: { id: string; label: string }[]; value?: string; label: string } = $props();
</script>

<div class="pills" role="group" aria-label={label}>
	{#each items as item (item.id)}
		<button type="button" aria-pressed={value === item.id} onclick={() => (value = item.id)}>{item.label}</button>
	{/each}
</div>

<style>
	.pills {
		display: inline-flex;
		flex-wrap: wrap;
		gap: 2px;
		padding: 2px;
		border: 1px solid #2c2c2e;
		border-radius: 999px;
	}
	button {
		border: 0;
		border-radius: 999px;
		padding: 5px 12px;
		background: transparent;
		color: #a1a1a6;
		font: 500 13px / 1.2 inherit;
		font-family: inherit;
		cursor: pointer;
	}
	button:hover {
		color: #f5f5f7;
	}
	button[aria-pressed='true'] {
		background: color-mix(in srgb, #f5f5f7 12%, transparent);
		color: #f5f5f7;
	}
	button:focus-visible {
		outline: 2px solid #f5f5f7;
		outline-offset: 2px;
	}
</style>
