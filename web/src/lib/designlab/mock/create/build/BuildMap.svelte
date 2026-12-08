<script lang="ts">
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import { NODE_H, NODE_W, edgePath, edges, units } from '../../mapGeometry.ts';

	/**
	 * The unit map while omp builds it, in the picked direction (today's square hairline nodes, Inter): only the
	 * `shown` units, their edges, and module bands around what is found so far, framed on those (and the `next`
	 * slot) so the map grows as it fills. `fresh` units carry the accent edge and a rising dither ("Just found");
	 * `next` is a dashed slot still being found. Fills its positioned parent.
	 */
	let { shown, fresh = [], next, pad = 40 }: { shown: string[]; fresh?: string[]; next?: string; pad?: number } = $props();

	let vw = $state(0);
	let vh = $state(0);
	const on = $derived(new Set(shown));
	const placed = $derived([...units.values()].filter((u) => on.has(u.id)));
	const lines = $derived(edges.filter((e) => on.has(e.a.id) && on.has(e.b.id)));
	const slot = $derived(next ? units.get(next) : undefined);
	// mapGeometry's band rule (padding 14 sides, 34 head, 30 foot) over the units found so far and the slot
	const groups = $derived.by(() => {
		const all = slot ? [...placed, slot] : placed;
		const out = [...new Set(all.map((u) => u.module))].map((module) => {
			const mine = all.filter((u) => u.module === module);
			const x = Math.min(...mine.map((p) => p.x)) - NODE_W / 2 - 14;
			const y = Math.min(...mine.map((p) => p.y)) - NODE_H / 2 - 34;
			const w = Math.max(...mine.map((p) => p.x)) + NODE_W / 2 + 14 - x;
			const h = Math.max(...mine.map((p) => p.y)) + NODE_H / 2 + 30 - y;
			return { module, box: { x, y, w, h }, overlaps: false };
		});
		for (const a of out)
			for (const c of out)
				if (a !== c && a.box.x < c.box.x + c.box.w && c.box.x < a.box.x + a.box.w && a.box.y < c.box.y + c.box.h && c.box.y < a.box.y + a.box.h) a.overlaps = c.overlaps = true;
		return out;
	});
	const b = $derived.by(() => {
		const x = Math.min(...groups.map((g) => g.box.x));
		const y = Math.min(...groups.map((g) => g.box.y));
		return { x, y, w: Math.max(...groups.map((g) => g.box.x + g.box.w)) - x, h: Math.max(...groups.map((g) => g.box.y + g.box.h)) - y };
	});
	const view = $derived.by(() => {
		const k = Math.min(1.1, (vw - pad * 2) / b.w, (vh - pad * 2) / b.h);
		return { k, tx: (vw - b.w * k) / 2 - b.x * k, ty: (vh - b.h * k) / 2 - b.y * k };
	});
</script>

<div class="map" bind:clientWidth={vw} bind:clientHeight={vh}>
	{#if vw && vh}
		<div class="world" style:transform={`translate(${view.tx}px, ${view.ty}px) scale(${view.k})`}>
			<svg class="lines" style:left={`${b.x - 40}px`} style:top={`${b.y - 40}px`} width={b.w + 80} height={b.h + 80} viewBox={`${b.x - 40} ${b.y - 40} ${b.w + 80} ${b.h + 80}`}>
				<defs>
					<marker id="build-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path d="M0,0 L8,4 L0,8 z" class="head" /></marker>
				</defs>
				{#each groups as g (g.module)}
					<g class="band">
						{#if !g.overlaps}<rect x={g.box.x} y={g.box.y} width={g.box.w} height={g.box.h} />{/if}
						<text x={g.box.x + 12} y={g.box.y + 22}>{g.module}</text>
					</g>
				{/each}
				{#each lines as e (e.key)}
					<path class="edge" d={edgePath(e.a, e.b)} marker-end="url(#build-arrow)" />
				{/each}
			</svg>

			{#each placed as u (u.id)}
				{@const isNew = fresh.includes(u.id)}
				<div class="unit" class:fresh={isNew} style:left={`${u.x - NODE_W / 2}px`} style:top={`${u.y - NODE_H / 2}px`} style:width={`${NODE_W}px`} style:height={`${NODE_H}px`}>
					{#if isNew}<div class="glow"><DitherFill ramp="up" from={0.02} to={0.42} cell={3} colors={[ink.accent]} opacity={0.4} /></div>{/if}
					<div class="body">
						<span class="state">{isNew ? 'Just found' : 'Ready'}</span>
						<span class="title">{u.title}</span>
					</div>
				</div>
			{/each}

			{#if slot}
				<div class="unit slot" style:left={`${slot.x - NODE_W / 2}px`} style:top={`${slot.y - NODE_H / 2}px`} style:width={`${NODE_W}px`} style:height={`${NODE_H}px`}>
					<Loader kind="scan" size={16} label="Finding the next unit" />
					<span>Finding…</span>
				</div>
			{/if}
		</div>
	{/if}
</div>

<style>
	.map {
		position: absolute;
		inset: 0;
		overflow: hidden;
	}
	.world {
		position: absolute;
		inset-block-start: 0;
		inset-inline-start: 0;
		transform-origin: 0 0;
	}
	.lines {
		position: absolute;
		overflow: visible;
	}
	.band rect {
		fill: oklch(0.9 calc(var(--dx-c) * 2) var(--dx-h) / 0.025);
		stroke: var(--dx-line);
		stroke-dasharray: 2 4;
	}
	.band text {
		font: 500 13px var(--pk-ui);
		fill: var(--dx-ink-3);
	}
	.edge {
		fill: none;
		stroke: var(--dx-line-3);
		stroke-width: 1.25;
	}
	.head {
		fill: var(--dx-line-3);
	}
	.unit {
		position: absolute;
		isolation: isolate;
		overflow: hidden;
		background: var(--dx-pane-solid);
		border: 1px solid var(--dx-line-2);
	}
	.unit.fresh {
		border-color: var(--dx-accent);
		box-shadow: 0 0 0 4px color-mix(in oklch, var(--dx-accent) 14%, transparent);
	}
	.glow {
		position: absolute;
		inset: 0;
		z-index: -1;
	}
	.body {
		display: grid;
		gap: 4px;
		padding: 10px 12px;
	}
	.state {
		color: var(--dx-ink-3);
		font: 600 12.5px / 1.3 var(--pk-ui);
	}
	.fresh .state {
		color: var(--dx-accent-ink);
	}
	.title {
		font: 600 15px / 1.3 var(--pk-ui);
		color: var(--dx-ink);
	}
	.slot {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		border: 1px dashed var(--dx-line-3);
		background: transparent;
		color: var(--dx-ink-3);
		font: 500 13px var(--pk-ui);
	}
</style>
