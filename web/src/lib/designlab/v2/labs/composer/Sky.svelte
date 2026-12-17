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

	/** every option of a question shares a size and look, so each sky is painted once */
	const painted = new Map<string, ImageData>();

	/** The app's sky (sky.ts: the Milky Way band, then the two nearer depths of stars), `w` × `h` dots. */
	function sky(w: number, h: number, css: Record<keyof SkyColours, string>): ImageData {
		const key = `${w}x${h}|${Object.values(css).join('|')}`;
		let img = painted.get(key);
		if (!img) {
			const c: SkyColours = { ground: rgb(css.ground), ink: rgb(css.ink), accent: rgb(css.accent), chat: rgb(css.chat) };
			const d = paintBand(w, h, c);
			for (const depth of [1, 2] as const) {
				const s = paintStars(w, 0, h, depth, c);
				for (let p = 0; p < d.length; p += 4) {
					const a = s[p + 3] / 255;
					if (a) for (let ch = 0; ch < 3; ch++) d[p + ch] = s[p + ch] * a + d[p + ch] * (1 - a);
				}
			}
			img = new ImageData(d, w, h);
			painted.set(key, img);
		}
		return img;
	}
</script>

<script lang="ts">
	/** The night sky filling its positioned parent, one dot per CSS pixel of the mock's canvas. */
	let { colours }: { colours: Record<keyof SkyColours, string> } = $props();

	let el = $state<HTMLCanvasElement>();
	let w = $state(0);
	let h = $state(0);

	$effect(() => {
		const c = el;
		if (!c || !w || !h) return;
		c.width = w;
		c.height = h;
		c.getContext('2d')!.putImageData(sky(w, h, colours), 0, 0);
	});
</script>

<div class="sky" bind:clientWidth={w} bind:clientHeight={h}><canvas bind:this={el} aria-hidden="true"></canvas></div>

<style>
	.sky {
		position: absolute;
		inset: 0;
	}
	canvas {
		display: block;
		inline-size: 100%;
		block-size: 100%;
		image-rendering: pixelated;
	}
</style>
