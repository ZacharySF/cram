<script lang="ts">
	import type { Snippet } from 'svelte';

	/**
	 * A mock drawn at CRAM's desktop size (1440×900) and scaled to the room it has, so side by side
	 * and actual size show the same picture. Decorative and inert: the label names it. The lab holds ~180
	 * mocks with canvases, so a mock mounts only while within ~1.5 screens of the viewport.
	 */
	let { width = 1440, height = 900, label, children }: { width?: number; height?: number; label: string; children: Snippet } = $props();
	let room = $state(0);
	let near = $state(false);
	let box = $state<HTMLDivElement>();
	const scale = $derived(Math.min(1, room / width));

	$effect(() => {
		const el = box;
		if (!el) return;
		const io = new IntersectionObserver(([entry]) => (near = entry.isIntersecting), { rootMargin: '150% 0px' });
		io.observe(el);
		return () => io.disconnect();
	});
</script>

<div class="screen" bind:this={box} bind:clientWidth={room} style:max-width={`${width}px`} style:height={`${height * scale}px`} role="img" aria-label={label}>
	{#if room && near}
		<div class="stage" inert aria-hidden="true" style:width={`${width}px`} style:height={`${height}px`} style:transform={`scale(${scale})`}>
			{@render children()}
		</div>
	{/if}
</div>

<style>
	.screen {
		background: #06080c;
		position: relative;
		width: 100%;
		overflow: hidden;
		border-radius: 12px;
		outline: 1px solid #2c2c2e;
	}
	.stage {
		position: absolute;
		top: 0;
		left: 0;
		overflow: hidden;
		transform-origin: 0 0;
		background: #000;
	}
	.stage > :global(*) {
		width: 100%;
		height: 100%;
	}
</style>
