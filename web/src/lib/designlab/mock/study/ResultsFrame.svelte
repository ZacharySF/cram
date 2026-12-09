<script lang="ts">
	import type { Snippet } from 'svelte';
	import X from '@lucide/svelte/icons/x';
	import PkFrame from '../picked/PkFrame.svelte';
	import { RESULT } from './study.ts';

	/** The finished quiz focus page in the picked look: on the field, a leave pill and the quiz's name, then `children` centred. */
	let { width = 760, children }: { width?: number; children: Snippet } = $props();
</script>

<PkFrame>
	<div class="focus">
		<header class="top">
			<span class="leave"><X /></span>
			<span class="pk-soft">{RESULT.title}</span>
		</header>
		<main class="stage" style:--w={`${width}px`}>{@render children()}</main>
	</div>
</PkFrame>

<style>
	.focus {
		block-size: 100%;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
	}
	.top {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 14px 18px;
		font-size: 14px;
	}
	.leave {
		display: inline-grid;
		place-items: center;
		inline-size: 34px;
		block-size: 34px;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		background: var(--dx-sunk);
		color: var(--dx-ink-2);
	}
	.leave :global(svg) {
		inline-size: 16px;
		block-size: 16px;
	}
	.stage {
		display: grid;
		justify-items: center;
		align-content: start;
		padding: 28px 16px 48px;
		min-block-size: 0;
		overflow: hidden;
	}
	.stage > :global(*) {
		inline-size: min(var(--w), 100%);
	}
</style>
