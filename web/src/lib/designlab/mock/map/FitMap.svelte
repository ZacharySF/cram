<script lang="ts">
	import Lock from '@lucide/svelte/icons/lock';
	import Maximize from '@lucide/svelte/icons/maximize';
	import Plus from '@lucide/svelte/icons/plus';
	import ZoomIn from '@lucide/svelte/icons/zoom-in';
	import ZoomOut from '@lucide/svelte/icons/zoom-out';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import MousePointer from '@lucide/svelte/icons/mouse-pointer-2';
	import Button from '#lib/dx/Button.svelte';
	import { NODE_H, NODE_W, edgePath } from '../mapGeometry.ts';
	import '../picked/pk.css';
	import { LAYOUT, MODULES, PREREQS, UNITS, prereqsOf } from './math151.ts';
	import MiniMap from './MiniMap.svelte';

	/**
	 * MATH 151's map on MapView's layout (dagre, module bands, prerequisite curves). `today`: MapView's nodes, bands
	 * and edges exactly, framed whole (fit to screen). `readable` (q20 A): the same layout never below 13px text, so
	 * it opens at 1:1 on the first ready unit by MapView's own fallback rule, with scroll hints and a minimap; locked
	 * units at full contrast with a dashed edge; edges and bands at twice the alpha. `picked` (q20 D): `readable` in
	 * the round-1 look: Inter, a dot chip per card, module names as pills, one unit hovered with its prerequisites lit.
	 */
	let { look }: { look: 'today' | 'readable' | 'picked' } = $props();
	const id = $props.id();

	const L = LAYOUT;
	const b = L.bounds;
	/** the old map's rule: a band another band crosses shows only its label */
	const crossed = new Set(
		L.bands
			.filter((a) => L.bands.some((c) => a !== c && a.box.x < c.box.x + c.box.w && c.box.x < a.box.x + a.box.w && a.box.y < c.box.y + c.box.h && c.box.y < a.box.y + a.box.h))
			.map((a) => a.module)
	);
	const pos = (u: string) => L.units.get(u)!;
	const edges = PREREQS.map(([from, to]) => ({ key: `${from}>${to}`, from, to, d: edgePath(pos(from), pos(to)) }));

	/** D: the hovered unit and everything it needs first. */
	const HOVER = 'l4';
	const lit = (() => {
		const seen = new Set<string>();
		const walk = (u: string) => {
			for (const p of prereqsOf(u))
				if (!seen.has(p)) {
					seen.add(p);
					walk(p);
				}
		};
		walk(HOVER);
		return seen;
	})();
	const hover = $derived(look === 'picked' ? HOVER : null);
	const hotEdge = (from: string, to: string) => hover !== null && (to === hover || lit.has(to)) && lit.has(from);

	let vw = $state(0);
	let vh = $state(0);
	const view = $derived.by(() => {
		const pad = 32;
		if (look === 'today') {
			const k = Math.min(1.15, Math.min((vw - pad * 2) / b.w, (vh - pad * 2) / b.h));
			return { k, tx: (vw - b.w * k) / 2 - b.x * k, ty: (vh - b.h * k) / 2 - b.y * k };
		}
		// MapView's fallback when the whole map won't read: the focus unit left of centre at the floor zoom (here 1:1)
		const k = 1;
		const p = pos('l1');
		const tx = Math.min(pad - b.x * k, Math.max(vw - pad - (b.x + b.w) * k, 64 - (p.x - NODE_W / 2) * k));
		const minTy = vh - pad - (b.y + b.h) * k;
		const maxTy = pad - b.y * k;
		const ty = minTy > maxTy ? (vh - b.h * k) / 2 - b.y * k : Math.min(maxTy, Math.max(minTy, vh / 2 - p.y * k));
		return { k, tx, ty };
	});
	/** The world rectangle in view. */
	const win = $derived({ x: -view.tx / view.k, y: -view.ty / view.k, w: vw / view.k, h: vh / view.k });
	const off = $derived.by(() => {
		let up = 0;
		let down = 0;
		let right = 0;
		for (const u of UNITS) {
			const p = pos(u.id);
			if (p.x - NODE_W / 2 >= win.x + win.w) right++;
			else if (p.y + NODE_H / 2 <= win.y) up++;
			else if (p.y - NODE_H / 2 >= win.y + win.h) down++;
		}
		return { up, down, right };
	});
	const num = (module: string) => MODULES.find((m) => m.title === module)!.n;
</script>

<section class="stage dx-pane {look}" aria-label="Map">
	<div class="map" bind:clientWidth={vw} bind:clientHeight={vh}>
		{#if vw && vh}
			<div class="world" style:transform={`translate(${view.tx}px, ${view.ty}px) scale(${view.k})`}>
				<svg class="lines" style:left={`${b.x - 40}px`} style:top={`${b.y - 40}px`} width={b.w + 80} height={b.h + 80} viewBox={`${b.x - 40} ${b.y - 40} ${b.w + 80} ${b.h + 80}`}>
					<defs>
						<marker id="{id}-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path d="M0,0 L8,4 L0,8 z" class="head" /></marker>
						<marker id="{id}-arrow-on" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path d="M0,0 L8,4 L0,8 z" class="head on" /></marker>
					</defs>
					{#each L.bands as band (band.module)}
						<g class="band">
							{#if !crossed.has(band.module)}<rect x={band.box.x} y={band.box.y} width={band.box.w} height={band.box.h} />{/if}
							{#if look !== 'picked'}<text x={band.box.x + 12} y={band.box.y + 22}>{band.module}</text>{/if}
						</g>
					{/each}
					{#each edges as e (e.key)}
						{@const hot = hotEdge(e.from, e.to)}
						<path class="edge" class:hot d={e.d} marker-end={hot ? `url(#${id}-arrow-on)` : `url(#${id}-arrow)`} />
					{/each}
				</svg>

				{#each UNITS as u (u.id)}
					{@const p = pos(u.id)}
					<div
						class="unit {u.status}"
						class:hover={u.id === hover}
						class:lit={hover !== null && lit.has(u.id)}
						style:left={`${p.x - NODE_W / 2}px`}
						style:top={`${p.y - NODE_H / 2}px`}
						style:width={`${NODE_W}px`}
						style:height={`${NODE_H}px`}
					>
						<div class="body">
							{#if look === 'picked'}
								<span class="pk-chip" style:--tone={u.status === 'ready' ? 'var(--dx-accent-ink)' : 'var(--dx-ink-2)'}>
									<i class="pk-dot" style:--tone={u.status === 'ready' ? 'var(--dx-accent)' : 'var(--dx-ink-3)'}></i>{u.status === 'ready' ? 'Ready' : 'Locked'}
								</span>
							{:else}
								<span class="status dx-label">
									{#if u.status === 'locked'}<Lock size={11} aria-hidden="true" />{/if}
									{u.status === 'ready' ? 'Ready' : 'Locked'}
								</span>
							{/if}
							<span class="title">{u.title}</span>
						</div>
						{#if u.id === hover}<span class="cursor"><MousePointer size={22} /></span>{/if}
					</div>
				{/each}
			</div>
		{/if}

		{#if look === 'picked'}
			<!-- a module's pill rides the top of the view while its group is in view but its top has scrolled away -->
			{#each L.bands as band (band.module)}
				{@const x = band.box.x * view.k + view.tx + 10}
				{@const y = Math.max(10, band.box.y * view.k + view.ty - 13)}
				{#if band.box.x < win.x + win.w && band.box.x + band.box.w > win.x && band.box.y < win.y + win.h && band.box.y + band.box.h > win.y + 60}
					<span class="module" style:left={`${Math.max(10, x)}px`} style:top={`${y}px`}><b>{num(band.module)}</b>{band.module}</span>
				{/if}
			{/each}
		{/if}

		{#if look !== 'today'}
			{#if off.up}<span class="hint up"><ArrowUp size={14} />{off.up} more above</span>{/if}
			{#if off.right}<span class="hint right"><span>{off.right} more units</span><ArrowRight size={14} /></span>{/if}
			{#if off.down}<span class="hint down"><ArrowDown size={14} />{off.down} more below</span>{/if}
			<div class="mini">
				<MiniMap {win} hot={hover ? new Set([hover, ...lit]) : undefined} />
			</div>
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
			<span><kbd>shift</kbd> drag to link · drag to pin</span>
		</p>
	</div>

	<div class="corner">
		<Button variant="quiet">{#snippet icon()}<Plus />{/snippet}Add unit</Button>
	</div>
</section>

<style>
	/* routes/c/[id]/(shell)/+page.svelte's .stage around MapView (map/MapView.svelte styles, static) */
	.stage {
		position: absolute;
		inset: 0;
		overflow: hidden;
		background: oklch(0.1 var(--dx-c) var(--dx-h) / 0.88);
		/* edges and bands: today's alphas; A and D double them */
		--edge: var(--dx-line-3);
		--band-line: var(--dx-line);
		--band-fill: oklch(0.9 calc(var(--dx-c) * 2) var(--dx-h) / 0.025);
		--band-ink: var(--dx-ink-3);
	}
	.stage:not(.today) {
		--edge: oklch(0.9 calc(var(--dx-c) * 2) var(--dx-h) / 0.64);
		--band-line: var(--dx-line-2);
		--band-fill: oklch(0.9 calc(var(--dx-c) * 2) var(--dx-h) / 0.05);
		--band-ink: var(--dx-ink-2);
	}
	.map {
		position: absolute;
		inset: 0;
		overflow: hidden;
		user-select: none;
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
		fill: var(--band-fill);
		stroke: var(--band-line);
		stroke-dasharray: 2 4;
	}
	.band text {
		font-family: var(--dx-mono);
		font-size: 13px;
		fill: var(--band-ink);
	}
	.edge {
		fill: none;
		stroke: var(--edge);
		stroke-width: 1.25;
	}
	.edge.hot {
		stroke: var(--dx-accent-ink);
		stroke-width: 2;
	}
	.head {
		fill: var(--edge);
	}
	.head.on {
		fill: var(--dx-accent-ink);
	}
	.unit {
		position: absolute;
		isolation: isolate;
		overflow: hidden;
		background: var(--dx-pane-solid);
		border: 1px solid var(--dx-line-2);
	}
	.unit.ready {
		border-color: var(--dx-accent);
	}
	.today .unit.locked {
		opacity: 0.5;
		background: var(--dx-sunk);
	}
	.stage:not(.today) .unit.locked {
		border: 1px dashed var(--dx-line-3);
	}
	.stage:not(.today) .locked .status {
		color: var(--dx-ink-2);
	}
	.body {
		display: grid;
		gap: 4px;
		padding: 10px 12px;
	}
	.status {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		font-size: 13px;
	}
	.title {
		font-size: 15.5px;
		line-height: 1.3;
		font-weight: 550;
		color: var(--dx-ink);
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
		text-shadow: 0 1px 2px oklch(0 0 0 / 0.7);
	}

	/* D: the round-1 look */
	.picked {
		--pk-ui: 'Inter Variable', system-ui, sans-serif;
		font-family: var(--pk-ui);
	}
	.picked .body {
		gap: 8px;
		padding: 12px 14px;
		justify-items: start;
	}
	.picked .title {
		font: 600 15px / 1.3 var(--pk-ui);
		letter-spacing: -0.005em;
		text-shadow: none;
	}
	.module {
		position: absolute;
		display: inline-flex;
		align-items: center;
		gap: 8px;
		padding: 4px 12px 4px 5px;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		background: var(--dx-pane-2);
		color: var(--dx-ink);
		font: 600 13.5px / 1.2 var(--pk-ui);
		white-space: nowrap;
	}
	.module b {
		display: inline-grid;
		place-items: center;
		inline-size: 18px;
		block-size: 18px;
		border-radius: 999px;
		background: var(--dx-line-2);
		color: var(--dx-ink-2);
		font: 600 11.5px / 1 var(--pk-ui);
	}
	.unit.hover {
		overflow: visible;
		border-color: var(--dx-ink);
		box-shadow: 0 0 0 1px var(--dx-ink);
	}
	.stage:not(.today) .unit.lit {
		border: 1px solid var(--dx-accent-ink);
		background: color-mix(in oklch, var(--dx-accent) 22%, var(--dx-pane-solid));
		box-shadow: 0 0 0 1px color-mix(in oklch, var(--dx-accent-ink) 50%, transparent);
	}
	.cursor {
		position: absolute;
		inset-inline-start: 166px;
		inset-block-start: 70px;
		color: var(--dx-ink);
		filter: drop-shadow(0 2px 3px oklch(0 0 0 / 0.8));
	}
	.cursor :global(svg) {
		fill: var(--dx-ground);
	}

	/* A, D: what is out of view */
	.hint {
		position: absolute;
		z-index: 2;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 5px 10px;
		background: var(--dx-pane-2);
		border: 1px solid var(--dx-line-2);
		color: var(--dx-ink-2);
		font-size: 13px;
		white-space: nowrap;
	}
	.picked .hint {
		border-radius: 999px;
		font: 500 13px / 1.2 var(--pk-ui);
	}
	.picked .legend {
		font: 500 12px / 1.3 var(--pk-ui);
	}
	.picked .sw {
		border-radius: 999px;
	}
	.hint.up {
		inset-block-start: 12px;
		inset-inline-start: 50%;
		translate: -50% 0;
	}
	.hint.down {
		inset-block-end: 48px;
		inset-inline-start: 50%;
		translate: -50% 0;
	}
	.hint.right {
		inset-block-start: 50%;
		inset-inline-end: 12px;
		translate: 0 -50%;
	}
	.map:has(.hint.right)::after {
		content: '';
		position: absolute;
		inset-block: 0;
		inset-inline-end: 0;
		inline-size: 140px;
		background: linear-gradient(to right, transparent, oklch(0.1 var(--dx-c) var(--dx-h) / 0.85));
		pointer-events: none;
	}
	.map:has(.hint.down)::before {
		content: '';
		position: absolute;
		z-index: 1;
		inset-inline: 0;
		inset-block-end: 0;
		block-size: 110px;
		background: linear-gradient(to bottom, transparent, oklch(0.1 var(--dx-c) var(--dx-h) / 0.9));
		pointer-events: none;
	}
	.mini {
		position: absolute;
		z-index: 2;
		inset-block-end: 54px;
		inset-inline-end: 10px;
	}

	.tools {
		position: absolute;
		z-index: 2;
		inset-block-end: 10px;
		inset-inline-end: 10px;
		display: flex;
		padding: 2px;
	}
	.legend {
		position: absolute;
		z-index: 2;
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
