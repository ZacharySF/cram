<script lang="ts">
	import { threshold } from '#lib/dx/dither.ts';

	/** A course pane's banner: the theme's sweep left to right, in Bayer dots thickening downward. */
	let { colors }: { colors: [string, string, string] } = $props();

	let el = $state<HTMLCanvasElement>();
	let w = $state(0);
	let h = $state(0);

	$effect(() => {
		const c = el;
		if (!c || !w || !h) return;
		// two device pixels per cell (four on a 2× screen), so every cell lands whole
		const r = devicePixelRatio || 1;
		const pitch = 2 * Math.max(1, Math.round(r));
		c.width = Math.round((w * r) / pitch);
		c.height = Math.round((h * r) / pitch);
		const g = c.getContext('2d')!;
		const grad = g.createLinearGradient(0, 0, c.width, 0);
		colors.forEach((col, i) => grad.addColorStop(i / 2, col));
		g.fillStyle = grad;
		g.fillRect(0, 0, c.width, c.height);
		const img = g.getImageData(0, 0, c.width, c.height);
		for (let y = 0; y < c.height; y++)
			for (let x = 0; x < c.width; x++) if ((y + 0.5) / c.height <= threshold(x, y) * 1.15) img.data[(y * c.width + x) * 4 + 3] = 0;
		g.putImageData(img, 0, 0);
	});
</script>

<div class="strip" bind:clientWidth={w} bind:clientHeight={h}><canvas bind:this={el} aria-hidden="true"></canvas></div>

<style>
	.strip {
		position: relative;
		block-size: 100%;
	}
	canvas {
		position: absolute;
		inset: 0;
		inline-size: 100%;
		block-size: 100%;
		image-rendering: pixelated;
	}
</style>
