<script lang="ts">
	import Lock from '@lucide/svelte/icons/lock';
	import Maximize from '@lucide/svelte/icons/maximize';
	import Plus from '@lucide/svelte/icons/plus';
	import ZoomIn from '@lucide/svelte/icons/zoom-in';
	import ZoomOut from '@lucide/svelte/icons/zoom-out';
	import Button from '#lib/dx/Button.svelte';
	import { MODULES, PREREQS, UNITS } from './math151.ts';

	/**
	 * q20 B: each module a titled column of its unit cards in course order, left to right; prerequisite arrows only
	 * where both ends sit in neighbouring columns (left to right). Today's colours, A's brighter lines and locked cards.
	 */
	const id = $props.id();
	let vw = $state(0);

	const PAD = 16;
	const GUTTER = 34;
	const TOP = 44;
	const HEAD = 70;
	const INSET = 7;
	const CARD_H = 90;
	const GAP = 5;

	const cols = MODULES.map((m) => ({ ...m, units: UNITS.filter((u) => u.n === m.n) }));
	const colW = $derived((vw - PAD * 2 - GUTTER * (cols.length - 1)) / cols.length);
	const colX = (i: number) => PAD + i * (colW + GUTTER);
	const colH = HEAD + 7 * CARD_H + 6 * GAP + INSET;
	/** Each unit's card box. */
	const at = $derived(
		new Map(
			cols.flatMap((c, i) =>
				c.units.map((u, j) => [u.id, { x: colX(i) + INSET, y: TOP + HEAD + j * (CARD_H + GAP), w: colW - INSET * 2, h: CARD_H, label: `${c.n}.${j + 1}` }] as const)
			)
		)
	);
	const arrows = $derived(
		PREREQS.filter(([from, to]) => UNITS.find((u) => u.id === to)!.n - UNITS.find((u) => u.id === from)!.n === 1).map(([from, to]) => {
			const a = at.get(from)!;
			const b = at.get(to)!;
			const x1 = a.x + a.w;
			const y1 = a.y + a.h / 2;
			const x2 = b.x - 6;
			const y2 = b.y + b.h / 2;
			const dx = (x2 - x1) * 0.55;
			return { key: `${from}>${to}`, d: `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}` };
		})
	);
</script>

<section class="stage dx-pane" aria-label="Map">
	<div class="map" bind:clientWidth={vw}>
		{#if vw}
			{#each cols as c, i (c.n)}
				<div class="col" style:left={`${colX(i)}px`} style:top={`${TOP}px`} style:width={`${colW}px`} style:height={`${colH}px`}>
					<header class="head">
						<span class="dx-label">Module {c.n} · {c.units.length} units</span>
						<h3>{c.title}</h3>
					</header>
				</div>
			{/each}

			<svg class="lines" width={vw} height={TOP + colH}>
				<defs>
					<marker id="{id}-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path d="M0,0 L8,4 L0,8 z" class="head-mark" /></marker>
				</defs>
				{#each arrows as e (e.key)}
					<path class="edge" d={e.d} marker-end={`url(#${id}-arrow)`} />
				{/each}
			</svg>

			{#each UNITS as u (u.id)}
				{@const p = at.get(u.id)!}
				<div class="unit {u.status}" style:left={`${p.x}px`} style:top={`${p.y}px`} style:width={`${p.w}px`} style:height={`${p.h}px`}>
					<span class="status dx-label">
						{#if u.status === 'locked'}<Lock size={11} aria-hidden="true" />{/if}
						{u.status === 'ready' ? 'Ready' : 'Locked'}
						<span class="no num">{p.label}</span>
					</span>
					<span class="title">{u.title}</span>
				</div>
			{/each}
		{/if}

		<div class="tools dx-pane">
			<span class="dx-icon"><ZoomIn /></span>
			<span class="dx-icon"><ZoomOut /></span>
			<span class="dx-icon"><Maximize /></span>
		</div>

		<p class="legend dx-label">
			<span><i class="sw mastered"></i>mastered</span>
			<span><i class="sw learning"></i>learning</span>
			<span><i class="sw fading"></i>fading</span>
			<span><i class="sw ready"></i>ready</span>
			<span>left to right is the course</span>
		</p>
	</div>

	<div class="corner">
		<Button variant="quiet">{#snippet icon()}<Plus />{/snippet}Add unit</Button>
	</div>
</section>

<style>
	.stage {
		position: absolute;
		inset: 0;
		overflow: hidden;
		background: oklch(0.1 var(--dx-c) var(--dx-h) / 0.88);
	}
	.map {
		position: absolute;
		inset: 0;
		overflow: hidden;
		user-select: none;
	}
	.col {
		position: absolute;
		background: oklch(0.9 calc(var(--dx-c) * 2) var(--dx-h) / 0.05);
		border: 1px dashed var(--dx-line-2);
	}
	.head {
		display: grid;
		align-content: start;
		gap: 3px;
		padding: 10px 12px 0;
		block-size: 70px;
	}
	.head h3 {
		margin: 0;
		font-size: 14.5px;
		font-weight: 600;
		line-height: 1.2;
		color: var(--dx-ink);
	}
	.lines {
		position: absolute;
		inset: 0;
		overflow: visible;
		pointer-events: none;
	}
	.edge {
		fill: none;
		stroke: oklch(0.9 calc(var(--dx-c) * 2) var(--dx-h) / 0.64);
		stroke-width: 1.25;
	}
	.head-mark {
		fill: oklch(0.9 calc(var(--dx-c) * 2) var(--dx-h) / 0.64);
	}
	.unit {
		position: absolute;
		display: grid;
		align-content: start;
		gap: 4px;
		padding: 9px 11px;
		overflow: hidden;
		background: var(--dx-pane-solid);
		border: 1px solid var(--dx-line-2);
	}
	.unit.ready {
		border-color: var(--dx-accent);
	}
	.unit.locked {
		border-style: dashed;
		border-color: var(--dx-line-3);
	}
	.status {
		display: flex;
		align-items: center;
		gap: 5px;
		font-size: 12.5px;
		line-height: 1.2;
	}
	.locked .status {
		color: var(--dx-ink-2);
	}
	.no {
		margin-inline-start: auto;
		color: var(--dx-ink-3);
	}
	.title {
		font-size: 13.5px;
		line-height: 1.25;
		font-weight: 550;
		color: var(--dx-ink);
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.tools {
		position: absolute;
		inset-block-end: 10px;
		inset-inline-end: 10px;
		display: flex;
		padding: 2px;
	}
	.legend {
		position: absolute;
		inset-block-end: 12px;
		inset-inline-start: 12px;
		display: flex;
		flex-wrap: wrap;
		gap: 4px 14px;
	}
	.legend span {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
	.sw {
		inline-size: 8px;
		block-size: 8px;
		border: 1px solid var(--dx-line-3);
	}
	.sw.mastered {
		background: var(--dx-accent);
		border-color: var(--dx-accent);
	}
	.sw.learning {
		background: var(--dx-a3);
		border-color: var(--dx-a3);
	}
	.sw.fading {
		background: var(--dx-a2);
		border-color: var(--dx-a2);
	}
	.sw.ready {
		border-color: var(--dx-accent);
	}
	.corner {
		position: absolute;
		inset-block-start: 8px;
		inset-inline-end: 8px;
		z-index: 3;
	}
</style>
