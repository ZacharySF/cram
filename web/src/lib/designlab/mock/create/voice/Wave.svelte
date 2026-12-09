<script lang="ts">
	import { dpr, reducedMotion, threshold } from '#lib/dx/dither.ts';
	import { ink } from '#lib/dx/theme.svelte.ts';

	/**
	 * A voice waveform drawn in CRAM's dither, filling its positioned parent: syllable bumps mirrored about the
	 * centre line, solid in the core and dithering out at the crest, tapering to nothing at both ends, coloured with
	 * the accent sweep. It scrolls slowly as if listening (30 fps at most, off-screen stops, reduced motion holds one
	 * frame). `energy` (0–1) sets how loud the voice is.
	 */
	let { energy = 0.8, pitch = 3, seed = 0 }: { energy?: number; pitch?: number; seed?: number } = $props();

	let el = $state<HTMLCanvasElement>();

	function loud(X: number) {
		const syll = Math.abs(Math.sin(X * 0.19)) ** 0.6;
		const words = 0.35 + 0.65 * Math.sqrt(0.5 + 0.5 * Math.sin(X * 0.043 + 1.3));
		const breath = 0.7 + 0.3 * Math.sin(X * 0.011 + 0.4);
		const jitter = 0.88 + 0.12 * Math.sin(X * 1.7) * Math.sin(X * 0.9);
		return (0.08 + 0.92 * syll * words * breath) * jitter;
	}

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
			const dot = Math.max(1, Math.round(p * 0.6));
			const cols = Math.ceil(W / p);
			const rows = Math.ceil(H / p);
			const shift = seed * 97 + t * 16;
			g.globalCompositeOperation = 'source-over';
			g.clearRect(0, 0, W, H);
			g.fillStyle = '#fff';
			for (let x = 0; x < cols; x++) {
				const u = (x + 0.5) / cols - 0.5;
				const taper = Math.exp(-((u / 0.34) ** 4));
				const a = energy * loud(x + shift) * taper;
				for (let y = 0; y < rows; y++) {
					const v = Math.abs((y + 0.5) / rows - 0.5) * 2;
					// solid to 55% of the crest, dithering out just past it; a faint line holds the centre in silence
					let d = a <= 0 ? 0 : Math.min(1, Math.max(0, (a * 1.08 - v) / (a * 0.55 + 0.04)));
					if (v < 0.05) d = Math.max(d, 0.3 * taper);
					if (d > threshold(x, y)) g.fillRect(x * p, y * p, dot, dot);
				}
			}
			g.globalCompositeOperation = 'source-in';
			const grad = g.createLinearGradient(0, 0, W, 0);
			ink.sweep.forEach((col, i, all) => grad.addColorStop(i / (all.length - 1), col));
			g.fillStyle = grad;
			g.fillRect(0, 0, W, H);
		};

		if (reducedMotion()) return () => ro.disconnect();
		let raf = 0;
		let last = 0;
		const loop = (now: number) => {
			raf = requestAnimationFrame(loop);
			if (now - last < 33) return;
			last = now;
			draw(now / 1000);
		};
		const io = new IntersectionObserver(([e]) => {
			cancelAnimationFrame(raf);
			if (e.isIntersecting) raf = requestAnimationFrame(loop);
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
