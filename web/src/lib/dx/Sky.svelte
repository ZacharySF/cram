<script lang="ts">
	import { dotGrid, dust, glowAxes, stars } from './sky.ts';
	import { ink, theme } from './theme.svelte.ts';

	/**
	 * The ground every page sits on, the only background layer in the app: a calm night sky in the app's dither. The
	 * ground colour, a sparse dust of dots in the main colour thinning away from the top left and in the chat colour
	 * from the bottom right, then stars (sky.ts places them) as square points of varied brightness, most in plain ink,
	 * some in the two colours, the few bright ones a small cross in a dithered halo. Painted once per window size and
	 * colours, on one fixed canvas at the device's own pixel size, every dot the same whole number of device pixels
	 * (`dotGrid`) so a fractional screen scale can't stretch them into stripes; never animated.
	 */
	let el = $state<HTMLCanvasElement>();
	/** the canvas in CSS px and in device px, as the browser lays it out */
	let size = $state({ w: 0, h: 0, W: 0, H: 0 });

	/** each glow's dust density at its brightest, and how strongly a dust dot shows */
	const GLOW = [0.055, 0.04];
	const DUST = 0.36;
	/** a halo's dot density at the star and how strongly its dots show */
	const HALO = 0.6;
	const HALO_DOT = 0.5;

	$effect(() => {
		const c = el;
		if (!c) return;
		const ro = new ResizeObserver(([e]) => {
			const css = e.contentBoxSize[0];
			const dev = e.devicePixelContentBoxSize?.[0];
			const r = devicePixelRatio || 1;
			// the device box is exact where it is reported and agrees with the ratio (an emulated ratio can leave it behind)
			const W = dev && Math.abs(dev.inlineSize - css.inlineSize * r) < 2 ? dev.inlineSize : Math.round(css.inlineSize * r);
			const H = dev && Math.abs(dev.blockSize - css.blockSize * r) < 2 ? dev.blockSize : Math.round(css.blockSize * r);
			size = { w: Math.round(css.inlineSize), h: Math.round(css.blockSize), W, H };
		});
		ro.observe(c, { box: 'device-pixel-content-box' });
		return () => ro.disconnect();
	});

	$effect(() => {
		const c = el;
		const { w, h, W, H } = size;
		// the palette's own accent, not the Cat tutor's turning rainbow: the sky is painted once, not 15 times a second
		const main = theme.p.accent;
		const chat = theme.chat === 'match' ? main : theme.chatColour.fill;
		const colours = [ink.ink, main, chat];
		const ground = ink.ground;
		if (!c || !w || !h || !W || !H) return;
		const id = requestAnimationFrame(() => paint(c, W, H, W / w, ground, colours));
		return () => cancelAnimationFrame(id);
	});

	function paint(c: HTMLCanvasElement, W: number, H: number, ratio: number, ground: string, colours: string[]) {
		// `w` × `h` dots of `k` × `k` device pixels each
		const { k, w, h } = dotGrid(W, H, ratio);
		c.width = W;
		c.height = H;
		const g = c.getContext('2d', { alpha: false })!;
		const rgb = (css: string) => {
			g.fillStyle = css;
			g.fillRect(0, 0, 1, 1);
			return g.getImageData(0, 0, 1, 1).data;
		};
		const base = rgb(ground);
		const [starInk, main, chat] = colours.map(rgb);

		const img = new ImageData(w, h);
		const d = img.data;
		for (let p = 0; p < d.length; p += 4) {
			d[p] = base[0];
			d[p + 1] = base[1];
			d[p + 2] = base[2];
			d[p + 3] = 255;
		}
		/** lays `col` at `a` over the ground at (x, y) */
		const dot = (x: number, y: number, col: Uint8ClampedArray, a: number) => {
			if (x < 0 || y < 0 || x >= w || y >= h) return;
			const p = (y * w + x) * 4;
			for (let ch = 0; ch < 3; ch++) d[p + ch] = d[p + ch] + (col[ch] - d[p + ch]) * a;
		};

		// the glows: a dot wherever a glow's strength beats the dust threshold, main colour first
		const ax = glowAxes(w, h);
		for (let y = 0; y < h; y++) {
			const m = ax.y[0][y] * GLOW[0];
			const k = ax.y[1][y] * GLOW[1];
			for (let x = 0; x < w; x++) {
				const t = dust(x, y);
				if (ax.x[0][x] * m > t) dot(x, y, main, DUST);
				else if (ax.x[1][x] * k > t) dot(x, y, chat, DUST);
			}
		}

		const tints = [starInk, main, chat];
		for (const s of stars(w, h)) {
			const x = Math.floor(s.x);
			const y = Math.floor(s.y);
			const col = tints[s.tint];
			if (s.halo) {
				// the halo in the same dither, thinning out from the star
				const R = Math.ceil(s.halo);
				for (let j = -R; j <= R; j++)
					for (let i = -R; i <= R; i++) {
						const q = (i * i + j * j) / (s.halo * s.halo);
						if (q < 1 && HALO * (1 - q) ** 2 > dust(x + i, y + j, 7)) dot(x + i, y + j, col, HALO_DOT * s.a);
					}
				for (const [i, j] of [
					[1, 0],
					[-1, 0],
					[0, 1],
					[0, -1]
				])
					dot(x + i, y + j, col, 0.55 * s.a);
			}
			dot(x, y, col, s.a);
		}

		const off = new OffscreenCanvas(w, h);
		off.getContext('2d')!.putImageData(img, 0, 0);
		g.imageSmoothingEnabled = false;
		g.drawImage(off, 0, 0, w * k, h * k);
	}
</script>

<canvas bind:this={el} aria-hidden="true"></canvas>

<style>
	canvas {
		position: fixed;
		inset: 0;
		inline-size: 100%;
		block-size: 100%;
		z-index: 0;
		pointer-events: none;
	}
</style>
