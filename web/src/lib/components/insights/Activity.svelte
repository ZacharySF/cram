<script lang="ts">
	import { dpr, threshold } from '#lib/dx/dither.ts';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import type { ActivityPoint } from '#lib/api/bindings.ts';
	import { dayStart, shortDate } from '#lib/format.ts';

	/** The last 30 days as a field of dithered squares: denser for more reviews. No streaks, no counters. */
	let { days }: { days: ActivityPoint[] } = $props();

	let el = $state<HTMLCanvasElement>();
	let w = $state(0);
	const max = $derived(Math.max(1, ...days.map((d) => d.reviews)));
	const active = $derived(days.filter((d) => d.reviews > 0).length);

	$effect(() => {
		const c = el;
		if (!c) return;
		const ro = new ResizeObserver(([e]) => (w = e.contentRect.width));
		ro.observe(c);
		return () => ro.disconnect();
	});

	$effect(() => {
		const c = el;
		const list = days;
		const color = ink.accent;
		const faint = ink.line;
		if (!c || !w || !list.length) return;
		const r = dpr();
		const n = list.length;
		const gap = Math.round(4 * r);
		const W = Math.round(w * r);
		const side = Math.floor((W - gap * (n - 1)) / n);
		c.width = W;
		c.height = side;
		c.style.height = `${side / r}px`;
		const g = c.getContext('2d')!;
		g.clearRect(0, 0, W, side);
		const p = Math.max(1, Math.round(1.5 * r));
		list.forEach((d, i) => {
			const x0 = i * (side + gap);
			const lvl = d.reviews ? 0.18 + 0.82 * (d.reviews / max) : 0;
			g.fillStyle = faint;
			g.fillRect(x0, 0, side, 1);
			g.fillRect(x0, side - 1, side, 1);
			g.fillRect(x0, 0, 1, side);
			g.fillRect(x0 + side - 1, 0, 1, side);
			g.fillStyle = color;
			for (let yy = 0; yy < side; yy += p) for (let xx = 0; xx < side; xx += p) if (lvl > threshold(xx / p, yy / p)) g.fillRect(x0 + xx, yy, p, p);
		});
	});
</script>

<figure class="act">
	<span role="img" aria-label={`Studied on ${active} of the last ${days.length} days.`}><canvas bind:this={el} aria-hidden="true"></canvas></span>
	<figcaption class="dx-label">
		<span>{days[0] ? shortDate(dayStart(days[0].day)) : ''}</span>
		<span>today</span>
	</figcaption>
</figure>

<style>
	.act {
		margin: 0;
		display: grid;
		gap: 6px;
	}
	canvas {
		width: 100%;
		image-rendering: pixelated;
		display: block;
	}
	figcaption {
		display: flex;
		justify-content: space-between;
	}
</style>
