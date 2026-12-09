<script lang="ts">
	import Maximize from '@lucide/svelte/icons/maximize';
	import ZoomIn from '@lucide/svelte/icons/zoom-in';
	import ZoomOut from '@lucide/svelte/icons/zoom-out';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import { NODE_H, NODE_W, asking, bands, edgePath, edges, units, world, type Prime } from './ask.ts';

	/**
	 * The map while finding what you know, static: MapView in priming mode (units coloured by what the answers say so
	 * far, the unit being asked about ringed with "Asking now", inferred levels dashed, the priming legend), framed at
	 * MapView's 0.85 around the asked unit. Fills its positioned parent.
	 */
	const WORD: Record<Prime, string> = { known: 'Known', partial: 'Some of it', new: 'New', unknown: 'Not yet', asking: 'Asking now' };

	let vw = $state(0);
	let vh = $state(0);
	const k = 0.85;
	const view = $derived({
		tx: Math.max(vw - 32 - world.w * k, Math.min(32, vw * 0.8 - asking.x * k, vw - 24 - (asking.x + NODE_W / 2) * k)),
		ty: (vh - world.h * k) / 2
	});
</script>

<div class="map" bind:clientWidth={vw} bind:clientHeight={vh}>
	{#if vw && vh}
		<div class="world" style:transform={`translate(${view.tx}px, ${view.ty}px) scale(${k})`}>
			<svg class="lines" width={world.w} height={world.h} viewBox={`0 0 ${world.w} ${world.h}`}>
				<defs>
					<marker id="ask-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path d="M0,0 L8,4 L0,8 z" class="head" /></marker>
				</defs>
				{#each bands as b (b.module)}
					<g class="band">
						{#if !b.overlaps}<rect x={b.box.x} y={b.box.y} width={b.box.w} height={b.box.h} />{/if}
						<text x={b.box.x + 12} y={b.box.y + 22}>{b.module}</text>
					</g>
				{/each}
				{#each edges as e (e.key)}
					<path class="edge" d={edgePath(e.a, e.b)} marker-end="url(#ask-arrow)" />
				{/each}
			</svg>

			{#each units as u (u.id)}
				<div
					class="unit prime {u.prime}"
					class:inferred={u.inferred}
					style:left={`${u.x - NODE_W / 2}px`}
					style:top={`${u.y - NODE_H / 2}px`}
					style:width={`${NODE_W}px`}
					style:height={`${NODE_H}px`}
				>
					{#if u.prime === 'known' || u.prime === 'partial'}
						<div class="level" style:block-size={u.prime === 'known' ? '100%' : '50%'}>
							<DitherFill ramp="up" from={0.06} to={0.62} cell={3} colors={[u.prime === 'known' ? ink.accent : ink.a3]} opacity={u.inferred ? 0.26 : 0.42} />
						</div>
					{/if}
					<div class="body">
						<span class="status dx-label">
							{#if u.prime === 'asking'}<Loader kind="pulse" size={11} label="Asking about this unit now" />{/if}
							{WORD[u.prime]}{u.inferred ? ' (inferred)' : ''}
						</span>
						<span class="title">{u.title}</span>
					</div>
				</div>
			{/each}
		</div>
	{/if}

	<div class="tools dx-pane">
		<span class="dx-icon"><ZoomIn /></span>
		<span class="dx-icon"><ZoomOut /></span>
		<span class="dx-icon"><Maximize /></span>
	</div>

	<p class="legend dx-label">
		<span><i class="sw p-known"></i>known</span>
		<span><i class="sw p-partial"></i>some of it</span>
		<span><i class="sw p-new"></i>new</span>
		<span><i class="sw p-asking"></i>asking now</span>
		<span><i class="sw p-unknown"></i>not yet</span>
		<span><i class="sw p-inferred"></i>inferred</span>
		<span>click a unit to change it</span>
	</p>
</div>

<style>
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
		fill: oklch(0.9 calc(var(--dx-c) * 2) var(--dx-h) / 0.025);
		stroke: var(--dx-line);
		stroke-dasharray: 2 4;
	}
	.band text {
		font-family: var(--dx-mono);
		font-size: 13px;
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
	.unit.known {
		border-color: var(--dx-accent);
	}
	.unit.partial {
		border-color: var(--dx-a3);
	}
	.unit.new {
		border-color: var(--dx-ink-3);
	}
	.unit.unknown {
		border-color: var(--dx-line-2);
		background: var(--dx-sunk);
	}
	.unit.unknown .title {
		color: var(--dx-ink-2);
	}
	.unit.asking {
		border-color: var(--dx-ink);
		outline: 1px solid var(--dx-ink);
		outline-offset: 4px;
		z-index: 1;
	}
	.unit.inferred {
		border-style: dashed;
	}
	.level {
		position: absolute;
		inset-inline: 0;
		inset-block-end: 0;
		z-index: -1;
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
	.known .status {
		color: var(--dx-accent-ink);
	}
	.partial .status {
		color: var(--dx-a3);
	}
	.new .status,
	.asking .status {
		color: var(--dx-ink-2);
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
		inset-inline-end: 120px;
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
	.sw.p-known {
		background: var(--dx-accent);
		border-color: var(--dx-accent);
	}
	.sw.p-partial {
		border-color: var(--dx-a3);
		background: linear-gradient(to top, var(--dx-a3) 50%, transparent 50%);
	}
	.sw.p-new {
		border-color: var(--dx-ink-2);
	}
	.sw.p-asking {
		border-color: var(--dx-ink);
		outline: 1px solid var(--dx-ink);
		outline-offset: 1px;
	}
	.sw.p-unknown {
		border-color: var(--dx-line-2);
		background: var(--dx-sunk);
	}
	.sw.p-inferred {
		border: 1px dashed var(--dx-ink-2);
	}
</style>
