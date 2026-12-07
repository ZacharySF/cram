<script lang="ts">
	import { dpr, threshold } from './dither.ts';
	import { ink } from './theme.svelte.ts';

	/**
	 * The ground every pane sits on: a still, sparse ordered dither in the palette's field hue, densest toward the top
	 * left and thinning away. Drawn once per size and palette; no animation, so it costs nothing while studying.
	 */
	let el = $state<HTMLCanvasElement>();
	let w = $state(0);
	let h = $state(0);

	$effect(() => {
		const onResize = () => {
			w = innerWidth;
			h = innerHeight;
		};
		onResize();
		addEventListener('resize', onResize);
		return () => removeEventListener('resize', onResize);
	});

	$effect(() => {
		const c = el;
		const hue = ink.field;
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
		void hue;
	});
</script>

<canvas bind:this={el} aria-hidden="true"></canvas>

<style>
	canvas {
		position: fixed;
		inset: 0;
		width: 100vw;
		height: 100vh;
		pointer-events: none;
		image-rendering: pixelated;
		opacity: 0.35;
		z-index: 0;
	}
</style>
