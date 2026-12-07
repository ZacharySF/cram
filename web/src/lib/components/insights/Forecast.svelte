<script lang="ts">
	import { dpr, threshold } from '#lib/dx/dither.ts';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import type { ForecastPoint } from '#lib/api/bindings.ts';
	import { dayStart, pct, shortDate } from '#lib/format.ts';

	/**
	 * Predicted recall from today to the exam without more study: a dithered area (dense near the line, thinning to
	 * the floor), the target as a dashed line, and the exam day marked.
	 */
	let { points, target, exam }: { points: ForecastPoint[]; target: number; exam: boolean } = $props();

	let el = $state<HTMLCanvasElement>();
	let w = $state(0);
	let h = $state(0);
	const LO = 0.4;
	const y = (r: number) => 1 - (Math.max(LO, Math.min(1, r)) - LO) / (1 - LO);

	$effect(() => {
		const c = el;
		if (!c) return;
		const ro = new ResizeObserver(([e]) => {
			w = e.contentRect.width;
			h = e.contentRect.height;
		});
		ro.observe(c);
		return () => ro.disconnect();
	});

	$effect(() => {
		const c = el;
		const pts = points;
		const colors = ink.sweep;
		const line = ink.ink;
		if (!c || !w || !h || pts.length < 2) return;
		const r = dpr();
		const W = Math.round(w * r);
		const H = Math.round(h * r);
		c.width = W;
		c.height = H;
		const g = c.getContext('2d')!;
		g.clearRect(0, 0, W, H);
		const p = Math.max(2, Math.round(2 * r));
		const at = (x: number) => {
			const f = (x / W) * (pts.length - 1);
			const i = Math.min(pts.length - 2, Math.floor(f));
			const t = f - i;
			return pts[i].recall * (1 - t) + pts[i + 1].recall * t;
		};
		g.fillStyle = '#fff';
		for (let x = 0; x < W; x += p) {
			const top = y(at(x)) * H;
			for (let yy = Math.floor(top / p) * p; yy < H; yy += p) {
				const depth = (yy - top) / Math.max(1, H - top);
				const d = 0.75 - depth * 0.62;
				if (d > threshold(x / p, yy / p)) g.fillRect(x, yy, p, p);
			}
		}
		g.globalCompositeOperation = 'source-in';
		const grad = g.createLinearGradient(0, 0, W, 0);
		colors.forEach((col, i) => grad.addColorStop(i / (colors.length - 1), col));
		g.fillStyle = grad;
		g.fillRect(0, 0, W, H);
		g.globalCompositeOperation = 'source-over';
		g.strokeStyle = line;
		g.lineWidth = Math.max(1, r);
		g.beginPath();
		for (let x = 0; x <= W; x += p) {
			const yy = y(at(Math.min(W - 1, x))) * H;
			if (x === 0) g.moveTo(x, yy);
			else g.lineTo(x, yy);
		}
		g.stroke();
	});

	const last = $derived(points[points.length - 1]);
</script>

<figure class="chart">
	<div class="plot" role="img" aria-label={`Recall now ${pct(points[0]?.recall ?? 0)}, ${exam ? 'on exam day' : 'in 30 days'} ${pct(last?.recall ?? 0)} without more review; target ${pct(target)}.`}>
		<canvas bind:this={el} aria-hidden="true"></canvas>
		<span class="target" style:top={`${y(target) * 100}%`}><span class="dx-label">target {pct(target)}</span></span>
		{#if exam}<span class="exam" aria-hidden="true"><span class="dx-label">exam</span></span>{/if}
		<span class="ytick dx-label" style:top="0">100%</span>
		<span class="ytick dx-label" style:top={`${y(0.7) * 100}%`}>70%</span>
	</div>
	<figcaption class="x dx-label">
		<span>Today · {pct(points[0]?.recall ?? 0)}</span>
		{#if last}<span>{shortDate(dayStart(last.day))} · {pct(last.recall)}</span>{/if}
	</figcaption>
</figure>

<style>
	.chart {
		margin: 0;
		display: grid;
		gap: 6px;
	}
	.plot {
		position: relative;
		block-size: 200px;
		border-block-end: 1px solid var(--dx-line-2);
	}
	canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		image-rendering: pixelated;
	}
	.target {
		position: absolute;
		inset-inline: 0;
		border-block-start: 1px dashed var(--dx-ink-2);
	}
	.target .dx-label {
		position: absolute;
		inset-inline-end: 4px;
		inset-block-end: 2px;
		color: var(--dx-ink-2);
		background: var(--dx-pane-solid);
		padding: 0 4px;
	}
	.exam {
		position: absolute;
		inset-block: 0;
		inset-inline-end: 0;
		border-inline-end: 1px solid var(--dx-a2);
	}
	.exam .dx-label {
		position: absolute;
		inset-inline-end: 4px;
		inset-block-start: 0;
		color: var(--dx-a2);
	}
	.ytick {
		position: absolute;
		inset-inline-start: 0;
		translate: 0 -50%;
		background: var(--dx-pane-solid);
		padding-inline-end: 4px;
	}
	.x {
		display: flex;
		justify-content: space-between;
	}
</style>
