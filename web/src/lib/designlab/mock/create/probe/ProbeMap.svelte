<script lang="ts">
	import type { Snippet } from 'svelte';
	import Check from '@lucide/svelte/icons/check';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import { EDGES, UNITS } from '../../data.ts';
	import { MARK_WORD, type Mark } from './probe.ts';

	/**
	 * The unit map in the picked look, as the probe lights it: UNITS on their col/row grid with today's square
	 * hairline nodes; a mark fills a node with CRAM's dither (mastered full accent, shaky half a3), the unit being
	 * asked about carries an accent ring, unasked units stay dotted. `flash` rings a unit that just lit; `pop` draws
	 * beside the `popAt` unit (D's check question). Fixed size per `size`, centred in its positioned parent.
	 */
	let {
		marks,
		size = 'md',
		idle = MARK_WORD.idle,
		flash,
		popAt,
		pop
	}: {
		marks: Record<string, Mark>;
		size?: 'sm' | 'md' | 'lg';
		idle?: string;
		flash?: string;
		popAt?: string;
		pop?: Snippet;
	} = $props();

	const SIZES = {
		sm: { w: 112, h: 50, gx: 28, gy: 18, title: 11.5, word: 0 },
		md: { w: 132, h: 86, gx: 30, gy: 30, title: 13.5, word: 11.5 },
		lg: { w: 212, h: 100, gx: 66, gy: 56, title: 16.5, word: 13 }
	} as const;
	const s = $derived(SIZES[size]);
	const cols = Math.max(...UNITS.map((u) => u.col)) + 1;
	const rows = Math.max(...UNITS.map((u) => u.row)) + 1;
	const W = $derived(cols * s.w + (cols - 1) * s.gx);
	const H = $derived(rows * s.h + (rows - 1) * s.gy);
	const at = (id: string) => {
		const u = UNITS.find((x) => x.id === id)!;
		return { x: u.col * (s.w + s.gx), y: u.row * (s.h + s.gy) };
	};
	const path = (a: string, b: string) => {
		const p = at(a);
		const q = at(b);
		const x1 = p.x + s.w;
		const y1 = p.y + s.h / 2;
		const x2 = q.x - 4;
		const y2 = q.y + s.h / 2;
		const mx = (x1 + x2) / 2;
		return `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`;
	};
	const LEVEL: Partial<Record<Mark, number>> = { mastered: 0.92, shaky: 0.5 };
</script>

<div class="probe-map {size}" style:--t={`${s.title}px`} style:--wd={`${s.word}px`}>
	<div class="world" style:width={`${W}px`} style:height={`${H}px`}>
		<svg class="lines" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
			{#each EDGES as [a, b] (a + b)}
				<path class="edge" class:lit={marks[a] === 'mastered'} d={path(a, b)} />
			{/each}
		</svg>
		{#each UNITS as u (u.id)}
			{@const p = at(u.id)}
			{@const m = marks[u.id]}
			{@const level = m ? LEVEL[m] : undefined}
			<div class="unit {m ?? 'idle'}" class:flash={flash === u.id} style:left={`${p.x}px`} style:top={`${p.y}px`} style:width={`${s.w}px`} style:height={`${s.h}px`}>
				{#if level}
					<div class="level" style:block-size={`${level * 100}%`}>
						<DitherFill ramp="up" from={0.06} to={0.5} cell={3} colors={[m === 'shaky' ? ink.a3 : ink.accent]} opacity={0.36} />
					</div>
				{/if}
				<div class="body">
					{#if s.word}
						<span class="word"><i class="pip"></i>{#if m === 'mastered'}<Check size={12} aria-hidden="true" />{/if}{m ? MARK_WORD[m] : idle}</span>
					{/if}
					<span class="title">{u.title}</span>
				</div>
			</div>
		{/each}
		{#if pop && popAt}
			{@const p = at(popAt)}
			<div class="pop" style:left={`${p.x + s.w + 18}px`} style:top={`${p.y - 26}px`}>
				<i class="nib" aria-hidden="true"></i>
				{@render pop()}
			</div>
		{/if}
	</div>
</div>

<style>
	.probe-map {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		pointer-events: none;
	}
	.world {
		position: relative;
	}
	.lines {
		position: absolute;
		inset: 0;
		overflow: visible;
	}
	.edge {
		fill: none;
		stroke: var(--dx-line-3);
		stroke-width: 1.25;
	}
	.edge.lit {
		stroke: color-mix(in oklch, var(--dx-accent) 70%, var(--dx-line-3));
	}
	.unit {
		position: absolute;
		isolation: isolate;
		overflow: hidden;
		background: var(--dx-pane-solid);
		border: 1px solid var(--dx-line-2);
	}
	.unit.idle {
		background: color-mix(in oklch, var(--dx-pane-solid) 70%, transparent);
		border-style: dashed;
		border-color: var(--dx-line-3);
	}
	.unit.mastered {
		border-color: var(--dx-accent);
	}
	.unit.shaky {
		border-color: color-mix(in oklch, var(--dx-a3) 70%, transparent);
	}
	.unit.new {
		border-color: var(--dx-accent-ink);
	}
	.unit.asking {
		border: 2px solid var(--dx-ink);
		box-shadow: 0 0 0 4px color-mix(in oklch, var(--dx-ink) 16%, transparent);
		overflow: visible;
	}
	.unit.flash {
		box-shadow:
			0 0 0 4px color-mix(in oklch, var(--dx-accent) 40%, transparent),
			0 0 28px 6px color-mix(in oklch, var(--dx-accent) 30%, transparent);
	}
	.level {
		position: absolute;
		inset-inline: 0;
		inset-block-end: 0;
		z-index: -1;
		overflow: hidden;
	}
	.body {
		display: grid;
		align-content: start;
		gap: 5px;
		padding: 10px 12px;
	}
	.sm .body {
		padding: 7px 9px;
	}
	.word {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font: 600 var(--wd) / 1.2 var(--pk-ui);
		color: var(--dx-ink-3);
		white-space: nowrap;
	}
	.mastered .word {
		color: var(--dx-ink);
		text-shadow: 0 1px 2px oklch(0 0 0 / 0.8);
	}
	.mastered .word :global(svg) {
		color: var(--dx-accent-ink);
		stroke-width: 3;
	}
	.shaky .word {
		color: var(--dx-a3);
	}
	.asking .word {
		color: var(--dx-ink);
	}
	.pip {
		inline-size: 8px;
		block-size: 8px;
		border-radius: 999px;
		border: 1px dotted var(--dx-ink-3);
		flex: none;
	}
	.mastered .pip {
		display: none;
	}
	.shaky .pip {
		border: 1px solid var(--dx-a3);
		background: linear-gradient(90deg, var(--dx-a3) 50%, transparent 50%);
	}
	.new .pip {
		border: 1.5px solid var(--dx-accent-ink);
	}
	.asking .pip {
		border: 2px solid var(--dx-ink);
	}
	.title {
		font: 550 var(--t) / 1.3 var(--pk-ui);
		color: var(--dx-ink);
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
		text-shadow: 0 1px 2px oklch(0 0 0 / 0.7);
	}
	.sm .title {
		-webkit-line-clamp: 2;
		line-clamp: 2;
	}
	.idle .title {
		color: var(--dx-ink-2);
	}
	.pop {
		position: absolute;
		z-index: 2;
	}
	.nib {
		position: absolute;
		inset-inline-start: -7px;
		inset-block-start: 62px;
		inline-size: 12px;
		block-size: 12px;
		background: var(--dx-pane-2);
		border-inline-start: 1px solid var(--dx-line-2);
		border-block-end: 1px solid var(--dx-line-2);
		transform: rotate(45deg);
		z-index: 1;
	}
</style>
