<script lang="ts">
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import Mic from '@lucide/svelte/icons/mic';
	import Square from '@lucide/svelte/icons/square';
	import { scale } from 'svelte/transition';
	import type { SendStyle } from './spec.ts';

	/**
	 * Send in one of its styles. `typed` there is something to send; `ready` it can go now (not locked, not sending);
	 * `fill` (0–1) how much is typed, for the rising dither. `merged`: the mic's button too, a mic while the box is
	 * empty and Stop while listening.
	 */
	let {
		look,
		typed,
		ready,
		fill = 0,
		merged = false,
		listening = false,
		sending = false,
		onsend,
		onmic
	}: {
		look: SendStyle;
		typed: boolean;
		ready: boolean;
		fill?: number;
		merged?: boolean;
		listening?: boolean;
		sending?: boolean;
		onsend: () => void;
		onmic: () => void;
	} = $props();

	const asMic = $derived(merged && !typed);
	const on = $derived(ready || (asMic && !sending));
</script>

{#snippet pixelArrow()}
	<svg class="px" viewBox="0 0 7 8" aria-hidden="true" shape-rendering="crispEdges">
		<path d="M3 0h1v1h1v1h1v1h1v1H5v4H2V4H0V3h1V2h1V1h1z" fill="currentColor" />
	</svg>
{/snippet}

{#if look === 'hidden'}
	{#if typed}
		<button type="button" class="send s-solid" class:ready aria-label="Send" disabled={!ready} onclick={onsend} transition:scale={{ duration: 140, start: 0.6 }}
			><ArrowUp /></button
		>
	{/if}
{:else if look === 'text'}
	<button type="button" class="send s-text" class:ready aria-label="Send" disabled={!ready} onclick={onsend}>Send <kbd>⏎</kbd></button>
{:else if look === 'keycap'}
	<button type="button" class="send s-keycap" class:ready aria-label="Send" disabled={!ready} onclick={onsend}><span class="cap">⏎</span></button>
{:else}
	<button
		type="button"
		class={`send s-${look}`}
		class:ready={on}
		class:mic={asMic}
		class:live={asMic && listening}
		class:sending
		aria-label={asMic ? (listening ? 'Stop dictating' : 'Dictate') : 'Send'}
		disabled={!on}
		onclick={asMic ? onmic : onsend}
	>
		{#if look === 'rise'}<span class="fill" style:block-size={`${Math.round(fill * 100)}%`} class:full={fill >= 1}></span>{/if}
		{#if asMic && listening}<Square />{:else if asMic}<Mic />{:else if look === 'pixel'}{@render pixelArrow()}{:else}<ArrowUp />{/if}
	</button>
{/if}

<style>
	.send {
		position: relative;
		isolation: isolate;
		display: grid;
		place-items: center;
		flex: none;
		align-self: stretch;
		min-block-size: 30px;
		inline-size: 34px;
		padding: 0;
		border: 0;
		border-radius: max(1px, calc(var(--dx-r) - 1px));
		background: var(--dx-line);
		color: var(--dx-ink-3);
		cursor: pointer;
		transition:
			background 0.15s var(--dx-ease),
			color 0.15s var(--dx-ease),
			border-color 0.15s var(--dx-ease);
	}
	.send:disabled {
		cursor: default;
	}
	.send :global(svg) {
		position: relative;
		inline-size: 16px;
		block-size: 16px;
	}
	.sending {
		opacity: 0.6;
	}

	/* today: a quiet key, the chat colour with its light ink once there's something to send */
	.s-key.ready {
		background: var(--dx-chat);
		color: var(--dx-chat-ink);
	}

	/* the chat colour with a dark, heavier arrow */
	.s-solid.ready,
	.s-strip.ready,
	.s-morph.ready:not(.mic) {
		background: var(--dx-chat);
		color: var(--on-chat);
	}
	.s-solid :global(svg),
	.s-morph :global(svg),
	.s-strip :global(svg),
	.s-circle :global(svg),
	.s-ink :global(svg) {
		stroke-width: 2.6;
	}

	.s-circle {
		align-self: center;
		inline-size: 32px;
		block-size: 32px;
		min-block-size: 0;
		border-radius: 999px;
		background: none;
		box-shadow: inset 0 0 0 1px var(--dx-line-2);
	}
	.s-circle.ready {
		background: var(--dx-chat);
		color: var(--on-chat);
		box-shadow: none;
	}

	.s-arrow {
		background: none;
		inline-size: 32px;
		color: var(--dx-ink-3);
		opacity: 0.55;
	}
	.s-arrow :global(svg) {
		inline-size: 19px;
		block-size: 19px;
		stroke-width: 2.4;
	}
	.s-arrow.ready {
		color: var(--dx-chat-ink);
		opacity: 1;
	}
	.s-arrow.ready:hover {
		background: var(--dx-dot-hover-flat) left top / var(--dx-dot-flat-size);
	}

	.s-text {
		align-self: center;
		inline-size: auto;
		min-block-size: 28px;
		padding: 0 9px;
		display: inline-flex;
		gap: 6px;
		align-items: center;
		background: none;
		border: 1px solid var(--dx-line);
		font: 500 11.5px var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.s-text kbd {
		font: inherit;
		opacity: 0.8;
	}
	.s-text.ready {
		color: var(--dx-ink);
		border-color: color-mix(in oklch, var(--dx-chat) 70%, transparent);
		background: color-mix(in oklch, var(--dx-chat) 14%, transparent);
	}
	.s-text.ready kbd {
		color: var(--dx-chat-ink);
		opacity: 1;
	}

	/* the chat colour rises through the key in dither as you type, solid once there's a sentence */
	.s-rise {
		overflow: hidden;
		color: var(--dx-ink-3);
	}
	.s-rise .fill {
		position: absolute;
		inset: auto 0 0;
		z-index: -1;
		background: var(--dx-chat);
		mask: var(--rise);
		transition: block-size 0.2s var(--dx-ease);
	}
	.s-rise .fill.full {
		mask: none;
	}
	.s-rise.ready {
		color: var(--dx-ink);
	}
	.s-rise.ready:has(.full) {
		color: var(--on-chat);
	}

	/* a mic while the box is empty, the send arrow once there's text */
	.s-morph.mic {
		background: var(--dx-line);
		color: var(--dx-ink-2);
	}
	.s-morph.mic:hover {
		background: var(--dx-line-2);
		color: var(--dx-ink);
	}
	.s-morph.live,
	.s-morph.live:hover {
		background: color-mix(in oklch, var(--dx-chat) 22%, transparent);
		color: var(--dx-chat);
		box-shadow: inset 0 0 0 2px var(--dx-chat);
	}
	.s-morph :global(svg) {
		animation: turn 0.18s var(--dx-ease);
	}
	@keyframes turn {
		from {
			transform: rotate(-60deg) scale(0.6);
			opacity: 0;
		}
	}

	/* the one primary action as inverted ink, the rest of CRAM's way */
	.s-ink.ready {
		background: var(--dx-ink);
		color: var(--dx-ground);
	}

	/* an Enter keycap */
	.s-keycap {
		align-self: center;
		inline-size: auto;
		min-block-size: 0;
		padding: 0;
		background: none;
	}
	.cap {
		display: grid;
		place-items: center;
		min-inline-size: 34px;
		block-size: 28px;
		padding: 0 8px 2px;
		border: 1px solid var(--dx-line-2);
		border-block-end-width: 3px;
		border-radius: var(--dx-r);
		background: var(--dx-pane-solid);
		font: 600 13px var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.s-keycap.ready .cap {
		color: var(--on-chat);
		background: var(--dx-chat);
		border-color: color-mix(in oklch, var(--dx-chat) 55%, black);
	}
	.s-keycap.ready:active .cap {
		border-block-end-width: 1px;
		transform: translateY(2px);
	}

	/* the box's whole right edge, flush, behind a hairline */
	.s-strip {
		inline-size: 42px;
		margin-block: calc(-1 * var(--pad, 4px));
		margin-inline-end: calc(-1 * var(--pad, 4px));
		border-radius: 0;
		background: none;
		box-shadow: inset 1px 0 0 var(--dx-line-2);
	}

	/* a pixel-drawn arrow on the chat colour */
	.s-pixel {
		background: none;
		box-shadow: inset 0 0 0 1px var(--dx-line-2);
	}
	.s-pixel .px {
		inline-size: 11px;
		block-size: 13px;
	}
	.s-pixel.ready {
		background: var(--dx-chat);
		color: var(--on-chat);
		box-shadow: none;
	}

	.send.ready:not(.s-arrow, .s-text, .s-keycap, .mic):hover {
		filter: brightness(1.08);
	}
</style>
