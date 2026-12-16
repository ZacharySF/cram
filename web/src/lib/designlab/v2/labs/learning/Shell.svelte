<script lang="ts">
	import type { Snippet } from 'svelte';
	import { pad } from './data.ts';

	/**
	 * A finder screen in tamu-etam's manner: a dot band, one big pixel question, the input, and a pager at the foot
	 * (01 Name · 02 · 03, back, a Next whose label changes). `at` is the current screen; the parent owns it.
	 */
	let {
		screens,
		at = $bindable(0),
		title,
		sub = '',
		next = 'Next',
		canNext = true,
		onnext,
		children
	}: { screens: string[]; at?: number; title: string; sub?: string; next?: string; canNext?: boolean; onnext?: () => void; children: Snippet } = $props();

	const go = () => (onnext ? onnext() : (at = Math.min(at + 1, screens.length - 1)));
</script>

<div class="shell">
	<div class="band" aria-hidden="true"></div>
	<header>
		<h2>{title}</h2>
		{#if sub}<p>{sub}</p>{/if}
	</header>
	<div class="body">{@render children()}</div>
	<footer>
		<button type="button" class="back" disabled={at === 0} onclick={() => (at = Math.max(0, at - 1))} aria-label="Back">←</button>
		<ol>
			{#each screens as s, i (i)}
				<li class:on={i === at}>{pad(i)}{#if i === at}&nbsp;{s}{/if}</li>
			{/each}
		</ol>
		<button type="button" class="next" disabled={!canNext} onclick={go}>{next}</button>
	</footer>
</div>

<style>
	.shell {
		position: relative;
		display: grid;
		grid-template-rows: auto 1fr auto;
		block-size: 100%;
		padding: 36px 48px 20px;
		background: var(--dx-ground);
		color: var(--dx-ink);
		font-family: var(--dx-sans);
		overflow: hidden;
	}
	.band {
		position: absolute;
		inset: 0 0 auto;
		block-size: 120px;
		background: radial-gradient(circle, var(--dx-accent) 1.1px, transparent 1.6px) 0 0 / 7px 7px;
		mask: linear-gradient(to bottom, rgb(0 0 0 / 0.5), transparent);
		pointer-events: none;
	}
	header {
		position: relative;
		text-align: center;
	}
	h2 {
		margin: 0;
		font-family: var(--dx-pixel);
		font-size: 44px;
		font-weight: 400;
		letter-spacing: 0.01em;
	}
	header p {
		margin: 8px 0 0;
		color: var(--dx-ink-3);
		font-size: 15px;
	}
	.body {
		position: relative;
		display: grid;
		place-items: center;
		min-block-size: 0;
		padding-block: 18px;
	}
	footer {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 16px;
		font-family: var(--dx-mono);
		font-size: 13px;
	}
	ol {
		display: flex;
		gap: 4px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		padding: 6px 10px;
		border: 1px solid var(--dx-line);
		border-radius: var(--dx-r);
		color: var(--dx-ink-3);
	}
	li.on {
		border-color: var(--dx-line-3);
		color: var(--dx-ink);
	}
	button {
		block-size: 34px;
		padding-inline: 14px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: transparent;
		color: var(--dx-ink);
		font: inherit;
		cursor: pointer;
	}
	button:disabled {
		opacity: 0.35;
		cursor: default;
	}
	.next {
		border-color: var(--dx-ink);
		background: var(--dx-ink);
		color: var(--dx-ground);
	}
</style>
