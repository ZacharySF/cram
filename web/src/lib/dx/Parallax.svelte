<script lang="ts" module>
	// every mounted Parallax, oldest first; only the oldest draws, so a page's own and the New course sheet's never
	// stack two sets of layers
	const mounted = $state<symbol[]>([]);
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { dpr, reducedMotion, threshold } from './dither.ts';
	import { approach, parallaxOffset, scrollOffset } from './parallax.ts';
	import { ink, theme } from './theme.svelte.ts';

	/**
	 * Depth over the ground (Field.svelte): three sparse clouds of ordered-dither dots, far to near, that drift
	 * against the pointer and rise as the page scrolls (the window's, or `scroller`'s when given), the nearer the
	 * more, at most a couple dozen px times `strength`. Each layer is drawn once per size and palette and only ever
	 * moved by a transform, eased in a frame loop that stops when it settles. Reduced motion: drawn, held still.
	 *
	 * z-index -1: inside the app's stacking context (`.app` in the root layout) it sits under every pane, in flow or
	 * positioned, and over the Field.
	 */
	let { strength = 1, scroller }: { strength?: number; scroller?: HTMLElement | null } = $props();

	type Layer = {
		depth: number;
		/** CSS px between dots and each dot's share of its cell */
		pitch: number;
		size: number;
		opacity: number;
		/** the densest the clouds get, 0–1 */
		peak: number;
		/** soft clouds: centres as a share of the window, radius as a share of its longer side */
		clouds: readonly { u: number; v: number; r: number }[];
	};
	const LAYERS: readonly Layer[] = [
		{ depth: 0.3, pitch: 4, size: 0.5, opacity: 0.4, peak: 0.13, clouds: [{ u: 0.18, v: 0.22, r: 0.32 }, { u: 0.82, v: 0.72, r: 0.36 }, { u: 0.58, v: 0.04, r: 0.22 }] },
		{ depth: 0.6, pitch: 6, size: 0.45, opacity: 0.32, peak: 0.1, clouds: [{ u: 0.74, v: 0.2, r: 0.2 }, { u: 0.14, v: 0.78, r: 0.22 }, { u: 0.46, v: 0.58, r: 0.15 }] },
		{ depth: 1, pitch: 9, size: 0.4, opacity: 0.22, peak: 0.08, clouds: [{ u: 0.92, v: 0.46, r: 0.14 }, { u: 0.3, v: 0.36, r: 0.11 }, { u: 0.62, v: 0.92, r: 0.15 }] }
	];
	/** CSS px a depth-1 layer moves at strength 1 */
	const MAX = 20;
	/** the share of the gap closed each frame */
	const EASE = 0.08;

	const me = Symbol('parallax');
	$effect(() => {
		untrack(() => mounted.push(me));
		return () => {
			const i = mounted.indexOf(me);
			if (i >= 0) mounted.splice(i, 1);
		};
	});
	const active = $derived(mounted[0] === me);

	const max = $derived(MAX * Math.max(0, strength));
	// each canvas is larger than the window by what its layer can move (pointer ±max, scroll up to max more)
	const pads = $derived(LAYERS.map((l) => Math.ceil(2 * max * l.depth) + 2));

	let canvases = $state<(HTMLCanvasElement | undefined)[]>([]);
	let w = $state(0);
	let h = $state(0);

	$effect(() => {
		if (!active) return;
		const onResize = () => {
			w = innerWidth;
			h = innerHeight;
		};
		onResize();
		addEventListener('resize', onResize);
		return () => removeEventListener('resize', onResize);
	});

	$effect(() => {
		const tones = [ink.faint, ink.soft];
		const sweep = ink.sweep;
		if (!active || !w || !h) return;
		const r = dpr();
		const side = Math.max(w, h);
		LAYERS.forEach((l, i) => {
			const c = canvases[i];
			if (!c) return;
			const pad = pads[i];
			const W = Math.round((w + 2 * pad) * r);
			const H = Math.round((h + 2 * pad) * r);
			c.width = W;
			c.height = H;
			const g = c.getContext('2d')!;
			g.clearRect(0, 0, W, H);
			g.fillStyle = '#fff';
			const p = Math.max(2, Math.round(l.pitch * r));
			const dot = Math.max(1, Math.round(p * l.size));
			const cols = Math.ceil(W / p);
			const rows = Math.ceil(H / p);
			for (let y = 0; y < rows; y++) {
				const Y = (y * p) / r - pad;
				for (let x = 0; x < cols; x++) {
					const X = (x * p) / r - pad;
					let d = 0;
					for (const k of l.clouds) d += Math.exp(-(((X - k.u * w) / (k.r * side)) ** 2 + ((Y - k.v * h) / (k.r * side)) ** 2));
					if (d * l.peak > threshold(x, y)) g.fillRect(x * p, y * p, dot, dot);
				}
			}
			// far and middle in neutral ink; the nearest wears the world's sweep, faintly
			g.globalCompositeOperation = 'source-in';
			if (i < tones.length) g.fillStyle = tones[i];
			else {
				const grad = g.createLinearGradient(0, H, W, 0);
				sweep.forEach((col, j) => grad.addColorStop(j / (sweep.length - 1), col));
				g.fillStyle = grad;
			}
			g.fillRect(0, 0, W, H);
			g.globalCompositeOperation = 'source-over';
		});
	});

	$effect(() => {
		void theme.motion;
		const els = LAYERS.map((_, i) => canvases[i]);
		const m = max;
		const sc = scroller ?? null;
		if (!active) return;
		const r = dpr();
		const place = (i: number, x: number, y: number) => {
			// whole device pixels, so a dot never smears across two
			const el = els[i];
			if (el) el.style.transform = `translate3d(${Math.round(x * r) / r}px, ${Math.round(y * r) / r}px, 0)`;
		};
		if (reducedMotion()) {
			LAYERS.forEach((_, i) => place(i, 0, 0));
			return;
		}

		let px = innerWidth / 2;
		let py = innerHeight / 2;
		let top = 0;
		let range = 0;
		const cur = LAYERS.map(() => ({ x: 0, y: 0 }));
		let raf = 0;
		const frame = () => {
			raf = 0;
			let moving = false;
			LAYERS.forEach((l, i) => {
				const t = parallaxOffset(px, py, innerWidth, innerHeight, l.depth, m);
				const ty = t.dy + scrollOffset(top, range, l.depth, m);
				const c = cur[i];
				c.x = approach(c.x, t.dx, EASE);
				c.y = approach(c.y, ty, EASE);
				if (c.x !== t.dx || c.y !== ty) moving = true;
				place(i, c.x, c.y);
			});
			if (moving) raf = requestAnimationFrame(frame);
		};
		const wake = () => {
			if (!raf) raf = requestAnimationFrame(frame);
		};
		const onPointer = (e: PointerEvent) => {
			px = e.clientX;
			py = e.clientY;
			wake();
		};
		// the pointer left the window (or a finger lifted): drift back to the middle
		const onOut = (e: PointerEvent) => {
			if (e.relatedTarget) return;
			px = innerWidth / 2;
			py = innerHeight / 2;
			wake();
		};
		const onScroll = () => {
			const doc = document.documentElement;
			top = sc ? sc.scrollTop : scrollY;
			range = sc ? sc.scrollHeight - sc.clientHeight : doc.scrollHeight - doc.clientHeight;
			wake();
		};
		const passive = { passive: true };
		addEventListener('pointermove', onPointer, passive);
		addEventListener('pointerout', onOut, passive);
		addEventListener('resize', onScroll, passive);
		(sc ?? window).addEventListener('scroll', onScroll, passive);
		onScroll();
		return () => {
			cancelAnimationFrame(raf);
			removeEventListener('pointermove', onPointer);
			removeEventListener('pointerout', onOut);
			removeEventListener('resize', onScroll);
			(sc ?? window).removeEventListener('scroll', onScroll);
		};
	});
</script>

{#if active}
	<div class="parallax" aria-hidden="true">
		{#each LAYERS as l, i (l.depth)}
			<canvas
				bind:this={canvases[i]}
				style:inset-inline-start={`${-pads[i]}px`}
				style:inset-block-start={`${-pads[i]}px`}
				style:inline-size={`calc(100% + ${2 * pads[i]}px)`}
				style:block-size={`calc(100% + ${2 * pads[i]}px)`}
				style:opacity={l.opacity}
			></canvas>
		{/each}
	</div>
{/if}

<style>
	.parallax {
		position: fixed;
		inset: 0;
		z-index: -1;
		overflow: hidden;
		pointer-events: none;
		contain: strict;
	}
	canvas {
		position: absolute;
		image-rendering: pixelated;
		will-change: transform;
	}
</style>
