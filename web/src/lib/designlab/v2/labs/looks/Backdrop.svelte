<script lang="ts" module>
	import type { Colours, RGB } from './paint.ts';
	import type { PaintCss } from './themes.svelte.ts';

	let probe: CanvasRenderingContext2D | null = null;
	/** CSS colours (oklch included) as RGB, through a 1 × 1 canvas. */
	export function toRgb(css: PaintCss): Colours {
		probe ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
		const g = probe!;
		const one = (v: string): RGB => {
			g.clearRect(0, 0, 1, 1);
			g.fillStyle = v;
			g.fillRect(0, 0, 1, 1);
			const d = g.getImageData(0, 0, 1, 1).data;
			return [d[0], d[1], d[2]];
		};
		return { ground: one(css.ground), ink: one(css.ink), accent: one(css.accent), chat: one(css.chat), a2: one(css.a2), a3: one(css.a3) };
	}
</script>

<script lang="ts">
	import { paintBackdrop, type BackdropKind } from './paint.ts';

	/**
	 * A background filling its parent: painted once per size and colours, one dot per `unit` device pixels where
	 * `unit` is the device pixel ratio rounded to a whole number, so every dot is scaled by a whole number and lands
	 * on whole device pixels (scaling a CSS-px painting by 1.25 or 1.5 gives dots of uneven size, which shows as
	 * stripes and blotches in any dither).
	 */
	let { kind, colours }: { kind: BackdropKind; colours: PaintCss } = $props();

	let el = $state<HTMLCanvasElement>();
	let size = $state({ w: 0, h: 0 });

	$effect(() => {
		const c = el;
		if (!c) return;
		const ro = new ResizeObserver(([e]) => {
			const box = e.contentBoxSize[0];
			size = { w: Math.round(box.inlineSize), h: Math.round(box.blockSize) };
		});
		ro.observe(c);
		return () => ro.disconnect();
	});

	$effect(() => {
		const c = el;
		const { w, h } = size;
		const css = colours;
		const k = kind;
		if (!c || !w || !h) return;
		const id = requestAnimationFrame(() => {
			const r = devicePixelRatio || 1;
			const unit = Math.max(1, Math.round(r));
			const bw = Math.round((w * r) / unit);
			const bh = Math.round((h * r) / unit);
			c.width = bw * unit;
			c.height = bh * unit;
			const b = paintBackdrop(k, bw, bh, toRgb(css));
			const off = new OffscreenCanvas(bw, bh);
			off.getContext('2d')!.putImageData(new ImageData(b.d, bw, bh), 0, 0);
			const g = c.getContext('2d', { alpha: false })!;
			g.imageSmoothingEnabled = false;
			g.drawImage(off, 0, 0, c.width, c.height);
		});
		return () => cancelAnimationFrame(id);
	});
</script>

<canvas bind:this={el} aria-hidden="true"></canvas>

<style>
	canvas {
		position: absolute;
		inset: 0;
		inline-size: 100%;
		block-size: 100%;
	}
</style>
