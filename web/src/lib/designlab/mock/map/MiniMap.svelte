<script lang="ts">
	import { NODE_H, NODE_W } from '../mapGeometry.ts';
	import { LAYOUT, UNITS } from './math151.ts';

	/** The whole MATH 151 map in a corner: module bands, units (Ready in the accent), `hot` units lit, and `win`, the part in view. */
	let { win, hot }: { win: { x: number; y: number; w: number; h: number }; hot?: Set<string> } = $props();

	const b = LAYOUT.bounds;
	const W = 232;
	const s = W / b.w;
	const H = Math.round(b.h * s);
</script>

<div class="minimap dx-pane">
	<svg width={W} height={H} viewBox={`${b.x} ${b.y} ${b.w} ${b.h}`}>
		{#each LAYOUT.bands as band (band.module)}
			<rect class="band" x={band.box.x} y={band.box.y} width={band.box.w} height={band.box.h} />
		{/each}
		{#each UNITS as u (u.id)}
			{@const p = LAYOUT.units.get(u.id)!}
			<rect class="u {u.status}" class:hot={hot?.has(u.id)} x={p.x - NODE_W / 2} y={p.y - NODE_H / 2} width={NODE_W} height={NODE_H} />
		{/each}
		<rect class="win" x={win.x} y={win.y} width={win.w} height={win.h} />
	</svg>
</div>

<style>
	.minimap {
		display: block;
		padding: 8px;
		background: var(--dx-pane-2);
		border: 1px solid var(--dx-line-2);
	}
	svg {
		display: block;
		overflow: hidden;
	}
	.band {
		fill: oklch(0.9 calc(var(--dx-c) * 2) var(--dx-h) / 0.05);
		stroke: var(--dx-line-2);
		stroke-width: 10;
	}
	.u {
		fill: var(--dx-line-3);
	}
	.u.ready {
		fill: var(--dx-accent);
	}
	.u.hot {
		fill: var(--dx-accent-ink);
	}
	.win {
		fill: oklch(0.95 0 0 / 0.06);
		stroke: var(--dx-ink);
		stroke-width: 14;
	}
</style>
