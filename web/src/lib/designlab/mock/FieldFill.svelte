<script lang="ts">
	import { dpr, threshold } from '#lib/dx/dither.ts';
	import { ink } from '#lib/dx/theme.svelte.ts';

	/**
	 * `#lib/dx/Field.svelte`'s ground (the same sparse dither, densest top left, in the palette's sweep) sized from its
	 * positioned parent instead of the window, so it draws inside a scaled mock stage.
	 */
	let w = $state(0);
	let h = $state(0);
	let el = $state<HTMLCanvasElement>();

	$effect(() => {
		const c = el;
		const sweep = ink.sweep;
		if (!c || !w || !h) return;
		const r = dpr();
		const p = Math.max(2, Math.round(3 * r));
		const W = Math.round(w * r);
		const H = Math.round(h * r);
		c.width = W;
		c.height = H;
		const g = c.getContext('2d')!;
		g.clearRect(0, 0, W, H);
		g.fillStyle = '#fff';
		const cols = Math.ceil(W / p);
		const rows = Math.ceil(H / p);
		const dot = Math.max(1, Math.round(p * 0.45));
		for (let y = 0; y < rows; y++)
			for (let x = 0; x < cols; x++) {
				const u = x / cols;
				const v = y / rows;
				const d = Math.exp(-((u * 1.1) ** 2 + (v * 1.6) ** 2) * 2.2) * 0.2 + Math.exp(-(((1 - u) * 1.4) ** 2 + ((1 - v) * 1.2) ** 2) * 3) * 0.08;
				if (d > threshold(x, y)) g.fillRect(x * p, y * p, dot, dot);
			}
		g.globalCompositeOperation = 'source-in';
		const grad = g.createLinearGradient(0, 0, W, H);
		sweep.forEach((col, i) => grad.addColorStop(i / (sweep.length - 1), col));
		g.fillStyle = grad;
		g.fillRect(0, 0, W, H);
		g.globalCompositeOperation = 'source-over';
	});
</script>

<div class="field" bind:clientWidth={w} bind:clientHeight={h} aria-hidden="true"><canvas bind:this={el}></canvas></div>

<style>
	.field {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 0;
	}
	canvas {
		width: 100%;
		height: 100%;
		image-rendering: pixelated;
		opacity: 0.35;
		display: block;
	}
</style>
