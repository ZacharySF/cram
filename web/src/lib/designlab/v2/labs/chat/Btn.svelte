<script lang="ts">
	import type { Snippet } from 'svelte';

	/** The mocks' button, drawn like the app's: square, primary inverted ink, secondary a hairline on sunk, quiet text. */
	let {
		kind = 'secondary',
		small = false,
		wide = false,
		off = false,
		onclick,
		children
	}: { kind?: 'primary' | 'secondary' | 'quiet' | 'accent'; small?: boolean; wide?: boolean; off?: boolean; onclick?: () => void; children: Snippet } = $props();
</script>

<button type="button" class="b {kind}" class:small class:wide class:off {onclick}>{@render children()}</button>

<style>
	.b {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 7px;
		min-block-size: 30px;
		padding: 0 12px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
		color: var(--dx-ink);
		font: 500 12px/1 var(--dx-mono);
		white-space: nowrap;
		cursor: pointer;
	}
	.b :global(svg) {
		inline-size: 13px;
		block-size: 13px;
		flex: none;
	}
	.small {
		min-block-size: 24px;
		padding: 0 8px;
		font-size: 11px;
	}
	.wide {
		inline-size: 100%;
		justify-content: flex-start;
	}
	.primary {
		background: var(--dx-ink);
		border-color: var(--dx-ink);
		color: var(--dx-ground);
		font-weight: 600;
	}
	.accent {
		background: var(--dx-accent);
		border-color: var(--dx-accent);
		color: var(--dx-ground);
		font-weight: 600;
	}
	.quiet {
		background: none;
		border-color: transparent;
		color: var(--dx-ink-2);
	}
	.secondary:hover,
	.quiet:hover {
		border-color: var(--dx-line-3);
		color: var(--dx-ink);
	}
	.primary:hover,
	.accent:hover {
		filter: brightness(1.08);
	}
	.off {
		opacity: 0.45;
	}
</style>
