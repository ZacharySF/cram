<script lang="ts">
	import type { Snippet } from 'svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import type { Course } from '#lib/api/bindings.ts';
	import { PALETTES, lookOf } from '#lib/dx/palettes.ts';
	import { ink, lookVars, provideLook } from '#lib/dx/theme.svelte.ts';

	/**
	 * A course on Home in its own colours: a band of its look's dither on top of its pane, and the pane inside wearing
	 * that look (accent, hairlines, the recall meter). A course with no look of its own wears the app's.
	 */
	let { course, children }: { course: Course; children: Snippet } = $props();

	const look = $derived(lookOf(course.settings));
	provideLook(() => look);
	const sweep = $derived.by(() => {
		if (!look) return ink.sweep;
		const p = PALETTES[look];
		return [p.a1, p.a2, p.a3];
	});
</script>

<div class="tint" class:dx={look !== null} style={look ? lookVars(PALETTES[look]) : undefined}>
	<div class="band" aria-hidden="true"><DitherFill ramp="up" from={0.1} to={1} colors={sweep} cell={3} /></div>
	{@render children()}
</div>

<style>
	.tint {
		display: grid;
		/* the band, then the pane filling the rest, so every card in a Home row is the same height */
		grid-template-rows: auto 1fr;
		min-inline-size: 0;
	}
	/* sits on the pane's top edge, so band and pane read as one card */
	.band {
		position: relative;
		block-size: 72px;
		overflow: hidden;
		border: 1px solid var(--dx-line);
		border-block-end: 0;
		background: color-mix(in oklch, var(--dx-accent) 10%, color-mix(in oklch, var(--dx-pane-solid) 72%, transparent));
	}
</style>
