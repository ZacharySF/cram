<script lang="ts">
	import type { Snippet } from 'svelte';

	/** The mocks' one button: square, 4 px corners, dither when `on` or hovered. */
	let {
		kind = 'line',
		on = false,
		small = false,
		onclick,
		children
	}: { kind?: 'solid' | 'line' | 'quiet' | 'accent'; on?: boolean; small?: boolean; onclick?: () => void; children: Snippet } = $props();
</script>

<button type="button" class="b {kind}" class:on class:small {onclick}>{@render children()}</button>

<style>
	.b {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 6px 12px;
		border: 1px solid var(--dx-line-3);
		border-radius: 4px;
		background: transparent;
		color: var(--dx-ink);
		font: 500 12px/1.2 var(--dx-mono);
		white-space: nowrap;
		cursor: pointer;
	}
	.small {
		padding: 3px 8px;
		font-size: 11px;
	}
	.solid {
		background: var(--dx-ink);
		border-color: var(--dx-ink);
		color: var(--dx-ground);
	}
	.accent {
		background: var(--dx-accent);
		border-color: var(--dx-accent);
		color: var(--dx-accent-ink);
	}
	.quiet {
		border-color: transparent;
		color: var(--dx-ink-2);
	}
	.b:hover:not(.solid):not(.accent),
	.on {
		background: radial-gradient(color-mix(in oklch, var(--dx-accent) 45%, transparent) 0.7px, transparent 1.1px) 0 0 / 3px 3px;
		border-color: var(--dx-accent);
		color: var(--dx-ink);
	}
	.solid:hover,
	.accent:hover {
		filter: brightness(1.1);
	}
</style>
