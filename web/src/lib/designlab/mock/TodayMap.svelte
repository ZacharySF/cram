<script lang="ts">
	import Lock from '@lucide/svelte/icons/lock';
	import Maximize from '@lucide/svelte/icons/maximize';
	import Plus from '@lucide/svelte/icons/plus';
	import ZoomIn from '@lucide/svelte/icons/zoom-in';
	import ZoomOut from '@lucide/svelte/icons/zoom-out';
	import Button from '#lib/dx/Button.svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import { CHATS, type UnitStatus } from './data.ts';
	import { CHAT_R, NODE_H, NODE_W, bands, bounds, chatDots, edgePath, edges, units } from './mapGeometry.ts';

	/**
	 * CRAM's Map screen today, static: the `.stage` pane of routes/c/[id]/(shell)/+page.svelte around MapView's
	 * nodes, bands, edges, chat dots, legend and zoom tools, framed by MapView's own fit rule. Fills its positioned
	 * parent. Mock statuses map to CRAM's: due → fading with cards due, new → ready.
	 */
	const CRAM: Record<UnitStatus, { status: 'mastered' | 'learning' | 'fading' | 'ready' | 'locked'; word: string; mastery: number; due: boolean }> = {
		mastered: { status: 'mastered', word: 'Mastered', mastery: 0.92, due: false },
		learning: { status: 'learning', word: 'Learning', mastery: 0.45, due: false },
		due: { status: 'fading', word: 'Fading', mastery: 0.62, due: true },
		new: { status: 'ready', word: 'Ready', mastery: 0, due: false },
		locked: { status: 'locked', word: 'Locked', mastery: 0, due: false }
	};
	const active = CHATS.find((c) => c.active)?.id;

	let vw = $state(0);
	let vh = $state(0);
	// MapView's fit(): the whole map when it reads at ≥ 0.85, else the learning unit at 0.85, left of centre
	const view = $derived.by(() => {
		const b = bounds;
		const pad = 32;
		const whole = Math.min(1.15, Math.min((vw - pad * 2) / b.w, (vh - pad * 2) / b.h));
		if (whole >= 0.85) return { k: whole, tx: (vw - b.w * whole) / 2 - b.x * whole, ty: (vh - b.h * whole) / 2 - b.y * whole };
		const k = 0.85;
		const p = [...units.values()].find((u) => u.status === 'learning')!;
		const tx = Math.min(pad - b.x * k, Math.max(vw - pad - (b.x + b.w) * k, 64 - (p.x - NODE_W / 2) * k));
		const minTy = vh - pad - (b.y + b.h) * k;
		const maxTy = pad - b.y * k;
		const ty = minTy > maxTy ? (vh - b.h * k) / 2 - b.y * k : Math.min(maxTy, Math.max(minTy, vh / 2 - p.y * k));
		return { k, tx, ty };
	});
</script>

<section class="stage dx-pane" aria-label="Map">
	<div class="map" bind:clientWidth={vw} bind:clientHeight={vh}>
		{#if vw && vh}
			<div class="world" style:transform={`translate(${view.tx}px, ${view.ty}px) scale(${view.k})`}>
				<svg class="lines" style:left={`${bounds.x - 40}px`} style:top={`${bounds.y - 40}px`} width={bounds.w + 80} height={bounds.h + 80} viewBox={`${bounds.x - 40} ${bounds.y - 40} ${bounds.w + 80} ${bounds.h + 80}`}>
					<defs>
						<marker id="today-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path d="M0,0 L8,4 L0,8 z" class="head" /></marker>
					</defs>
					{#each bands as b (b.module)}
						<g class="band">
							{#if !b.overlaps}<rect x={b.box.x} y={b.box.y} width={b.box.w} height={b.box.h} />{/if}
							<text x={b.box.x + 12} y={b.box.y + 22}>{b.module}</text>
						</g>
					{/each}
					{#each edges as e (e.key)}
						<path class="edge" d={edgePath(e.a, e.b)} marker-end="url(#today-arrow)" />
					{/each}
					{#each chatDots as c (c.chat.id)}
						{#if c.tether}<line class="tether" x1={c.tether.x} y1={c.tether.y} x2={c.x} y2={c.y} />{/if}
					{/each}
				</svg>

				{#each [...units.values()] as u (u.id)}
					{@const s = CRAM[u.status]}
					<div class="unit {s.status}" style:left={`${u.x - NODE_W / 2}px`} style:top={`${u.y - NODE_H / 2}px`} style:width={`${NODE_W}px`} style:height={`${NODE_H}px`}>
						{#if s.mastery}
							<div class="level" style:block-size={`${Math.round(s.mastery * 100)}%`}>
								<DitherFill ramp="up" from={0.06} to={0.5} cell={3} colors={[s.status === 'fading' ? ink.a2 : s.status === 'learning' ? ink.a3 : ink.accent]} opacity={0.42} />
							</div>
						{/if}
						<div class="body">
							<span class="status dx-label">
								{#if s.status === 'locked'}<Lock size={11} aria-hidden="true" />{/if}
								{s.word}
							</span>
							<span class="title">{u.title}</span>
						</div>
						{#if s.due}<span class="due"></span>{/if}
					</div>
				{/each}

				{#each chatDots as c (c.chat.id)}
					<span class="chat" class:on={c.chat.id === active} style:left={`${c.x - CHAT_R}px`} style:top={`${c.y - CHAT_R}px`} title={`${c.chat.unit ? 'Tutor' : 'Guide'}: ${c.chat.title}`}></span>
				{/each}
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
	.tether {
		stroke: var(--dx-line-3);
		stroke-dasharray: 1 3;
		stroke-width: 1;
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
	.unit.locked {
		opacity: 0.5;
		background: var(--dx-sunk);
	}
	.unit.fading {
		border-color: color-mix(in oklch, var(--dx-a2) 60%, transparent);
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
	.mastered .status {
		color: var(--dx-accent-ink);
	}
	.fading .status {
		color: var(--dx-a2);
	}
	.learning .status {
		color: var(--dx-a3);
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
	.due {
		position: absolute;
		inset-block-start: 8px;
		inset-inline-end: 8px;
		inline-size: 7px;
		block-size: 7px;
		background: var(--dx-accent-ink);
	}
	.chat {
		position: absolute;
		inline-size: 14px;
		block-size: 14px;
		border-radius: 50%;
		border: 1px solid var(--dx-ink-3);
		background: var(--dx-pane-solid);
	}
	.chat.on {
		border-color: var(--dx-ink);
		background: var(--dx-ink-3);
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
