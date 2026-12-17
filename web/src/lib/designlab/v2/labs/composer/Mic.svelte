<script lang="ts">
	import Mic from '@lucide/svelte/icons/mic';
	import Square from '@lucide/svelte/icons/square';
	import type { MicStyle } from './spec.ts';

	/** The mic's button in one of its styles; `level` (0–1) is how loud the voice is, `clock` how long it has listened. */
	let {
		look,
		listening,
		level,
		clock,
		disabled = false,
		onclick
	}: { look: MicStyle; listening: boolean; level: number; clock: string; disabled?: boolean; onclick: () => void } = $props();
</script>

{#if look === 'hold'}
	<button type="button" class="hold" class:live={listening} {disabled} {onclick} style:--lv={level}>
		<span class="bar" aria-hidden="true"></span>
		<Mic />
		{#if listening}<span>Listening</span><span class="clock">{clock}</span><span class="hint">tap to stop</span>{:else}<span>Hold <kbd>Space</kbd> to talk</span>{/if}
	</button>
{:else}
	<button
		type="button"
		class={`mic m-${look}`}
		class:live={listening}
		style:--lv={level}
		aria-pressed={listening}
		aria-label={listening ? 'Stop dictating' : 'Dictate'}
		{disabled}
		{onclick}
	>
		{#if look === 'level'}<span class="fill" aria-hidden="true"></span>{/if}
		{#if look === 'round' && listening}<span class="ring" aria-hidden="true"></span><span class="ring two" aria-hidden="true"></span>{/if}
		{#if listening && look !== 'level' && look !== 'round'}<Square />{:else}<Mic />{/if}
	</button>
{/if}

<style>
	.mic {
		position: relative;
		isolation: isolate;
		display: grid;
		place-items: center;
		flex: none;
		inline-size: 34px;
		block-size: 28px;
		padding: 0;
		border: 0;
		border-radius: max(1px, calc(var(--dx-r) - 1px));
		background: var(--dx-line);
		color: var(--dx-ink-3);
		cursor: pointer;
	}
	.mic :global(svg) {
		position: relative;
		inline-size: 14px;
		block-size: 14px;
	}
	.mic:hover:not(:disabled) {
		background: var(--dx-line-2);
		color: var(--dx-ink);
	}
	.mic:disabled {
		opacity: 0.45;
		cursor: default;
	}
	.mic.live :global(svg) {
		inline-size: 12px;
		block-size: 12px;
		fill: currentColor;
	}

	/* today: the chat colour, its ring swelling with the voice */
	.m-today.live,
	.m-ghost.live,
	.m-wave.live {
		background: color-mix(in oklch, var(--dx-chat) 22%, transparent);
		color: var(--dx-chat);
		box-shadow: inset 0 0 0 calc(1px + var(--lv) * 2px) var(--dx-chat);
	}

	/* inside the box beside Send: bare until it listens */
	.m-inside {
		background: none;
		inline-size: 30px;
		block-size: 30px;
		align-self: center;
	}
	.m-inside.live {
		background: var(--dx-chat);
		color: var(--on-chat);
	}

	/* round, beside the box; listening it fills and rings spread from it */
	.m-round {
		inline-size: 38px;
		block-size: 38px;
		border-radius: 999px;
		background: var(--dx-sunk);
		box-shadow: inset 0 0 0 1px var(--dx-line-2);
		color: var(--dx-ink-2);
	}
	.m-round :global(svg) {
		inline-size: 16px;
		block-size: 16px;
	}
	.m-round.live {
		background: var(--dx-chat);
		color: var(--on-chat);
		box-shadow: none;
	}
	.m-round.live :global(svg) {
		fill: none;
		inline-size: 16px;
		block-size: 16px;
	}
	.ring {
		position: absolute;
		inset: -7px;
		z-index: -1;
		border-radius: 999px;
		background: var(--dx-chat);
		mask: var(--t24);
		opacity: calc(0.35 + var(--lv) * 0.5);
		animation: spread 1.6s ease-out infinite;
	}
	.ring.two {
		inset: -14px;
		mask: var(--t8);
		animation-delay: 0.5s;
	}
	@keyframes spread {
		from {
			transform: scale(0.75);
		}
		to {
			transform: scale(1.1);
			opacity: 0;
		}
	}

	/* the key fills with the chat colour from its foot as loud as the voice is */
	.m-level {
		overflow: hidden;
	}
	.m-level .fill {
		position: absolute;
		inset: auto 0 0;
		z-index: -1;
		block-size: calc(var(--lv) * 100%);
		background: var(--dx-chat);
		mask: var(--rise);
		transition: block-size 0.1s linear;
	}
	.m-level.live {
		color: var(--dx-ink);
		box-shadow: inset 0 0 0 1px var(--dx-chat);
	}
	.m-level.live :global(svg) {
		fill: none;
		inline-size: 14px;
		block-size: 14px;
	}

	/* a wide bar under the box */
	.hold {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		inline-size: 100%;
		block-size: 30px;
		padding: 0 12px;
		border: 1px dashed var(--dx-line-2);
		border-radius: var(--dx-r);
		background: none;
		font: 500 11.5px var(--dx-mono);
		color: var(--dx-ink-3);
		cursor: pointer;
	}
	.hold :global(svg) {
		inline-size: 13px;
		block-size: 13px;
	}
	.hold kbd {
		padding: 0 4px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r-sm);
		font: inherit;
	}
	.hold:hover {
		color: var(--dx-ink);
		border-color: var(--dx-line-3);
	}
	.hold .bar {
		position: absolute;
		inset: 0 auto 0 0;
		z-index: -1;
		inline-size: 0;
		background: var(--dx-chat);
		mask: var(--t16);
	}
	.hold.live {
		border-style: solid;
		border-color: var(--dx-chat);
		color: var(--dx-ink);
	}
	.hold.live .bar {
		inline-size: calc(30% + var(--lv) * 70%);
		transition: inline-size 0.12s linear;
	}
	.hold .clock {
		font-variant-numeric: tabular-nums;
		color: var(--dx-chat-ink);
	}
	.hold .hint {
		margin-inline-start: auto;
		color: var(--dx-ink-3);
	}
	@media (prefers-reduced-motion: reduce) {
		.ring {
			animation: none;
		}
	}
</style>
