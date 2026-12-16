<script lang="ts">
	import { FORMS, type Form } from './data.ts';

	/** The Detailed / Summary / Interactive switch: a segmented control, underlined tabs, or plain words. */
	let { value = $bindable('detailed'), look = 'seg' }: { value?: Form; look?: 'seg' | 'tabs' | 'text' } = $props();
</script>

<div class="sw {look}" role="radiogroup" aria-label="Notes form">
	{#each FORMS as f (f.id)}
		<button type="button" role="radio" aria-checked={value === f.id} class:on={value === f.id} onclick={() => (value = f.id)}>{f.label}</button>
	{/each}
</div>

<style>
	.sw {
		display: inline-flex;
		font: 500 12px/1 var(--dx-mono);
	}
	button {
		padding: 6px 11px;
		border: 0;
		background: none;
		color: var(--dx-ink-3);
		font: inherit;
		cursor: pointer;
	}
	button:hover {
		color: var(--dx-ink);
	}
	.seg {
		border: 1px solid var(--dx-line-3);
		border-radius: 4px;
		overflow: hidden;
	}
	.seg button + button {
		border-inline-start: 1px solid var(--dx-line-3);
	}
	.seg .on {
		color: var(--dx-ink);
		background: radial-gradient(color-mix(in oklch, var(--dx-accent) 55%, transparent) 0.7px, transparent 1.1px) 0 0 / 3px 3px;
	}
	.tabs {
		gap: 14px;
	}
	.tabs button {
		padding: 6px 0;
		border-block-end: 2px solid transparent;
	}
	.tabs .on {
		color: var(--dx-ink);
		border-block-end-color: var(--dx-accent);
	}
	.text {
		gap: 2px;
	}
	.text button {
		padding: 4px 6px;
	}
	.text .on {
		color: var(--dx-accent);
	}
</style>
