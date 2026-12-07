<script lang="ts">
	import { dpr, reducedMotion, threshold } from './dither.ts';
	import { ink } from './theme.svelte.ts';

	/**
	 * A living band of dots behind whatever sits in its middle (the `+` box): ordered-dither dots whose density drifts
	 * like slow water, densest along the centre line and thinning to nothing at the edges. `energy` (0–1) gathers
	 * and quickens it, for typing and for Jev reading. Draws at 30 fps at most, stops off-screen, holds one frame with
	 * reduced motion.
	 */
	let { energy = 0, pitch = 3 }: { energy?: number; pitch?: number } = $props();

	let el = $state<HTMLCanvasElement>();
	let level = 0;

	$effect(() => {
		const c = el;
		if (!c) return;
		const g = c.getContext('2d')!;
		let W = 0,
			H = 0,
			ratio = dpr();
		const ro = new ResizeObserver(([e]) => {
			ratio = dpr();
			W = Math.round(e.contentRect.width * ratio);
			H = Math.round(e.contentRect.height * ratio);
			c.width = W;
			c.height = H;
			draw(performance.now() / 1000);
		});
		ro.observe(c);

		const draw = (t: number) => {
			if (!W || !H) return;
			const p = Math.max(2, Math.round(pitch * ratio));
			const dot = Math.max(1, Math.round(p * 0.5));
			const cols = Math.ceil(W / p);
			const rows = Math.ceil(H / p);
			const e = level;
			const speed = 0.35 + e * 0.9;
			g.globalCompositeOperation = 'source-over';
			g.clearRect(0, 0, W, H);
			g.fillStyle = '#fff';
			for (let y = 0; y < rows; y++) {
				const v = (y + 0.5) / rows - 0.5;
				const Y = y * pitch;
				// soft gaussian falloff on both axes, so the field never meets an edge
				const band = Math.exp(-((v / 0.18) ** 2));
				for (let x = 0; x < cols; x++) {
					const u = (x + 0.5) / cols - 0.5;
					const X = x * pitch;
					const edge = Math.exp(-((u / 0.32) ** 2));
					const flow = 0.5 + 0.3 * Math.sin(X * 0.022 + t * speed * 1.3) * Math.cos(Y * 0.05 - t * speed) + 0.2 * Math.sin((X + Y * 1.7) * 0.011 - t * speed * 0.8);
					// tails cut off so stray dots never reach the text above and below
					const d = Math.max(0, band * edge * (0.45 + 0.55 * flow) * (0.95 + e * 0.3) - 0.06);
					if (d > threshold(x, y)) g.fillRect(x * p, y * p, dot, dot);
				}
			}
			g.globalCompositeOperation = 'source-in';
			// built each frame, so a palette change shows at once
			const grad = g.createLinearGradient(0, 0, W, 0);
			ink.sweep.forEach((col, i, all) => grad.addColorStop(i / (all.length - 1), col));
			g.fillStyle = grad;
			g.fillRect(0, 0, W, H);
		};

		if (reducedMotion()) {
			level = energy;
			draw(4);
			return () => ro.disconnect();
		}
		let raf = 0;
		let last = 0;
		let visible = true;
		const loop = (now: number) => {
			raf = requestAnimationFrame(loop);
			level += (energy - level) * 0.08;
			if (now - last < 33) return;
			last = now;
			draw(now / 1000);
		};
		const io = new IntersectionObserver(([e]) => {
			visible = e.isIntersecting;
			cancelAnimationFrame(raf);
			if (visible) raf = requestAnimationFrame(loop);
		});
		io.observe(c);
		return () => {
			ro.disconnect();
			io.disconnect();
			cancelAnimationFrame(raf);
		};
	});
</script>

<canvas bind:this={el} aria-hidden="true"></canvas>

<style>
	canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		pointer-events: none;
		image-rendering: pixelated;
	}
</style>
