<script lang="ts" module>
	import { paintBand, paintStars, type Rgb, type SkyColours } from '#lib/dx/sky.ts';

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

	/** One painting per size and look, shared by every preview of that size (most of them). */
	const painted = new Map<string, ImageData>();
	function paint(w: number, h: number, css: Record<keyof SkyColours, string>): ImageData {
		const key = `${w}x${h}:${Object.values(css).join()}`;
		let img = painted.get(key);
		if (img) return img;
		const c: SkyColours = { ground: rgb(css.ground), ink: rgb(css.ink), accent: rgb(css.accent), chat: rgb(css.chat) };
		const d = paintBand(w, h, c);
		// the still sky: both moving depths of stars laid over the band where they stand
		for (const depth of [1, 2] as const) {
			const s = paintStars(w, 0, h, depth, c);
			for (let p = 0; p < d.length; p += 4) {
				const a = s[p + 3] / 255;
				if (!a) continue;
				for (let k = 0; k < 3; k++) d[p + k] = d[p + k] * (1 - a) + s[p + k] * a;
			}
		}
		img = new ImageData(d, w, h);
		painted.set(key, img);
		return img;
	}
</script>

<script lang="ts">
	import { look, skyColours, themeOf } from './themes.svelte.ts';

	/** The app's Milky Way sky, still, filling its parent: one dot every 2 px, painted by the app's own sky.ts. */
	let el = $state<HTMLCanvasElement>();
	let w = $state(0);
	let h = $state(0);

	$effect(() => {
		const c = el;
		const css = skyColours(themeOf(look.theme));
		if (!c || !w || !h) return;
		const img = paint(Math.ceil(w / 2), Math.ceil(h / 2), css);
		c.width = img.width;
		c.height = img.height;
		c.getContext('2d')!.putImageData(img, 0, 0);
	});
</script>

<div class="sky" bind:clientWidth={w} bind:clientHeight={h} aria-hidden="true"><canvas bind:this={el}></canvas></div>

<style>
	.sky {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
	}
	canvas {
		inline-size: 100%;
		block-size: 100%;
		image-rendering: pixelated;
		display: block;
	}
</style>
