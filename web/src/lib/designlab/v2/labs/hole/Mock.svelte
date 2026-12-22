<script lang="ts" module>
	import type { Rgb } from '#lib/dx/sky.ts';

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
</script>

<script lang="ts">
	import { PALETTES } from '#lib/dx/palettes.ts';
	import { skySweep, TURN } from '#lib/dx/saturn.ts';
	import { ink, theme } from '#lib/dx/theme.svelte.ts';
	import { mockFor, VIEW, ZOOM, type Mock, type Treatment } from './glow.ts';

	/**
	 * The black hole on its patch of his sky, drawn one way (glow.ts): at 1:1, one dot a pixel as his window shows it,
	 * and beside it the part round the hole magnified three times, with that part outlined on the 1:1 view. In the
	 * look in use; the stars drift and the disk swirls as in the real sky, a frame every 1/`TURN.fps` s while it is on
	 * screen (off screen it keeps its last frame), and it holds still with motion reduced (here or in the system).
	 */
	let { kind, strength = 1 }: { kind: Treatment; strength?: number } = $props();

	let box = $state<HTMLDivElement>();
	let one = $state<HTMLCanvasElement>();
	let big = $state<HTMLCanvasElement>();
	let shown = $state(false);
	/** the part magnified, outlined on the 1:1 view */
	let zone = $state<{ x: number; y: number } | null>(null);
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
		const io = new IntersectionObserver(([e]) => (shown = e.isIntersecting));
		io.observe(el);
		return () => io.disconnect();
	});

	/** the patch worked out for the look in use, rebuilt only when the look or the option changes */
	let mock = $state.raw<Mock | null>(null);
	$effect(() => {
		// the hole in the sweep the sky paints it in: the look's own, or the picked accent's
		const sweep = skySweep(PALETTES[theme.course ?? theme.world], theme.p.accent);
		const c = { ground: rgb(ink.ground), ink: rgb(ink.ink), accent: rgb(theme.p.accent), chat: rgb(theme.chatStill), sweep: [rgb(sweep[0]), rgb(sweep[1]), rgb(sweep[2])] as const };
		mock = mockFor(kind, c, strength);
	});

	$effect(() => {
		const m = mock;
		const a = one;
		const b = big;
		if (!m || !a || !b) return;
		const image = new ImageData(VIEW.w, VIEW.h);
		const ga = a.getContext('2d')!;
		const gb = b.getContext('2d')!;
		const { zoom } = m.scene;
		zone = zoom;
		const draw = (ms: number) => {
			m.render(ms, image.data);
			ga.putImageData(image, 0, 0);
			gb.putImageData(image, -zoom.x, -zoom.y, zoom.x, zoom.y, ZOOM.w, ZOOM.h);
		};
		draw(0);
		if (still || !shown) return;
		const t0 = performance.now();
		const timer = setInterval(() => draw(performance.now() - t0), 1000 / TURN.fps);
		return () => clearInterval(timer);
	});
</script>

<div class="mock" bind:this={box}>
	<div class="view" style:inline-size={`${VIEW.w}px`} style:block-size={`${VIEW.h}px`}>
		<canvas bind:this={one} width={VIEW.w} height={VIEW.h} data-scale="1"></canvas>
		{#if zone}<i class="zone" style:inset-inline-start={`${zone.x}px`} style:inset-block-start={`${zone.y}px`} style:inline-size={`${ZOOM.w}px`} style:block-size={`${ZOOM.h}px`}></i>{/if}
		<span class="tag dx-mono">1:1</span>
	</div>
	<div class="view" style:inline-size={`${ZOOM.w * ZOOM.k}px`} style:block-size={`${ZOOM.h * ZOOM.k}px`}>
		<canvas bind:this={big} width={ZOOM.w} height={ZOOM.h} data-scale={ZOOM.k}></canvas>
		<span class="tag dx-mono">{ZOOM.k}×</span>
	</div>
</div>

<style>
	.mock {
		display: flex;
		gap: 30px;
		align-items: center;
		justify-content: center;
		block-size: 100%;
		background: var(--dx-ground);
	}
	.view {
		position: relative;
		flex: none;
		border: 1px solid var(--dx-line);
	}
	canvas {
		display: block;
		inline-size: 100%;
		block-size: 100%;
		image-rendering: pixelated;
	}
	.zone {
		position: absolute;
		border: 1px dashed color-mix(in oklab, var(--dx-soft) 45%, transparent);
		pointer-events: none;
	}
	.tag {
		position: absolute;
		inset-block-start: 8px;
		inset-inline-start: 8px;
		padding: 1px 6px;
		font-size: 12px;
		color: var(--dx-soft);
		background: color-mix(in oklab, var(--dx-ground) 80%, transparent);
	}
</style>
