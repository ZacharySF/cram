<script lang="ts" module>
	import '@fontsource-variable/geist/wght.css';
	import './cram-mark.mjs';
	import type { CramMarkElement } from './cram-mark.d.mts';

	/** The mark plays once per app open: the first logo to appear draws itself, every later one is at rest. */
	let played = false;
</script>

<script lang="ts">
	import { reducedMotion } from './dither.ts';
	import { catTap } from '#lib/cat/cat.ts';
	import { theme } from './theme.svelte.ts';

	/**
	 * CRAM's name: the mark (a C dissolving in dither, the exam as a dot in its mouth) beside CRAM in Geist Bold, or the
	 * mark alone (`word={false}`), in the theme's colours (`theme.mark`: the main colour dissolving into the chat
	 * colour, the dot in the chat colour). `size` is the mark's height in CSS px; the word follows it. The first logo
	 * shown after the app opens draws itself once, unless motion is reduced. Nine clicks on it within four seconds find
	 * the Cat tutor (cat.ts); a click still does whatever the link around it does.
	 */
	let { size = 24, word = true, label = 'CRAM' }: { size?: number; word?: boolean; label?: string } = $props();

	let mark = $state<CramMarkElement>();

	$effect(() => {
		const el = mark;
		if (!el || played) return;
		played = true;
		el.reducedMotion = reducedMotion();
		void el.play();
	});
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<span class="logo" role="img" aria-label={label} style:--s={`${size}px`} onclick={catTap}>
	<cram-mark bind:this={mark} size={size} stops={theme.mark.stops} dot={theme.mark.dot} aria-hidden="true"></cram-mark>
	{#if word}<span class="word" aria-hidden="true">CRAM</span>{/if}
</span>

<style>
	.logo {
		display: inline-flex;
		align-items: center;
		gap: calc(var(--s) * 0.3);
		line-height: 0;
		color: var(--dx-ink);
	}
	cram-mark {
		flex: none;
	}
	.word {
		font-family: var(--dx-word);
		font-weight: 700;
		font-size: calc(var(--s) * 0.74);
		line-height: 1;
		letter-spacing: 0.01em;
		white-space: nowrap;
	}
</style>
