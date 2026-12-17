<script lang="ts">
	import { dotGrid, driftLoop, paintBand, paintStars, paintStreak, shootingStar, type Rgb, type SkyColours } from './sky.ts';
	import { ink, theme } from './theme.svelte.ts';

	/**
	 * The ground every page sits on, the only background layer in the app: a night sky with the Milky Way across it, in
	 * the app's dither (sky.ts paints it). It drifts: the band and the faint stars hold still while brighter, nearer
	 * stars slide slowly left, the nearest fastest, and every few minutes a shooting star crosses. Each depth is painted
	 * once per window size and colours, one canvas pixel per dot, every dot the same whole number of device pixels
	 * (`dotGrid`) so a fractional screen scale can't stretch them into stripes. The moving depths slide by transform
	 * one whole dot at a time, so the browser's compositor moves them and nothing is redrawn while the sky drifts;
	 * they pause while the tab is hidden. With motion reduced (here or in the system) the sky holds still.
	 */
	let box = $state<HTMLDivElement>();
	let far = $state<HTMLCanvasElement>();
	let mid = $state<HTMLCanvasElement>();
	let near = $state<HTMLCanvasElement>();
	let streak = $state<HTMLCanvasElement>();
	/** the window in device px and the screen scale, as the browser lays it out */
	let size = $state({ W: 0, H: 0, ratio: 1 });
	/** the system asks for reduced motion */
	let systemStill = $state(false);
	const still = $derived(systemStill || theme.motion === 'reduce');

	$effect(() => {
		const mq = matchMedia('(prefers-reduced-motion: reduce)');
		systemStill = mq.matches;
		const change = () => (systemStill = mq.matches);
		mq.addEventListener('change', change);
		return () => mq.removeEventListener('change', change);
	});

	$effect(() => {
		const el = box;
		if (!el) return;
		const ro = new ResizeObserver(([e]) => {
			const css = e.contentBoxSize[0];
			const dev = e.devicePixelContentBoxSize?.[0];
			const r = devicePixelRatio || 1;
			// the device box is exact where it is reported and agrees with the ratio (an emulated ratio can leave it behind)
			const W = dev && Math.abs(dev.inlineSize - css.inlineSize * r) < 2 ? dev.inlineSize : Math.round(css.inlineSize * r);
			const H = dev && Math.abs(dev.blockSize - css.blockSize * r) < 2 ? dev.blockSize : Math.round(css.blockSize * r);
			size = { W, H, ratio: r };
		});
		ro.observe(el, { box: 'device-pixel-content-box' });
		return () => ro.disconnect();
	});

	/** the colours as painted, and the grid and loops they were painted for */
	let once = false;
	let painted = $state<{ c: SkyColours; w: number; h: number; k: number; ratio: number; period: number } | null>(null);

	$effect(() => {
		const { W, H, ratio } = size;
		// the palette's own accent, not the Cat tutor's turning rainbow: the sky is painted once, not 15 times a second
		const css = { ground: ink.ground, ink: ink.ink, accent: theme.p.accent, chat: theme.chatStill };
		const canvases = [far, mid, near] as const;
		if (!W || !H || canvases.some((c) => !c)) return;
		// at once the first time, then once a resize settles (painting the band takes a few tens of ms)
		const id = setTimeout(
			() => {
				painted = paint(canvases as [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement], W, H, ratio, css);
				once = true;
			},
			once ? 120 : 0
		);
		return () => clearTimeout(id);
	});

	let probe: CanvasRenderingContext2D | null = null;
	/** a CSS colour (oklch included) as RGB */
	function rgb(css: string): Rgb {
		probe ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
		const g = probe!;
		g.clearRect(0, 0, 1, 1);
		g.fillStyle = css;
		g.fillRect(0, 0, 1, 1);
		const d = g.getImageData(0, 0, 1, 1).data;
		return [d[0], d[1], d[2]];
	}

	/** Puts `d` (`w` × `h` dots) on `c`, one canvas pixel per dot, shown `k` device px a dot. */
	function put(c: HTMLCanvasElement, d: Uint8ClampedArray<ArrayBuffer>, w: number, h: number, k: number, ratio: number) {
		c.width = w;
		c.height = h;
		c.style.inlineSize = `${(w * k) / ratio}px`;
		c.style.blockSize = `${(h * k) / ratio}px`;
		c.getContext('2d')!.putImageData(new ImageData(d, w, h), 0, 0);
	}

	function paint([farC, midC, nearC]: [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement], W: number, H: number, ratio: number, css: Record<keyof SkyColours, string>) {
		const { k, w, h } = dotGrid(W, H, ratio);
		const c: SkyColours = { ground: rgb(css.ground), ink: rgb(css.ink), accent: rgb(css.accent), chat: rgb(css.chat) };
		put(farC, paintBand(w, h, c), w, h, k, ratio);
		const { period } = driftLoop(w, k, ratio, 1);
		put(midC, paintStars(period, w, h, 1, c), period + w, h, k, ratio);
		put(nearC, paintStars(period, w, h, 2, c), period + w, h, k, ratio);
		return { c, w, h, k, ratio, period };
	}

	// the drift: each moving depth slides one dot per step, a period in all, then starts over looking the same
	$effect(() => {
		const p = painted;
		if (!p || still) return;
		const runs = ([mid, near] as const).map((el, i) => {
			const depth = (i + 1) as 1 | 2;
			const loop = driftLoop(p.w, p.k, p.ratio, depth);
			return el!.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${-loop.shift}px)` }], {
				duration: loop.seconds * 1000,
				iterations: Infinity,
				easing: `steps(${loop.steps}, end)`
			});
		});
		const hide = () => runs.forEach((a) => (document.hidden ? a.pause() : a.play()));
		hide();
		document.addEventListener('visibilitychange', hide);
		return () => {
			document.removeEventListener('visibilitychange', hide);
			runs.forEach((a) => a.cancel());
		};
	});

	// a shooting star every few minutes, none while the tab is hidden; a new sky each time the app opens
	$effect(() => {
		const p = painted;
		const el = streak;
		if (!p || !el || still) return;
		const seed = (Math.random() * 2 ** 32) >>> 0;
		let n = 0;
		let timer = 0;
		let flight: Animation | null = null;
		const next = () => (timer = window.setTimeout(fly, shootingStar(seed, n).wait));
		const fly = () => {
			const s = shootingStar(seed, n++);
			if (!document.hidden) {
				const span = Math.hypot(s.dx, s.dy);
				const length = Math.round(0.07 * p.w);
				const sprite = paintStreak(s.dx / span, s.dy / span, length, p.c.ink);
				put(el, sprite.d, sprite.w, sprite.h, p.k, p.ratio);
				const dot = p.k / p.ratio;
				// the head starts at (x, y) and travels (dx, dy); the sprite rides along with it
				const wide = (p.w * p.k) / p.ratio;
				el.style.left = `${s.x * wide - sprite.head[0] * dot}px`;
				el.style.top = `${(s.y * p.h * p.k) / p.ratio - sprite.head[1] * dot}px`;
				flight = el.animate(
					[
						{ transform: 'translate(0, 0)', opacity: 0 },
						{ opacity: 1, offset: 0.15 },
						{ opacity: 1, offset: 0.7 },
						{ transform: `translate(${s.dx * wide}px, ${s.dy * wide}px)`, opacity: 0 }
					],
					{ duration: s.ms, easing: 'linear', id: 'shooting-star' }
				);
			}
			next();
		};
		next();
		return () => {
			clearTimeout(timer);
			flight?.cancel();
		};
	});
</script>

<div class="sky" bind:this={box} aria-hidden="true">
	<canvas bind:this={far}></canvas>
	<canvas class="moves" bind:this={mid}></canvas>
	<canvas class="moves" bind:this={near}></canvas>
	<canvas class="streak" bind:this={streak}></canvas>
</div>

<style>
	.sky {
		position: fixed;
		inset: 0;
		z-index: 0;
		overflow: hidden;
		pointer-events: none;
	}
	canvas {
		position: absolute;
		inset: 0 auto auto 0;
		image-rendering: pixelated;
	}
	.moves {
		will-change: transform;
	}
	.streak {
		opacity: 0;
		will-change: transform, opacity;
	}
</style>
