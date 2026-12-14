<script lang="ts">
	import Swords from '@lucide/svelte/icons/swords';
	import Footprints from '@lucide/svelte/icons/footprints';
	import Compass from '@lucide/svelte/icons/compass';
	import BookOpenText from '@lucide/svelte/icons/book-open-text';
	import Wrench from '@lucide/svelte/icons/wrench';
	import Zap from '@lucide/svelte/icons/zap';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';

	/**
	 * A learning type's mark: a square of the theme's dither, dense at the top and thinning downward (the same for
	 * every type), the type's glyph in ink over it. `size` in px. Unknown ids get the compass.
	 */
	let { id, size = 64 }: { id: string; size?: number } = $props();
	const GLYPH = { sparring: Swords, apprentice: Footprints, cartographer: Compass, storyteller: BookOpenText, tinkerer: Wrench, sprinter: Zap };
	const Glyph = $derived(GLYPH[id as keyof typeof GLYPH] ?? Compass);
</script>

<span class="emblem" style:--s={`${size}px`}>
	<DitherFill ramp="up" from={-0.2} to={0.95} cell={Math.max(2, Math.round(size / 24))} colors={ink.sweep} />
	<span class="glyph"><Glyph size={Math.round(size * 0.42)} strokeWidth={1.75} aria-hidden="true" /></span>
</span>

<style>
	.emblem {
		position: relative;
		display: inline-grid;
		place-items: center;
		inline-size: var(--s);
		block-size: var(--s);
		flex: none;
		border: 1px solid var(--dx-line-2);
		border-radius: calc(var(--s) * 0.22);
		background: var(--dx-sunk);
		overflow: hidden;
	}
	.glyph {
		position: relative;
		display: grid;
		place-items: center;
		color: var(--dx-ink);
		filter: drop-shadow(0 1px 6px oklch(0 0 0 / 0.7));
	}
</style>
