<script lang="ts">
	import { untrack } from 'svelte';
	import Slider from '#lib/dx/Slider.svelte';
	import { BAYER8 } from '#lib/dx/dither.ts';
	import { render } from '../markdown.ts';
	import { DOT, draw, drawLine, fit, load, readable, type Drawing } from './figure.ts';
	import { dataX, px, py, tickLabel, ticks, type View } from './sample.ts';

	/**
	 * A ```figure block drawn in CRAM's look: hairline axes and grid, curves in the palette's sweep (CSS variables, so
	 * every theme and the Cat tutor's board just work), regions in the ordered Bayer dither, labels as KaTeX laid over
	 * the SVG, a crosshair readout of the curves under the pointer, and sliders under it that redraw it as they move.
	 * A spec that won't draw says why, quietly.
	 */
	let { src }: { src: string } = $props();

	const uid = $props.id();
	const loaded = $derived.by(() => {
		try {
			const m = load(src);
			return { m, frame: fit(m), error: '' };
		} catch (e) {
			return { m: null, frame: null, error: e instanceof Error ? e.message : String(e) };
		}
	});
	const m = $derived(loaded.m);
	const frame = $derived(loaded.frame);

	let values = $state<number[]>(untrack(() => loaded.m?.sliders.map((s) => s.value) ?? []));
	let width = $state(0);

	/** tallest a plot gets; a narrower box keeps its shape */
	const MAX_H = 440;
	const LINE_H = 60;
	const AXIS_Y = 36;
	const box = $derived.by(() => {
		if (!m || !frame || width <= 0) return null;
		if (m.kind === 'numberline') return { w: width, h: LINE_H };
		const w = Math.min(width, MAX_H * frame.aspect);
		return { w, h: Math.round(w / frame.aspect) };
	});
	const view = $derived<View | null>(box && frame ? { x0: frame.x0, x1: frame.x1, y0: frame.y0, y1: frame.y1, w: box.w, h: box.h } : null);
	const drawing = $derived<Drawing | null>(view && m ? (m.kind === 'numberline' ? drawLine(m, view, values, AXIS_Y) : draw(m, view, values)) : null);

	/** labels are KaTeX: rendered once per text, not on every slider frame */
	const html = new Map<string, string>();
	function tex(s: string) {
		let h = html.get(s);
		if (h === undefined) {
			h = render(s, true);
			html.set(s, h);
		}
		return h;
	}

	// ── axes ──
	const crisp = (n: number) => Math.round(n) + 0.5;
	const axes = $derived.by(() => {
		if (!view || !m) return null;
		const v = view;
		const xt = ticks(v.x0, v.x1, v.w, m.kind === 'numberline' ? 32 : 72);
		if (m.kind === 'numberline') return { xt, yt: { step: 1, values: [] as number[] }, ax: AXIS_Y + 0.5, ay: -10 };
		const yt = ticks(v.y0, v.y1, v.h, 44);
		// the axes cross at the origin when it is in view; otherwise they run along the bottom and left edges
		const ax = v.y0 < 0 && v.y1 > 0 ? crisp(py(v, 0)) : v.h - 0.5;
		const ay = v.x0 < 0 && v.x1 > 0 ? crisp(px(v, 0)) : 0.5;
		return { xt, yt, ax, ay };
	});

	// ── dither ──
	/** one 8×8 Bayer tile at a fixed density, 2px cells: the same ordered dither as every fill in CRAM */
	const LEVEL = 22;
	const TILE = [...BAYER8.keys()]
		.filter((i) => BAYER8[i] < LEVEL)
		.map((i) => `M${(i % 8) * 2} ${Math.floor(i / 8) * 2}h2v2h-2z`)
		.join('');
	const dithers = $derived([...new Set(drawing?.prims.flatMap((p) => (p.k === 'dither' ? [p.color] : [])) ?? [])]);

	// ── reading the curves ──
	const curves = $derived(m ? readable(m) : []);
	let hover = $state<{ x: number; y: number; px: number; py: number; color: string } | null>(null);
	const digits = $derived(view ? Math.min(4, Math.max(0, 2 - Math.floor(Math.log10(view.x1 - view.x0)))) : 2);
	const num = (n: number) => n.toFixed(digits).replace(/^-(0\.?0*)$/, '$1').replace('-', '−');

	function read(e: PointerEvent) {
		const v = view;
		if (!v || !curves.length) return;
		const r = (e.currentTarget as SVGElement).getBoundingClientRect();
		const mx = ((e.clientX - r.left) / r.width) * v.w;
		const my = ((e.clientY - r.top) / r.height) * v.h;
		const x = dataX(v, mx);
		let best: typeof hover = null;
		for (const c of curves) {
			const y = c.f(x, values);
			const yp = py(v, y);
			if (!Number.isFinite(yp) || yp < 0 || yp > v.h) continue;
			if (!best || Math.abs(yp - my) < Math.abs(best.py - my)) best = { x, y, px: mx, py: yp, color: c.color };
		}
		hover = best;
	}

	const alt = $derived(
		m
			? [m.title, m.kind === 'numberline' ? 'A number line' : `A plot: ${m.items.map((i) => i.alt).join('; ')}`, m.caption]
					.filter(Boolean)
					.join('. ')
					.replace(/\$/g, '')
			: ''
	);
	const stepDigits = (step: number) => Math.min(4, Math.max(0, -Math.floor(Math.log10(step) + 1e-9)));
</script>

{#if loaded.error || !m}
	<div class="fig-error dx-mono" role="note">
		<p>This figure couldn't be drawn: {loaded.error}</p>
		<details>
			<summary>Source</summary>
			<pre>{src}</pre>
		</details>
	</div>
{:else}
	<div class="fig">
		{#if m.title}<p class="title">{@html tex(m.title)}</p>{/if}
		<div class="plot" bind:clientWidth={width}>
			{#if box && view && drawing && axes}
				<div class="box" style:inline-size={`${box.w}px`} style:block-size={`${box.h}px`}>
					<svg
						viewBox={`0 0 ${box.w} ${box.h}`}
						width={box.w}
						height={box.h}
						role="img"
						aria-label={alt}
						class:reads={curves.length > 0}
						onpointermove={read}
						onpointerdown={read}
						onpointerleave={() => (hover = null)}
					>
						<defs>
							{#each dithers as c (c)}
								<pattern id={`${uid}-${c}`} width="16" height="16" patternUnits="userSpaceOnUse">
									<path d={TILE} style:fill={`var(--fig-${c})`} shape-rendering="crispEdges" />
								</pattern>
							{/each}
						</defs>
						{#if m.grid && m.kind === 'plot'}
							<g class="grid">
								{#each axes.xt.values as t (t)}<line x1={crisp(px(view, t))} x2={crisp(px(view, t))} y1="0" y2={box.h} />{/each}
								{#each axes.yt.values as t (t)}<line y1={crisp(py(view, t))} y2={crisp(py(view, t))} x1="0" x2={box.w} />{/each}
							</g>
						{/if}
						{#if m.axes}
							<g class="axes">
								<line x1="0" x2={box.w} y1={axes.ax} y2={axes.ax} />
								{#if m.kind === 'plot'}<line x1={axes.ay} x2={axes.ay} y1="0" y2={box.h} />{/if}
								{#each axes.xt.values as t (t)}
									{@const x = crisp(px(view, t))}
									{#if x > 10 && x < box.w - 10 && (t !== 0 || m.kind === 'numberline' || axes.ay < 1)}
										<line x1={x} x2={x} y1={axes.ax - 3} y2={axes.ax + 3} />
										<text x={x} y={axes.ax > box.h - 16 ? axes.ax - 6 : axes.ax + 14} text-anchor="middle">{tickLabel(t, axes.xt.step)}</text>
									{/if}
								{/each}
								{#each axes.yt.values as t (t)}
									{@const y = crisp(py(view, t))}
									{#if y > 8 && y < box.h - 8 && (t !== 0 || axes.ax > box.h - 1)}
										<line x1={axes.ay - 3} x2={axes.ay + 3} y1={y} y2={y} />
										<text
											x={axes.ay < 34 ? axes.ay + 6 : axes.ay - 6}
											y={y + 3.5}
											text-anchor={axes.ay < 34 ? 'start' : 'end'}>{tickLabel(t, axes.yt.step)}</text
										>
									{/if}
								{/each}
								{#if m.kind === 'plot' && axes.ay > 1 && axes.ax < box.h - 1}
									<text x={axes.ay - 5} y={axes.ax + 13} text-anchor="end">0</text>
								{/if}
							</g>
						{/if}
						{#each drawing.prims as p, i (i)}
							{#if p.k === 'dither'}
								<path d={p.d} fill={`url(#${uid}-${p.color})`} />
							{:else if p.k === 'solid'}
								<path d={p.d} style:fill={`var(--fig-${p.color})`} />
							{:else if p.k === 'stroke'}
								<path
									d={p.d}
									class="stroke"
									class:dashed={p.dashed}
									style:stroke={`var(--fig-${p.color})`}
									stroke-width={p.width ?? 1.5}
								/>
							{:else}
								<circle
									cx={p.x}
									cy={p.y}
									r={DOT}
									class="dot"
									class:open={p.open}
									style:stroke={`var(--fig-${p.color})`}
									style:fill={p.open ? 'var(--fig-bg)' : `var(--fig-${p.color})`}
								/>
							{/if}
						{/each}
						{#if hover}
							<line class="cross" x1={crisp(hover.px)} x2={crisp(hover.px)} y1="0" y2={box.h} />
							<circle cx={hover.px} cy={hover.py} r="3" class="dot" style:fill={`var(--fig-${hover.color})`} style:stroke="var(--fig-bg)" />
						{/if}
					</svg>
					{#each drawing.labels as l, i (i)}
						<span
							class="label"
							class:on={l.ax === 0 && l.ay === 0}
							style:left={`${l.x}px`}
							style:top={`${l.y}px`}
							style:color={`var(--fig-${l.color}-ink, var(--fig-${l.color}))`}
							style:transform={`translate(${l.ax === 1 ? '0' : l.ax === -1 ? '-100%' : '-50%'}, ${l.ay === 1 ? '0' : l.ay === -1 ? '-100%' : '-50%'})`}
							>{@html tex(l.text)}</span
						>
					{/each}
					{#if hover}
						<span class="readout dx-mono num" aria-hidden="true">x {num(hover.x)} · y {num(hover.y)}</span>
					{/if}
				</div>
			{/if}
		</div>
		{#each m.sliders as s, i (s.name)}
			<div class="slide">
				<span class="name">{@html tex(s.label)}</span>
				<Slider bind:value={values[i]} min={s.min} max={s.max} step={s.step} label={s.name} format={(v) => v.toFixed(stepDigits(s.step))} />
			</div>
		{/each}
		{#if m.caption}<div class="caption">{@html render(m.caption)}</div>{/if}
	</div>
{/if}

<style>
	.fig {
		/* what a figure draws with: the palette's sweep and inks; the Cat tutor's board swaps in its markers */
		--fig-a1: var(--dx-a1);
		--fig-a2: var(--dx-a2);
		--fig-a3: var(--dx-a3);
		/* the accent as a line: its readable tint, so it stands apart from a1 where the two are one colour */
		--fig-accent: var(--dx-accent-ink);
		--fig-accent-ink: var(--dx-accent-ink);
		--fig-ink: var(--dx-ink);
		--fig-muted: var(--dx-ink-3);
		--fig-bg: oklch(0.095 var(--dx-c) var(--dx-h));
		--fig-line: var(--dx-line);
		--fig-axis: var(--dx-line-3);
		--fig-tick: var(--dx-ink-3);
		margin: 0 0 0.7em;
		padding: 10px 10px 8px;
		background: var(--fig-bg);
		border: 1px solid var(--dx-line);
		max-inline-size: 100%;
	}
	.title {
		margin: 0 0 6px;
		font-weight: 600;
		color: var(--dx-ink);
	}
	.plot {
		inline-size: 100%;
	}
	.box {
		position: relative;
		margin-inline: auto;
	}
	svg {
		display: block;
		/* a curve that runs off the window stops at its edge */
		overflow: hidden;
	}
	svg.reads {
		cursor: crosshair;
		/* a horizontal drag reads the curve; a vertical one still scrolls the chat */
		touch-action: pan-y;
	}
	.grid line {
		stroke: var(--fig-line);
		stroke-width: 1;
	}
	.axes line {
		stroke: var(--fig-axis);
		stroke-width: 1;
	}
	.axes text {
		font-family: var(--dx-mono);
		font-size: 10px;
		fill: var(--fig-tick);
		font-variant-numeric: tabular-nums;
	}
	.stroke {
		fill: none;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.stroke.dashed {
		stroke-dasharray: 5 4;
	}
	.dot {
		stroke-width: 1.5;
	}
	.cross {
		stroke: var(--fig-axis);
		stroke-width: 1;
		stroke-dasharray: 2 3;
	}
	.label {
		position: absolute;
		padding: 1px 4px;
		font-size: 13px;
		line-height: 1.2;
		white-space: nowrap;
		pointer-events: none;
		/* a halo of the ground so a label reads across a curve or the grid */
		text-shadow:
			0 0 3px var(--fig-bg),
			0 0 3px var(--fig-bg),
			0 0 6px var(--fig-bg);
	}
	/* a label sitting on a region (an area, a polygon): on a scrap of the ground so the dither doesn't eat it */
	.label.on {
		background: var(--fig-bg);
		border-radius: var(--dx-r-sm);
	}
	.label :global(.katex) {
		font-size: 1.02em;
	}
	.readout {
		position: absolute;
		inset-block-start: 4px;
		inset-inline-start: 6px;
		padding: 2px 6px;
		font-size: 11px;
		color: var(--dx-ink-2);
		background: var(--fig-bg);
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r-sm);
		pointer-events: none;
	}
	.slide {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: center;
		gap: 12px;
		margin-block-start: 6px;
	}
	.name {
		min-inline-size: 2ch;
		color: var(--dx-ink-2);
	}
	.caption {
		margin-block-start: 8px;
		font-size: 13px;
		color: var(--dx-ink-2);
	}
	.caption :global(p) {
		margin: 0;
	}
	.fig-error {
		margin: 0 0 0.7em;
		padding: 8px 10px;
		font-size: 12px;
		color: var(--dx-ink-3);
		border: 1px dashed var(--dx-line-2);
		overflow-wrap: anywhere;
	}
	.fig-error p {
		margin: 0;
	}
	.fig-error summary {
		margin-block-start: 4px;
		cursor: pointer;
		inline-size: fit-content;
	}
	.fig-error pre {
		margin: 6px 0 0;
		max-block-size: 12em;
		overflow: auto;
		white-space: pre-wrap;
		color: var(--dx-ink-2);
	}
</style>
