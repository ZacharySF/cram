<script lang="ts">
	import type { Snippet } from 'svelte';
	import TodayShell from '../../TodayShell.svelte';
	import AskMap from './AskMap.svelte';
	import { COURSE_CODE } from './ask.ts';

	/**
	 * Where "Find what you know" lives today: the course shell (dock closed) on the Map, the map keeping the left
	 * and the questions taking the right (routes/c/[id]/(shell)/+page.svelte's priming `.stage`: `--side`
	 * min(460px, 46%)). `side` widens the right column (C shows two frames there); `children` fills it.
	 */
	let { side = 460, children }: { side?: number; children: Snippet } = $props();
</script>

<TodayShell dock={false} code={COURSE_CODE}>
	<section class="stage dx-pane" aria-label="Map" style:--side={`${side}px`}>
		<div class="field"><AskMap /></div>
		<div class="side">{@render children()}</div>
	</section>
</TodayShell>

<style>
	.stage {
		position: absolute;
		inset: 0;
		overflow: hidden;
		background: oklch(0.1 var(--dx-c) var(--dx-h) / 0.88);
	}
	.field {
		position: absolute;
		inset: 0;
		inset-inline-end: var(--side);
	}
	.side {
		position: absolute;
		inset-block: 0;
		inset-inline-end: 0;
		inline-size: var(--side);
		z-index: 5;
	}
</style>
