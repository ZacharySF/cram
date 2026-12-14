<script lang="ts">
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import type { DialDef, Dials } from '#lib/api/bindings.ts';

	/**
	 * The six dials as a radar: hairline hexagons (the 50 ring dashed, a step brighter), an axis per dial with the high
	 * pole outward, the learner's shape filled with the theme's sweep dithered denser toward its edge, and `ghosts`
	 * (other types' shapes) as dashed or dotted outlines. Each axis is labelled with its dial, value and both poles,
	 * the pole leaned to in ink. `size` is the box, `r` the radius, both px.
	 */
	let {
		dials,
		values,
		size,
		r,
		ghosts = []
	}: { dials: DialDef[]; values: Dials; size: number; r: number; ghosts?: { dials: Dials; line: 'dash' | 'dot' }[] } = $props();

	const c = $derived(size / 2);
	const step = $derived(360 / Math.max(1, dials.length));
	const at = (k: number, v: number) => {
		const a = ((-90 + step * k) * Math.PI) / 180;
		return [c + (r * v * Math.cos(a)) / 100, c + (r * v * Math.sin(a)) / 100] as const;
	};
	const shape = (d: Dials) => dials.map((x, k) => at(k, d[x.id]));
	const path = (pts: readonly (readonly [number, number])[]) => pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
	const mine = $derived(shape(values));
	/** where each axis label anchors, and which way it grows from there */
	const side = (k: number) => {
		const a = (-90 + step * k + 360) % 360;
		if (a > 315 || a < 45) return 'right';
		if (a >= 45 && a <= 135) return a === 90 ? 'bottom' : 'right';
		if (a > 135 && a < 225) return 'left';
		return a === 270 ? 'top' : 'left';
	};
</script>

<div class="radar" style:--size={`${size}px`}>
	<svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
		{#each [25, 50, 75, 100] as ring (ring)}
			<polygon class="ring" class:mid={ring === 50} points={path(dials.map((_, k) => at(k, ring)))} />
		{/each}
		{#each dials as d, k (d.id)}
			{@const [x, y] = at(k, 100)}
			<line class="axis" x1={c} y1={c} x2={x} y2={y} />
		{/each}
	</svg>

	<div class="area" style:clip-path={`polygon(${mine.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(', ')})`}>
		<DitherFill ramp="center" from={0.62} to={0.14} cell={3} colors={ink.sweep} />
	</div>

	<svg class="over" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
		{#each ghosts as g, i (i)}
			<polygon class="ghost {g.line}" points={path(shape(g.dials))} />
		{/each}
		<polygon class="edge" points={path(mine)} />
		{#each mine as [x, y], k (k)}
			<rect class="vertex" x={x - 4} y={y - 4} width="8" height="8" rx="1.5" />
		{/each}
	</svg>

	{#each dials as d, k (d.id)}
		{@const [x, y] = at(k, 100 + 2400 / r)}
		{@const v = values[d.id]}
		<span class="label {side(k)}" style:left={`${x}px`} style:top={`${y}px`}>
			<span class="dial">{d.name} · <b>{v}</b></span>
			<span class="pole" class:on={v >= 50}>{d.high.label}</span>
			<span class="pole low" class:on={v < 50}>vs {d.low.label}</span>
		</span>
	{/each}
</div>

<style>
	.radar {
		position: relative;
		inline-size: var(--size);
		block-size: var(--size);
	}
	svg {
		position: absolute;
		inset: 0;
		overflow: visible;
	}
	.ring {
		fill: none;
		stroke: var(--dx-line);
	}
	.ring.mid {
		stroke: var(--dx-line-3);
		stroke-dasharray: 2 3;
	}
	.axis {
		stroke: var(--dx-line-2);
	}
	.area {
		position: absolute;
		inset: 0;
	}
	.edge {
		fill: none;
		stroke: var(--dx-ink);
		stroke-width: 1.5;
		stroke-linejoin: round;
	}
	.vertex {
		fill: var(--dx-ink);
		stroke: var(--dx-pane-solid);
		stroke-width: 3;
		paint-order: stroke;
	}
	.ghost {
		fill: none;
		stroke: var(--dx-ink-2);
		stroke-width: 1.25;
		stroke-linejoin: round;
	}
	.ghost.dash {
		stroke-dasharray: 6 4;
	}
	.ghost.dot {
		stroke-dasharray: 0.5 4.5;
		stroke-linecap: round;
		stroke-width: 2;
	}
	.label {
		position: absolute;
		display: grid;
		gap: 1px;
		inline-size: max-content;
		max-inline-size: 190px;
		font-size: 13px;
		line-height: 1.3;
	}
	.top {
		translate: -50% -100%;
		justify-items: center;
		text-align: center;
	}
	.bottom {
		translate: -50% 0;
		justify-items: center;
		text-align: center;
	}
	.right {
		translate: 0 -50%;
	}
	.left {
		translate: -100% -50%;
		justify-items: end;
		text-align: end;
	}
	.dial {
		margin-block-end: 3px;
		color: var(--dx-ink-3);
		font: 11px / 1.3 var(--dx-mono);
	}
	.dial b {
		color: var(--dx-ink);
		font-weight: 500;
	}
	.pole {
		color: var(--dx-ink-3);
	}
	.pole.low {
		font-size: 12px;
	}
	.pole.on {
		color: var(--dx-ink);
		font-weight: 500;
	}
</style>
