<script lang="ts">
	import type { Component, Snippet } from 'svelte';

	/**
	 * A phone screen's top row in the picked look: an optional round icon at the start (`lead`, e.g. back or close),
	 * the title with a soft line under it, and `trail` at the end.
	 */
	let { title, sub, lead, trail }: { title: string; sub?: string; lead?: Component; trail?: Snippet } = $props();
</script>

<header class="top">
	{#if lead}{@const Lead = lead}<span class="icon"><Lead /></span>{/if}
	<div class="words">
		<span class="title">{title}</span>
		{#if sub}<span class="sub">{sub}</span>{/if}
	</div>
	{#if trail}<div class="trail">{@render trail()}</div>{/if}
</header>

<style>
	.top {
		display: flex;
		align-items: center;
		gap: 10px;
		min-block-size: 56px;
		padding: 4px 16px 4px 12px;
	}
	.icon {
		display: inline-grid;
		place-items: center;
		inline-size: 40px;
		block-size: 40px;
		flex: none;
		border-radius: 999px;
		color: var(--dx-ink-2);
	}
	.icon :global(svg) {
		inline-size: 20px;
		block-size: 20px;
	}
	.words {
		flex: 1;
		min-inline-size: 0;
		display: grid;
		gap: 1px;
		padding-inline-start: 4px;
	}
	.title {
		font: 600 17px / 1.25 var(--pk-ui);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.sub {
		color: var(--dx-ink-3);
		font: 400 13px / 1.3 var(--pk-ui);
	}
	.trail {
		display: flex;
		align-items: center;
		gap: 6px;
	}
</style>
