<script lang="ts">
	import type { Snippet } from 'svelte';
	import Bar from './Bar.svelte';
	import Box from './Box.svelte';
	import Sky from './Sky.svelte';
	import ThemeBar from './ThemeBar.svelte';
	import { DITHER_VARS } from './dither.ts';
	import { look, themeOf, themeStyle } from './themes.svelte.ts';

	/**
	 * A chat as the dock draws it, filling the preview: the sky under a dark wash, the bar (or `head`), the log held to
	 * its foot the way a chat sits scrolled to the newest message, and the chat box (or `foot`). `col` caps the reading
	 * column; `lift` puts the look switcher beside the question's title.
	 */
	let {
		children,
		head,
		foot,
		lift = false,
		bar = true,
		box = true,
		who = 'guide',
		col = 760,
		gap = 18,
		top = false,
		raw = false,
		wash = true
	}: {
		children: Snippet;
		head?: Snippet;
		foot?: Snippet;
		lift?: boolean;
		bar?: boolean;
		box?: boolean;
		who?: string;
		col?: number;
		gap?: number;
		/** the log starts at the top instead of sitting at its foot (an empty chat) */
		top?: boolean;
		/** the children fill the space under the bar themselves: no column, no padding */
		raw?: boolean;
		/** the dark wash over the sky; off where a layout draws its own panes on the sky */
		wash?: boolean;
	} = $props();

	const t = $derived(themeOf(look.theme));
</script>

<div class="dx pane" style="{themeStyle(t)}; {DITHER_VARS}; --col: {col}px; --gap: {gap}px">
	<Sky />
	{#if wash}<div class="wash"></div>{/if}
	<ThemeBar {lift} />
	<div class="head">
		{#if head}{@render head()}{:else if bar}<Bar />{/if}
	</div>
	{#if raw}
		<div class="raw">{@render children()}</div>
	{:else}
		<div class="log" class:top>
			<div class="col">{@render children()}</div>
		</div>
	{/if}
	<div class="foot">
		{#if foot}{@render foot()}{:else if box}<div class="col"><Box {who} /></div>{/if}
	</div>
</div>

<style>
	.pane {
		position: relative;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr) auto;
		block-size: 100%;
		overflow: hidden;
		background: var(--dx-ground);
		color: var(--dx-ink);
		font-family: var(--dx-sans);
		font-size: 15px;
		line-height: 1.55;
	}
	.wash {
		position: absolute;
		inset: 0;
		background: color-mix(in oklch, var(--dx-pane-solid) 62%, transparent);
	}
	.head,
	.log,
	.raw,
	.foot {
		position: relative;
		min-inline-size: 0;
	}
	.log {
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		overflow: hidden;
		padding: 14px 16px 10px;
	}
	.log.top {
		justify-content: flex-start;
	}
	.raw {
		min-block-size: 0;
		overflow: hidden;
	}
	.col {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--gap);
		inline-size: 100%;
		max-inline-size: var(--col);
		margin-inline: auto;
	}
	.foot {
		padding: 0 16px 12px;
	}
	.foot:empty {
		display: none;
	}
	.pane :global(p) {
		margin: 0;
	}
</style>
