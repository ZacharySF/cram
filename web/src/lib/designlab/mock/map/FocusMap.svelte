<script lang="ts">
	import Lock from '@lucide/svelte/icons/lock';
	import Maximize from '@lucide/svelte/icons/maximize';
	import Plus from '@lucide/svelte/icons/plus';
	import ZoomIn from '@lucide/svelte/icons/zoom-in';
	import ZoomOut from '@lucide/svelte/icons/zoom-out';
	import Button from '#lib/dx/Button.svelte';
	import { MODULES, PREREQS, UNITS, byId, prereqsOf } from './math151.ts';

	/**
	 * q20 C: the units you can study now and the steps they open, large and bright in the middle; every other unit a
	 * small card around the edge, grouped by module. Each card is filled with its status colour (Ready = the accent,
	 * Locked = grey; the next steps a lighter grey). Today's colours.
	 */
	const id = $props.id();
	let vw = $state(0);

	const ready = UNITS.filter((u) => u.status === 'ready').map((u) => u.id);
	/** Locked units whose every prerequisite is ready now: they open next. */
	const next = UNITS.filter((u) => u.status === 'locked' && prereqsOf(u.id).every((p) => ready.includes(p))).map((u) => u.id);
	const centre = new Set([...ready, ...next]);
	const rest = (n: number[]) => MODULES.filter((m) => n.includes(m.n)).map((m) => ({ ...m, units: UNITS.filter((u) => u.n === m.n && !centre.has(u.id)) })).filter((g) => g.units.length);
	const TOP_ROW = rest([1, 2, 3]);
	const BOTTOM_ROWS = [rest([4]), rest([5, 6])];

	const BIG = { w: 340, h: 124 };
	const NEXT = { w: 330, h: 100 };
	const SPAN = 150;
	const left = $derived((vw - BIG.w - SPAN - NEXT.w) / 2);
	const right = $derived(left + BIG.w + SPAN);
	/** Centre boxes, by unit. */
	const box = $derived(
		new Map<string, { x: number; y: number; w: number; h: number }>([
			['v1', { x: left, y: 178, ...BIG }],
			['v2', { x: right, y: 190, ...NEXT }],
			['l1', { x: left, y: 382, ...BIG }],
			['l2', { x: right, y: 332, ...NEXT }],
			['l3', { x: right, y: 450, ...NEXT }]
		])
	);
	const arrows = $derived(
		PREREQS.filter(([from, to]) => ready.includes(from) && next.includes(to)).map(([from, to]) => {
			const a = box.get(from)!;
			const b = box.get(to)!;
			const x1 = a.x + a.w;
			const y1 = a.y + a.h / 2;
			const x2 = b.x - 8;
			const y2 = b.y + b.h / 2;
			const dx = (x2 - x1) * 0.5;
			return { key: `${from}>${to}`, d: `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}` };
		})
	);
	const after = (u: string) => prereqsOf(u).map((p) => byId.get(p)!.title.split(/,|:| and /)[0]);
</script>

{#snippet strip(groups: typeof TOP_ROW)}
	<div class="strip">
		{#each groups as g (g.n)}
			<div class="group" style:flex-grow={Math.max(g.units.length, 1.8)}>
				<span class="dx-label">{g.n} · {g.title}</span>
				<div class="cards">
					{#each g.units as u (u.id)}
						<div class="small"><Lock size={10} aria-hidden="true" /><span>{u.title}</span></div>
					{/each}
				</div>
			</div>
		{/each}
	</div>
{/snippet}

<section class="stage dx-pane" aria-label="Map">
	<div class="map" bind:clientWidth={vw}>
		<div class="edge-top">{@render strip(TOP_ROW)}</div>
		<div class="edge-bottom">
			{#each BOTTOM_ROWS as row, i (i)}{@render strip(row)}{/each}
		</div>

		{#if vw}
			<span class="cap dx-label" style:left={`${left}px`}>You can study now</span>
			<span class="cap dx-label" style:left={`${right}px`}>They open next</span>
			<svg class="lines" width={vw} height="640">
				<defs>
					<marker id="{id}-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path d="M0,0 L8,4 L0,8 z" class="mark" /></marker>
				</defs>
				{#each arrows as e (e.key)}
					<path class="link" d={e.d} marker-end={`url(#${id}-arrow)`} />
				{/each}
			</svg>
			{#each [...centre] as uid (uid)}
				{@const u = byId.get(uid)!}
				{@const p = box.get(uid)!}
				<div class="card {u.status}" style:left={`${p.x}px`} style:top={`${p.y}px`} style:width={`${p.w}px`} style:height={`${p.h}px`}>
					<span class="status">
						{#if u.status === 'ready'}Ready · {u.n} {MODULES[u.n - 1].title}{:else}<Lock size={12} aria-hidden="true" />Locked · after {after(uid).join(', ')}{/if}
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
			<span><i class="sw ready"></i>ready</span>
			<span><i class="sw next"></i>opens next</span>
			<span><i class="sw locked"></i>locked</span>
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
		--locked: color-mix(in oklch, var(--dx-ink) 7%, var(--dx-pane-solid));
		--next: color-mix(in oklch, var(--dx-ink) 16%, var(--dx-pane-solid));
	}
	.map {
		position: absolute;
		inset: 0;
		overflow: hidden;
		user-select: none;
	}
	.edge-top,
	.edge-bottom {
		position: absolute;
		inset-inline: 16px;
		display: grid;
		gap: 10px;
	}
	.edge-top {
		inset-block-start: 52px;
	}
	.edge-bottom {
		inset-block-end: 54px;
	}
	.strip {
		display: flex;
		gap: 18px;
	}
	.group {
		flex-basis: 0;
		display: grid;
		gap: 5px;
		min-inline-size: 0;
	}
	.group > .dx-label {
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.cards {
		display: flex;
		gap: 6px;
	}
	.small {
		flex: 1 1 0;
		min-inline-size: 0;
		display: flex;
		align-items: flex-start;
		gap: 5px;
		block-size: 44px;
		padding: 6px 8px;
		background: var(--locked);
		color: var(--dx-ink-2);
		font-size: 12px;
		line-height: 1.3;
	}
	.small :global(svg) {
		flex: none;
		margin-block-start: 2px;
		color: var(--dx-ink-3);
	}
	.small span {
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.cap {
		position: absolute;
		inset-block-start: 150px;
		font-size: 13px;
		color: var(--dx-ink-2);
	}
	.lines {
		position: absolute;
		inset-block-start: 0;
		inset-inline-start: 0;
		overflow: visible;
		pointer-events: none;
	}
	.link {
		fill: none;
		stroke: var(--dx-accent-ink);
		stroke-width: 2;
	}
	.mark {
		fill: var(--dx-accent-ink);
	}
	.card {
		position: absolute;
		display: grid;
		align-content: start;
		gap: 8px;
		padding: 14px 18px;
	}
	.card.ready {
		background: var(--dx-accent);
		color: var(--dx-ground);
	}
	.card.locked {
		background: var(--next);
		color: var(--dx-ink);
	}
	.status {
		display: flex;
		align-items: center;
		gap: 6px;
		font-family: var(--dx-mono);
		font-size: 12.5px;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.ready .status {
		color: oklch(0.2 0.04 32);
	}
	.locked .status {
		color: var(--dx-ink-2);
	}
	.title {
		font-weight: 600;
		line-height: 1.25;
	}
	.ready .title {
		font-size: 21px;
		letter-spacing: -0.01em;
	}
	.locked .title {
		font-size: 17px;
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
		inset-inline-start: 16px;
		display: flex;
		gap: 4px 14px;
		margin: 0;
	}
	.legend span {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
	.sw {
		inline-size: 8px;
		block-size: 8px;
	}
	.sw.ready {
		background: var(--dx-accent);
	}
	.sw.next {
		background: var(--next);
		box-shadow: inset 0 0 0 1px var(--dx-line-3);
	}
	.sw.locked {
		background: var(--locked);
		box-shadow: inset 0 0 0 1px var(--dx-line-2);
	}
	.corner {
		position: absolute;
		inset-block-start: 8px;
		inset-inline-end: 8px;
		z-index: 3;
	}
</style>
