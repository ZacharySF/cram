<script lang="ts">
	import { reducedMotion } from './dither.ts';

	/**
	 * An agent thinking: three accent dots circling on a tilted ring, so they read as turning in 3D: the near dot
	 * grows and brightens, the far ones shrink and dim behind it, and the ring's tilt sways slowly. Reduced motion
	 * holds them still as a triangle. `size` in px is the box it turns in.
	 */
	let { size = 16, label = 'Thinking' }: { size?: number; label?: string } = $props();

	let t = $state(0);
	$effect(() => {
		if (reducedMotion()) return;
		let raf = 0;
		const start = performance.now();
		const loop = (now: number) => {
			t = (now - start) / 1000;
			raf = requestAnimationFrame(loop);
		};
		raf = requestAnimationFrame(loop);
		return () => cancelAnimationFrame(raf);
	});

	const dots = $derived.by(() => {
		const spin = t * 2.6;
		// the ring tips toward and away from you, and leans a little, so the turn never looks flat
		const tilt = 0.42 + 0.16 * Math.sin(t * 0.9);
		const lean = 0.28 * Math.sin(t * 0.6);
		return [0, 1, 2]
			.map((i) => {
				const a = spin + (i * Math.PI * 2) / 3 - Math.PI / 2;
				const x = Math.cos(a);
				const z = Math.sin(a);
				const y = z * tilt;
				return {
					x: x * Math.cos(lean) - y * Math.sin(lean),
					y: x * Math.sin(lean) + y * Math.cos(lean),
					z
				};
			})
			.sort((p, q) => p.z - q.z);
	});
</script>

<span class="orbit" role="img" aria-label={label} style:--s={`${size}px`}>
	{#each dots as d, i (i)}
		<i style:translate={`${(d.x * size * 0.34).toFixed(2)}px ${(d.y * size * 0.34 + size * 0.04).toFixed(2)}px`} style:scale={0.62 + 0.38 * ((d.z + 1) / 2)} style:opacity={0.45 + 0.55 * ((d.z + 1) / 2)}></i>
	{/each}
</span>

<style>
	.orbit {
		position: relative;
		display: inline-block;
		flex: none;
		inline-size: var(--s);
		block-size: var(--s);
		vertical-align: middle;
	}
	i {
		position: absolute;
		inset-block-start: 50%;
		inset-inline-start: 50%;
		inline-size: 26%;
		block-size: 26%;
		margin: -13% 0 0 -13%;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, color-mix(in oklch, var(--dx-accent) 55%, white), var(--dx-accent) 60%, color-mix(in oklch, var(--dx-accent) 70%, black));
		box-shadow: 0 0 calc(var(--s) * 0.25) color-mix(in oklch, var(--dx-accent) 45%, transparent);
	}
</style>
