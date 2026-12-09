<script lang="ts">
	import { COURSE, type UnitStatus } from './data.ts';
	import { NODE_H, NODE_W, bands, edgePath, edges, unitBounds as b, units } from './mapGeometry.ts';

	/**
	 * The Map screen in Rika's look: a 32px title and a quiet count line, then the unit graph on CRAM's geometry as
	 * flat 12px-corner panels with a status chip, hairline edges and module names as sentence-case labels. The graph
	 * scales to fit the room it has. Place inside a `.rk` root.
	 */
	const STATUS: Record<UnitStatus, { word: string; tone: string }> = {
		mastered: { word: 'Mastered', tone: 'var(--rk-tile-3)' },
		learning: { word: 'Learning', tone: 'var(--rk-tile-2)' },
		due: { word: 'Due', tone: 'var(--rk-tile-5)' },
		new: { word: 'New', tone: 'var(--rk-mute)' },
		locked: { word: 'Locked', tone: 'var(--rk-dim)' }
	};

	let vw = $state(0);
	let vh = $state(0);
	const k = $derived(Math.min(1, vw / b.w, vh / b.h));
</script>

<section class="rk-map" aria-label="Map">
	<header>
		<h1 class="rk-h1">Map</h1>
		<p class="rk-mute">{COURSE.units} units · {COURSE.mastered} mastered · {COURSE.due} due</p>
	</header>
	<div class="room" bind:clientWidth={vw} bind:clientHeight={vh}>
		{#if vw && vh}
			<div class="world" style:transform={`translate(${(vw - b.w * k) / 2 - b.x * k}px, ${(vh - b.h * k) / 2 - b.y * k}px) scale(${k})`}>
				<svg class="lines" style:left={`${b.x}px`} style:top={`${b.y}px`} width={b.w} height={b.h} viewBox={`${b.x} ${b.y} ${b.w} ${b.h}`}>
					{#each bands as band (band.module)}
						<text x={band.box.x + 14} y={band.box.y + 22}>{band.module}</text>
					{/each}
					{#each edges as e (e.key)}
						<path d={edgePath(e.a, e.b)} />
					{/each}
				</svg>
				{#each [...units.values()] as u (u.id)}
					{@const s = STATUS[u.status]}
					<div class="node {u.status}" style:left={`${u.x - NODE_W / 2}px`} style:top={`${u.y - NODE_H / 2}px`} style:width={`${NODE_W}px`} style:height={`${NODE_H}px`}>
						<span class="rk-chip" style:--tone={s.tone}><span class="rk-dot"></span>{s.word}</span>
						<span class="title">{u.title}</span>
					</div>
				{/each}
			</div>
		{/if}
	</div>
</section>

<style>
	.rk-map {
		display: flex;
		flex-direction: column;
		gap: 22px;
		block-size: 100%;
		min-block-size: 0;
	}
	header {
		display: grid;
		gap: 6px;
	}
	header p {
		margin: 0;
		font-size: 15px;
	}
	.room {
		position: relative;
		flex: 1;
		min-block-size: 0;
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
	.lines path {
		fill: none;
		stroke: var(--rk-line);
		stroke-width: 1;
	}
	.lines text {
		fill: var(--rk-dim);
		font: 600 13.5px var(--rk-font-ui);
	}
	.node {
		position: absolute;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 10px;
		padding: 14px 16px;
		background: var(--rk-panel);
		border: 1px solid var(--rk-border);
		border-radius: 12px;
		backdrop-filter: var(--rk-blur);
		box-shadow: var(--rk-lit);
	}
	.node.locked {
		opacity: 0.55;
	}
	.title {
		font: 500 15px / 1.3 var(--rk-font-ui);
		color: var(--rk-ink);
	}
</style>
