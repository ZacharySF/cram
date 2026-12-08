<script lang="ts">
	import Play from '@lucide/svelte/icons/play';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';

	/**
	 * A picture drawn as a dithered block: `photo` is a photo of notes (soft ink on paper-dark), `video` a YouTube
	 * thumbnail (the accent sweep with a play mark and its length). Sized by the caller (`w`×`h` px).
	 */
	type Ramp = 'up' | 'down' | 'left' | 'right' | 'center' | 'flat';
	let {
		kind = 'photo',
		w,
		h,
		ramp = 'center',
		length
	}: { kind?: 'photo' | 'video'; w: number; h: number; ramp?: Ramp; length?: string } = $props();
</script>

<span class="thumb {kind}" style:inline-size={`${w}px`} style:block-size={`${h}px`} aria-hidden="true">
	{#if kind === 'photo'}
		<DitherFill {ramp} from={-0.15} to={0.55} cell={2} colors={[ink.soft]} opacity={0.45} />
		{#if h >= 60}
			<span class="lines">{#each [78, 64, 82, 50, 70, 40] as l, i (i)}<i style:inline-size={`${l}%`}></i>{/each}</span>
		{/if}
	{:else}
		<DitherFill {ramp} from={-0.1} to={0.85} cell={3} colors={ink.sweep} opacity={0.8} />
		<span class="play"><Play /></span>
		{#if length}<span class="len">{length}</span>{/if}
	{/if}
</span>

<style>
	.thumb {
		position: relative;
		isolation: isolate;
		display: inline-block;
		flex: none;
		overflow: hidden;
		border: 1px solid var(--dx-line-2);
		border-radius: 6px;
		background: var(--dx-pane-2);
	}
	.play {
		position: absolute;
		inset: 0;
		margin: auto;
		display: grid;
		place-items: center;
		inline-size: 30px;
		block-size: 30px;
		border-radius: 999px;
		background: oklch(0 0 0 / 0.55);
		color: var(--dx-ink);
	}
	.play :global(svg) {
		inline-size: 13px;
		block-size: 13px;
		fill: currentColor;
	}
	.len {
		position: absolute;
		inset-inline-end: 6px;
		inset-block-end: 6px;
		padding: 1px 5px;
		border-radius: 4px;
		background: oklch(0 0 0 / 0.7);
		color: var(--dx-ink);
		font: 600 10.5px / 1.4 var(--pk-ui);
		font-variant-numeric: tabular-nums;
	}
	.photo {
		background: color-mix(in oklch, var(--dx-ink) 16%, var(--dx-pane));
	}
	.lines {
		position: absolute;
		inset: 14% 12%;
		display: grid;
		align-content: start;
		gap: 9%;
	}
	.lines i {
		display: block;
		block-size: 2px;
		border-radius: 2px;
		background: color-mix(in oklch, var(--dx-ground) 70%, transparent);
	}
</style>
