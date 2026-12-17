<script lang="ts" module>
	export type WorkingV = 'orbit' | 'dots' | 'shimmer' | 'line' | 'ticker' | 'cursor' | 'clock' | 'tile' | 'caret';
</script>

<script lang="ts">
	import SquareStop from '@lucide/svelte/icons/square-stop';
	import Orbit from '#lib/dx/Orbit.svelte';
	import Activity from './Activity.svelte';
	import Agent from './Agent.svelte';
	import Pane from './Pane.svelte';
	import You from './You.svelte';

	/** The guide busy on an answer, shown as `v`. Every style moves; look at it live in Look closer. */
	let { v, lift = false }: { v: WorkingV; lift?: boolean } = $props();
</script>

<Pane {lift}>
	<Agent><p>Limits first: most of your recent mistakes are there.</p></Agent>
	<You text="make me a plan for the three weeks" />
	{#if v === 'orbit'}
		<p class="w"><Orbit size={18} /><span class="k">Thinking</span></p>
	{:else if v === 'dots'}
		<p class="w dots" aria-label="Working"><i></i><i></i><i></i></p>
	{:else if v === 'shimmer'}
		<div class="shim" aria-label="Working"><i style:inline-size="92%"></i><i style:inline-size="78%"></i><i style:inline-size="54%"></i></div>
	{:else if v === 'line'}
		<div class="sweep" aria-label="Working"><i></i></div>
	{:else if v === 'ticker'}
		<Activity v="ticker" live />
	{:else if v === 'cursor'}
		<p class="w"><span class="block"></span></p>
	{:else if v === 'clock'}
		<p class="w clock"><span class="dot"></span><span class="k">Working · <span class="num">0:07</span></span><span class="grow"></span><button type="button" class="stop"><SquareStop size={12} /> Stop</button></p>
	{:else if v === 'tile'}
		<p class="w"><span class="tile">G</span><span class="k">Guide is writing</span></p>
	{:else}
		<Agent><p>Three weeks, heaviest first. Week one is limits and continuity, with a checkpoint<span class="caret"></span></p></Agent>
	{/if}
</Pane>

<style>
	.w {
		display: flex;
		align-items: center;
		gap: 8px;
		min-block-size: 24px;
	}
	.k {
		font: 11px/1.4 var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.dots i {
		inline-size: 6px;
		block-size: 6px;
		background: var(--dx-accent);
		animation: hop 1.2s steps(1) infinite;
	}
	.dots i:nth-child(2) {
		animation-delay: 0.2s;
	}
	.dots i:nth-child(3) {
		animation-delay: 0.4s;
	}
	@keyframes hop {
		0%,
		60%,
		100% {
			opacity: 0.25;
		}
		20% {
			opacity: 1;
		}
	}
	.shim {
		display: grid;
		gap: 9px;
		padding-block: 4px;
	}
	.shim i {
		block-size: 9px;
		background: linear-gradient(90deg, transparent 0 30%, var(--dx-accent) 45% 55%, transparent 70% 100%) 0 0 / 300% 100%,
			color-mix(in oklch, var(--dx-ink) 18%, transparent);
		mask: var(--d8) 0 0 / 4px 4px;
		animation: shine 1.8s linear infinite;
	}
	@keyframes shine {
		from {
			background-position: 100% 0, 0 0;
		}
		to {
			background-position: 0% 0, 0 0;
		}
	}
	.sweep {
		position: relative;
		block-size: 2px;
		overflow: hidden;
		background: var(--dx-line);
	}
	.sweep i {
		position: absolute;
		inset-block: 0;
		inline-size: 30%;
		background: linear-gradient(90deg, transparent, var(--dx-accent), transparent);
		animation: run 1.4s var(--dx-ease) infinite;
	}
	@keyframes run {
		from {
			inset-inline-start: -30%;
		}
		to {
			inset-inline-start: 100%;
		}
	}
	.block,
	.caret {
		display: inline-block;
		inline-size: 9px;
		block-size: 17px;
		background: var(--dx-ink);
		animation: blink 1s steps(2) infinite;
	}
	.caret {
		inline-size: 7px;
		block-size: 14px;
		margin-inline-start: 2px;
		vertical-align: -2px;
		background: var(--dx-accent);
	}
	@keyframes blink {
		50% {
			opacity: 0;
		}
	}
	.clock .dot {
		inline-size: 6px;
		block-size: 6px;
		background: var(--dx-accent);
		animation: blink 1s steps(2) infinite;
	}
	.grow {
		flex: 1;
	}
	.stop {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 3px 8px;
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r-sm);
		color: var(--dx-ink-2);
		font: 11px/1.2 var(--dx-mono);
	}
	.tile {
		position: relative;
		display: grid;
		place-items: center;
		inline-size: 20px;
		block-size: 20px;
		color: var(--dx-ink);
		font: 13px/1 var(--dx-pixel);
		isolation: isolate;
		border: 1px solid var(--dx-a3);
	}
	.tile::before {
		content: '';
		position: absolute;
		z-index: -1;
		inset: 0;
		background: var(--dx-a3);
		mask: var(--d8) 0 0 / 4px 4px;
		animation: fillup 1.6s steps(4) infinite;
	}
	@keyframes fillup {
		0% {
			mask-image: var(--d2);
		}
		25% {
			mask-image: var(--d6);
		}
		50% {
			mask-image: var(--d10);
		}
		75% {
			mask-image: var(--d14);
		}
	}
</style>
