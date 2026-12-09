<script lang="ts" module>
	export type Art = 'books' | 'quiz' | 'friends' | 'docs' | 'map' | 'cards';
</script>

<script lang="ts">
	import { dpr, threshold } from '#lib/dx/dither.ts';
	import { ink } from '#lib/dx/theme.svelte.ts';

	/**
	 * A small ordered-dither drawing in the palette's sweep: `books` (no courses), `quiz` (no quizzes), `friends`
	 * (no friends), `docs`, `map`, `cards` (the tour's three slides). Drawn on a 240×160 design box, scaled to `w`
	 * wide; each shape is a density (0–1) thresholded against Bayer, so it reads as CRAM's dither, not as vector art.
	 */
	let { kind, w = 240, cell = 3 }: { kind: Art; w?: number; cell?: number } = $props();
	const h = $derived(Math.round((w * 2) / 3));

	let el = $state<HTMLCanvasElement>();

	type Hit = [density: number, tone: number] | null;
	const rect = (x: number, y: number, x0: number, y0: number, x1: number, y1: number) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
	const circle = (x: number, y: number, cx: number, cy: number, r: number) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
	const ring = (x: number, y: number, cx: number, cy: number, r: number, t: number) => Math.abs(Math.hypot(x - cx, y - cy) - r) <= t;
	const ellipse = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
	const seg = (x: number, y: number, ax: number, ay: number, bx: number, by: number, t: number) => {
		const dx = bx - ax;
		const dy = by - ay;
		const k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
		return Math.hypot(x - ax - k * dx, y - ay - k * dy) <= t;
	};
	/** top-lit shading inside a box: dense at its top edge, thinning down */
	const lit = (y: number, y0: number, y1: number, hi = 0.95, lo = 0.5) => hi - (hi - lo) * ((y - y0) / (y1 - y0));

	// tones: 0 a1, 1 a2, 2 a3, 3 soft ink, 4 faint ink
	const SHADOW: Hit = [0.2, 4];

	const MAP_NODES: [number, number, number][] = [
		[44, 48, 0],
		[44, 112, 0],
		[104, 80, 0],
		[160, 44, 1],
		[160, 116, 2],
		[208, 80, 3]
	];
	const MAP_EDGES: [number, number][] = [
		[0, 2],
		[1, 2],
		[2, 3],
		[2, 4],
		[3, 5],
		[4, 5]
	];

	const SCENES: Record<Art, (x: number, y: number) => Hit> = {
		books(x, y) {
			if (circle(x, y, 188, 40, 16)) return [lit(y, 24, 56, 0.9, 0.45), 1];
			if (rect(x, y, 58, 66, 170, 86)) return [x < 66 ? 0.98 : lit(y, 66, 86), 0];
			if (rect(x, y, 68, 89, 184, 111)) return [x > 176 ? 0.25 : lit(y, 89, 111, 0.9, 0.45), 2];
			if (rect(x, y, 48, 114, 192, 138)) return [x < 56 ? 0.98 : lit(y, 114, 138, 0.85, 0.4), 1];
			if (ellipse(x, y, 120, 146, 92, 7)) return SHADOW;
			return null;
		},
		quiz(x, y) {
			if (seg(x, y, 196, 64, 156, 136, 6)) return [y < 74 ? 0.98 : 0.7, 1];
			for (const [i, ry] of [50, 82, 114].entries()) {
				if (i < 2 ? circle(x, y, 90, ry, 7) : ring(x, y, 90, ry, 6, 1.6)) return [0.98, 0];
				if (seg(x, y, 106, ry, [154, 140, 128][i], ry, 2.2)) return [0.75, 3];
			}
			if (rect(x, y, 68, 22, 172, 142)) {
				const edge = x < 71 || x > 169 || y < 25 || y > 139;
				return [edge ? 0.9 : lit(y, 22, 142, 0.34, 0.14), 3];
			}
			if (ellipse(x, y, 122, 150, 70, 6)) return SHADOW;
			return null;
		},
		friends(x, y) {
			if (seg(x, y, 122, 18, 122, 38, 2.4) || seg(x, y, 112, 28, 132, 28, 2.4)) return [0.98, 1];
			if (circle(x, y, 150, 66, 16)) return [lit(y, 50, 82, 0.95, 0.55), 2];
			if (ellipse(x, y, 150, 140, 32, 52) && y < 142) return [lit(y, 88, 142, 0.85, 0.35), 2];
			if (circle(x, y, 92, 60, 18)) return [lit(y, 42, 78, 0.98, 0.6), 0];
			if (ellipse(x, y, 92, 140, 36, 58) && y < 142) return [lit(y, 82, 142, 0.9, 0.4), 0];
			if (ellipse(x, y, 122, 146, 88, 6)) return SHADOW;
			return null;
		},
		docs(x, y) {
			if (seg(x, y, 186, 26, 186, 70, 3) || seg(x, y, 186, 72, 172, 58, 3) || seg(x, y, 186, 72, 200, 58, 3)) return [0.98, 1];
			if (rect(x, y, 66, 34, 148, 140)) {
				for (const [i, ly] of [58, 74, 90, 106].entries()) if (seg(x, y, 80, ly, [134, 128, 134, 112][i], ly, 1.8)) return [0.8, 3];
				return [x < 70 || x > 144 || y < 38 || y > 136 ? 0.95 : lit(y, 34, 140, 0.4, 0.18), 2];
			}
			if (rect(x, y, 88, 18, 168, 124)) return [lit(y, 18, 124, 0.32, 0.12), 3];
			if (ellipse(x, y, 112, 148, 70, 6)) return SHADOW;
			return null;
		},
		map(x, y) {
			for (const [cx, cy, t] of MAP_NODES) {
				if (t === 3 ? ring(x, y, cx, cy, 12, 2) : circle(x, y, cx, cy, 13)) return [t === 3 ? 0.75 : lit(y, cy - 13, cy + 13, 0.98, 0.55), t];
			}
			for (const [a, b] of MAP_EDGES) {
				const p = MAP_NODES[a];
				const q = MAP_NODES[b];
				if (seg(x, y, p[0], p[1], q[0], q[1], 1.6)) return [0.6, 3];
			}
			return null;
		},
		cards(x, y) {
			if (ring(x, y, 196, 38, 15, 2.2) || seg(x, y, 196, 38, 196, 28, 1.8) || seg(x, y, 196, 38, 204, 42, 1.8)) return [0.95, 1];
			if (rect(x, y, 52, 62, 168, 138)) {
				if (seg(x, y, 70, 92, 140, 92, 2.2)) return [0.98, 3];
				if (seg(x, y, 70, 108, 118, 108, 2.2)) return [0.7, 3];
				return [lit(y, 62, 138, 0.9, 0.45), 0];
			}
			if (rect(x, y, 64, 48, 180, 124)) return [lit(y, 48, 124, 0.55, 0.25), 1];
			if (rect(x, y, 76, 34, 192, 110)) return [lit(y, 34, 110, 0.32, 0.12), 2];
			if (ellipse(x, y, 112, 148, 76, 6)) return SHADOW;
			return null;
		}
	};

	$effect(() => {
		const c = el;
		if (!c) return;
		const tones = [ink.a1, ink.a2, ink.a3, ink.soft, ink.faint];
		const ratio = dpr();
		const pitch = Math.max(1, Math.round(cell * ratio));
		c.width = Math.round(w * ratio);
		c.height = Math.round(h * ratio);
		const g = c.getContext('2d')!;
		g.clearRect(0, 0, c.width, c.height);
		const scene = SCENES[kind];
		const cols = Math.ceil(c.width / pitch);
		const rows = Math.ceil(c.height / pitch);
		const k = 240 / c.width;
		for (let y = 0; y < rows; y++)
			for (let x = 0; x < cols; x++) {
				const hit = scene((x + 0.5) * pitch * k, (y + 0.5) * pitch * k);
				if (!hit || hit[0] <= threshold(x, y)) continue;
				g.fillStyle = tones[hit[1]];
				g.fillRect(x * pitch, y * pitch, pitch, pitch);
			}
	});
</script>

<canvas bind:this={el} aria-hidden="true" style:inline-size={`${w}px`} style:block-size={`${h}px`}></canvas>

<style>
	canvas {
		display: block;
		image-rendering: pixelated;
	}
</style>
