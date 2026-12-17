<script lang="ts" module>
	import { paintBand, paintStars, type Rgb, type SkyColours } from '#lib/dx/sky.ts';

	/** the sky behind a 1400 × 900 screen, one dot every 2 px */
	const W = 700;
	const H = 450;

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

	/**
	 * The still sky (sky.ts: the Milky Way band and both nearer depths of stars) as one image per look, shared by every
	 * preview on the page, so fifty of them cost one picture.
	 */
	const painted = new Map<string, Promise<string>>();
	function sky(css: Record<keyof SkyColours, string>): Promise<string> {
		const key = Object.values(css).join('|');
		let url = painted.get(key);
		if (url) return url;
		const c: SkyColours = { ground: rgb(css.ground), ink: rgb(css.ink), accent: rgb(css.accent), chat: rgb(css.chat) };
		const d = paintBand(W, H, c);
		for (const depth of [1, 2] as const) {
			const s = paintStars(W, 0, H, depth, c);
			for (let p = 0; p < d.length; p += 4) {
				const a = s[p + 3] / 255;
				if (a) for (let ch = 0; ch < 3; ch++) d[p + ch] = s[p + ch] * a + d[p + ch] * (1 - a);
			}
		}
		const canvas = document.createElement('canvas');
		canvas.width = W;
		canvas.height = H;
		canvas.getContext('2d')!.putImageData(new ImageData(d, W, H), 0, 0);
		url = new Promise((done) => canvas.toBlob((b) => done(b ? URL.createObjectURL(b) : '')));
		painted.set(key, url);
		return url;
	}
</script>

<script lang="ts">
	import { ink, theme } from '#lib/dx/theme.svelte.ts';

	/** The app's night sky in your look, still, filling its positioned parent. */
	let url = $state('');
	$effect(() => {
		let live = true;
		void sky({ ground: ink.ground, ink: ink.ink, accent: theme.p.accent, chat: theme.chatStill }).then((u) => {
			if (live) url = u;
		});
		return () => (live = false);
	});
</script>

<div class="sky" style:background-image={url ? `url(${url})` : undefined} aria-hidden="true"></div>

<style>
	.sky {
		position: absolute;
		inset: 0;
		background-color: var(--dx-ground);
		background-size: 100% 100%;
		image-rendering: pixelated;
	}
</style>
