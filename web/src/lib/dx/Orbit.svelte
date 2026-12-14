<script lang="ts">
	import { reducedMotion } from './dither.ts';

	/**
	 * An agent thinking: two four-pointed accent stars circling on a tilted ring, so they read as turning in 3D: the
	 * near star grows and brightens, the far one shrinks and dims behind it, and the ring's tilt sways slowly. Reduced
	 * motion holds them still. `size` in px is the box it turns in.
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
		return [0, 1]
			.map((i) => {
				const a = spin + i * Math.PI - Math.PI / 4;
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
		/* the glow follows the star shapes (a box-shadow would be clipped by their mask) */
		filter: drop-shadow(0 0 calc(var(--s) * 0.12) color-mix(in oklch, var(--dx-accent) 50%, transparent));
	}
	i {
		position: absolute;
		inset-block-start: 50%;
		inset-inline-start: 50%;
		inline-size: 46%;
		block-size: 46%;
		margin: -23% 0 0 -23%;
		/* a sparkle: long thin points, the side ones shorter, curving into a small waist */
		mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Cpath d='M50 0C52.5 36 58 46 88 50C58 54 52.5 64 50 100C47.5 64 42 54 12 50C42 46 47.5 36 50 0Z'/%3E%3C/svg%3E") center / contain no-repeat;
		background: linear-gradient(160deg, color-mix(in oklch, var(--dx-accent) 55%, white), var(--dx-accent) 55%, color-mix(in oklch, var(--dx-accent) 70%, black));
	}
</style>
