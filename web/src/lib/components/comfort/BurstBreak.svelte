<script lang="ts">
	import Coffee from '@lucide/svelte/icons/coffee';
	import Button from '#lib/dx/Button.svelte';
	import DotField from '#lib/dx/DotField.svelte';
	import Meter from '#lib/dx/Meter.svelte';
	import { dissolve } from '#lib/dx/dither.ts';
	import { BREAK_MIN } from '#lib/comfort/bursts.ts';
	import { bursts } from '#lib/comfort/bursts.svelte.ts';
	import { comfort } from '#lib/comfort/comfort.svelte.ts';

	/**
	 * Short bursts' break screen, over everything between two 10-minute pieces: a short break, a bar that fills as it
	 * goes (and, outside calm mode, the minutes left), and Back to it (Enter), which works at any time. When the break
	 * is over it says so and waits; nothing starts on its own.
	 */
	let now = $state(Date.now());
	$effect(() => {
		const t = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(t);
	});
	const left = $derived(bursts.breakLeft(now));
	const total = BREAK_MIN * 60_000;
	const clock = $derived(`${Math.floor(left / 60_000)}:${String(Math.ceil((left % 60_000) / 1000) % 60).padStart(2, '0')}`);
	let back = $state<HTMLElement>();
	$effect(() => back?.querySelector('button')?.focus());

	function key(e: KeyboardEvent) {
		if (e.key === 'Enter' || e.key === 'Escape') {
			e.preventDefault();
			e.stopPropagation();
			bursts.back();
		}
	}
</script>

<svelte:window onkeydown={key} />

<div class="break" role="dialog" aria-modal="true" aria-labelledby="burst-title" transition:dissolve={{ duration: 220 }}>
	<div class="band" aria-hidden="true"><DotField energy={0.25} /></div>
	<section class="card dx-pane">
		<p class="kind dx-label"><Coffee aria-hidden="true" /> Short burst done</p>
		<h2 id="burst-title" class="dx-title">{left > 0 ? 'Take a short break' : 'Ready when you are'}</h2>
		<p class="dx-soft">{left > 0 ? 'Stand up, drink some water, look at something far away.' : 'The next piece starts where you left off.'}</p>
		<Meter value={1 - left / total} label="Break so far" />
		{#if !comfort.calm && left > 0}<p class="dx-label num" role="timer" aria-live="off">{clock} left</p>{/if}
		<div class="acts" bind:this={back}>
			<Button variant={left > 0 ? 'secondary' : 'primary'} onclick={() => bursts.back()}>Back to it <kbd class="k">enter</kbd></Button>
		</div>
	</section>
</div>

<style>
	.break {
		position: fixed;
		z-index: 95;
		inset: 0;
		display: grid;
		place-items: center;
		padding: 24px;
		background: color-mix(in oklch, var(--dx-ground) 92%, transparent);
	}
	.band {
		position: absolute;
		inset-inline: 0;
		inset-block-start: 50%;
		translate: 0 -50%;
		block-size: 220px;
		opacity: 0.6;
	}
	.card {
		position: relative;
		display: grid;
		gap: 14px;
		inline-size: min(460px, 100%);
		padding: 26px 28px;
	}
	.kind {
		display: flex;
		align-items: center;
		gap: 6px;
		margin: 0;
	}
	.kind :global(svg) {
		inline-size: 14px;
		block-size: 14px;
		color: var(--dx-accent-ink);
	}
	h2,
	p {
		margin: 0;
	}
	.acts {
		display: flex;
		justify-content: flex-end;
	}
	.k {
		margin-inline-start: 6px;
		font: 11px var(--dx-mono);
		opacity: 0.7;
	}
</style>
