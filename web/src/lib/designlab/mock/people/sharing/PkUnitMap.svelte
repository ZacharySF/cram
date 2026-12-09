<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Lock from '@lucide/svelte/icons/lock';
	import type { UnitStatus } from '../../data.ts';
	import type { MapUnit } from './data.ts';

	/**
	 * A unit map in the round-1 picks: square unit panes on their col/row grid, curved edges, the module name as a pill
	 * over its first unit, and a dot chip per unit, either its status or (`probing`) what your probe answers marked.
	 * Unasked units under `probing` wait dashed. Fits itself into its positioned parent, centred.
	 */
	type Unit = MapUnit & { status?: UnitStatus };
	let { units, edges, probing = false }: { units: Unit[]; edges: [string, string][]; probing?: boolean } = $props();

	const W = 200;
	const H = 66;
	const COL = 262;
	const ROW = 132;
	const PAD = 36;

	const at = (u: Unit) => ({ x: PAD + u.col * COL, y: PAD + 26 + u.row * ROW });
	const byId = $derived(new Map(units.map((u) => [u.id, u])));
	const cols = $derived(Math.max(...units.map((u) => u.col)) + 1);
	const rows = $derived(Math.max(...units.map((u) => u.row)) + 1);
	const world = $derived({ w: PAD * 2 + (cols - 1) * COL + W, h: PAD * 2 + 26 + (rows - 1) * ROW + H });
	const heads = $derived(
		[...new Set(units.map((u) => u.module))].map((m) => {
			const first = units.filter((u) => u.module === m).sort((a, b) => a.col - b.col || a.row - b.row)[0];
			return { module: m, ...at(first) };
		})
	);
	const path = (a: Unit, b: Unit) => {
		const p = at(a);
		const q = at(b);
		const x0 = p.x + W;
		const y0 = p.y + H / 2;
		const x1 = q.x;
		const y1 = q.y + H / 2;
		if (x1 <= x0) return `M${p.x + W / 2},${p.y + H} L${q.x + W / 2},${q.y}`;
		const m = (x0 + x1) / 2;
		return `M${x0},${y0} C${m},${y0} ${m},${y1} ${x1 - 6},${y1}`;
	};

	const STATUS: Record<UnitStatus, { word: string; tone: string }> = {
		mastered: { word: 'Mastered', tone: 'var(--dx-accent)' },
		learning: { word: 'Learning', tone: 'var(--dx-a3)' },
		due: { word: 'Due', tone: 'var(--dx-a2)' },
		new: { word: 'Ready', tone: 'var(--dx-ink-2)' },
		locked: { word: 'Locked', tone: 'var(--dx-ink-3)' }
	};
	const MARK = {
		know: { word: 'You know this', tone: 'var(--dx-accent)' },
		shaky: { word: 'A bit shaky', tone: 'var(--dx-a2)' },
		new: { word: 'New to you', tone: 'var(--dx-ink-2)' }
	};

	let vw = $state(0);
	let vh = $state(0);
	const k = $derived(vw && vh ? Math.min(1.1, (vw - 24) / world.w, (vh - 24) / world.h) : 1);
</script>

<div class="map" bind:clientWidth={vw} bind:clientHeight={vh}>
	{#if vw}
		<div class="world" style:inline-size={`${world.w}px`} style:block-size={`${world.h}px`} style:transform={`translate(${(vw - world.w * k) / 2}px, ${(vh - world.h * k) / 2}px) scale(${k})`}>
			<svg width={world.w} height={world.h} viewBox={`0 0 ${world.w} ${world.h}`}>
				<defs><marker id="pk-share-arrow" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L8,4 L0,8 z" /></marker></defs>
				{#each edges as [a, b] (`${a}>${b}`)}
					<path class="edge" d={path(byId.get(a)!, byId.get(b)!)} marker-end="url(#pk-share-arrow)" />
				{/each}
			</svg>
			{#each heads as h (h.module)}
				<span class="head pk-label" style:left={`${h.x}px`} style:top={`${h.y - 30}px`}>{h.module}</span>
			{/each}
			{#each units as u (u.id)}
				{@const p = at(u)}
				{@const chip = probing ? (u.mark ? MARK[u.mark] : null) : u.status ? STATUS[u.status] : null}
				<div class="unit" class:waiting={probing && !u.mark} class:know={u.mark === 'know'} style:left={`${p.x}px`} style:top={`${p.y}px`} style:--tone={chip?.tone}>
					<span class="title">{u.title}</span>
					{#if chip}
						<span class="pk-chip">
							{#if u.mark === 'know'}<Check />{:else if u.status === 'locked'}<Lock />{:else}<i class="pk-dot"></i>{/if}
							{chip.word}
						</span>
					{:else if probing}
						<span class="pk-faint later">Not asked yet</span>
					{/if}
				</div>
			{/each}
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
		left: 0;
		top: 0;
		transform-origin: 0 0;
	}
	svg {
		position: absolute;
		inset: 0;
		overflow: visible;
	}
	.edge {
		fill: none;
		stroke: var(--dx-line-3);
		stroke-width: 1.5;
	}
	marker path {
		fill: var(--dx-line-3);
	}
	.head {
		position: absolute;
		padding: 2px 10px;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		background: var(--dx-sunk);
		color: var(--dx-ink-2);
	}
	.unit {
		position: absolute;
		inline-size: 200px;
		block-size: 66px;
		display: grid;
		align-content: space-between;
		justify-items: start;
		padding: 9px 12px 10px;
		background: var(--dx-pane-solid, var(--dx-pane));
		border: 1px solid var(--dx-line-2);
	}
	.unit.know {
		border-color: color-mix(in oklch, var(--dx-accent) 60%, transparent);
	}
	.unit.waiting {
		border-style: dashed;
		background: color-mix(in oklch, var(--dx-pane-solid, var(--dx-pane)) 70%, transparent);
	}
	.title {
		font: 500 14px / 1.25 var(--pk-ui);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		max-inline-size: 100%;
	}
	.unit .pk-chip {
		font-size: 11.5px;
		padding: 0 8px;
	}
	.unit .pk-chip :global(svg) {
		inline-size: 12px;
		block-size: 12px;
	}
	.later {
		font-size: 12px;
	}
</style>
