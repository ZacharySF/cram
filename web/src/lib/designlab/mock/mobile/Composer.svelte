<script lang="ts">
	import Mic from '@lucide/svelte/icons/mic';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';

	/**
	 * The phone chat's composer: an 8px field with send. `talk="big"` puts a big round hold-to-talk button beside it;
	 * `talk="holding"` is that button held: grown with the accent dither inside, the field turned into the live
	 * recording (time and level), and how to cancel.
	 */
	let { talk = 'none', placeholder = 'Message the tutor' }: { talk?: 'none' | 'big' | 'holding'; placeholder?: string } = $props();

	const LEVELS = [3, 6, 10, 16, 12, 20, 26, 18, 9, 14, 22, 28, 20, 12, 7, 11, 17, 24, 15, 8, 5, 9, 4];
</script>

<div class="compose" class:talk={talk !== 'none'}>
	{#if talk === 'holding'}
		<div class="live pk-input">
			<i class="rec"></i>
			<span class="time">0:04</span>
			<span class="wave">{#each LEVELS as h, i (i)}<i style:block-size={`${h}px`}></i>{/each}</span>
		</div>
	{:else}
		<div class="field pk-input">
			<span class="ph">{placeholder}</span>
			{#if talk === 'none'}<span class="send"><ArrowUp /></span>{/if}
		</div>
	{/if}
	{#if talk !== 'none'}
		<span class="mic" class:held={talk === 'holding'}>
			{#if talk === 'holding'}<DitherFill ramp="center" from={-0.4} to={0.7} lift={1} cell={3} colors={[ink.accent]} />{/if}
			<Mic />
		</span>
	{/if}
</div>
{#if talk === 'big'}<p class="say pk-faint">Hold to talk</p>{/if}
{#if talk === 'holding'}<p class="say pk-soft"><ChevronLeft />Slide left to cancel · let go to send</p>{/if}

<style>
	.compose {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 10px 14px 0;
	}
	.field,
	.live {
		flex: 1;
		min-block-size: 48px;
		padding: 0 6px 0 14px;
		font-size: 15.5px;
	}
	.ph {
		flex: 1;
	}
	.send {
		display: inline-grid;
		place-items: center;
		inline-size: 36px;
		block-size: 36px;
		border-radius: 999px;
		background: var(--dx-line-2);
		color: var(--dx-ink-2);
	}
	.send :global(svg) {
		inline-size: 18px;
		block-size: 18px;
	}
	.live {
		border-color: var(--dx-accent);
		color: var(--dx-ink);
		gap: 10px;
	}
	.rec {
		inline-size: 10px;
		block-size: 10px;
		border-radius: 999px;
		background: var(--dx-a1);
		flex: none;
	}
	.time {
		font-variant-numeric: tabular-nums;
		font-size: 14px;
		color: var(--dx-ink-2);
	}
	.wave {
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 2px;
		block-size: 30px;
		padding-inline-end: 8px;
	}
	.wave i {
		inline-size: 3px;
		border-radius: 2px;
		background: var(--dx-ink-2);
	}
	.mic {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		display: inline-grid;
		place-items: center;
		inline-size: 64px;
		block-size: 64px;
		flex: none;
		border-radius: 999px;
		background: var(--dx-ink);
		color: var(--dx-ground);
	}
	.mic :global(svg) {
		position: relative;
		z-index: 1;
		inline-size: 26px;
		block-size: 26px;
	}
	.mic.held {
		inline-size: 72px;
		block-size: 72px;
		margin-block: -4px;
		box-shadow:
			0 0 0 8px color-mix(in oklch, var(--dx-accent) 26%, transparent),
			0 0 0 20px color-mix(in oklch, var(--dx-accent) 10%, transparent);
	}
	.say {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 4px;
		margin: 8px 0 0;
		padding-inline: 14px;
		font-size: 12.5px;
	}
	.say :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}
</style>
