<script lang="ts">
	import Flag from '@lucide/svelte/icons/flag';
	import { EXAM, TODAY_D, md, plan, type PlanState, type Step } from './data.ts';

	/** The plan as a winding road of stops (one per step), done stops filled, you on today's, three rows then "more". */
	let { mode = 'behind', rows = 3, per = 8 }: { mode?: PlanState; rows?: number; per?: number } = $props();
	const p = $derived(plan(mode));
	type Stop = Step & { done: boolean; today: boolean; x: number; y: number };
	const stops = $derived.by(() => {
		const all = p.days.filter((d) => !d.missed).flatMap((d) => d.steps.filter((s) => s.kind !== 'practice').map((s) => ({ ...s, done: d.past, today: d.d === TODAY_D })));
		return all.slice(0, rows * per).map((s, i): Stop => {
			const r = Math.floor(i / per);
			const c = i % per;
			const col = r % 2 ? per - 1 - c : c;
			return { ...s, x: 6 + (col * 88) / (per - 1), y: 12 + (r * 76) / Math.max(1, rows - 1) };
		});
	});
	const rest = $derived(p.days.filter((d) => !d.missed).flatMap((d) => d.steps.filter((s) => s.kind !== 'practice')).length - stops.length);
	const you = $derived(stops.findIndex((s) => s.today));
</script>

<div class="road">
	<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
		<polyline class="ahead" points={stops.map((s) => `${s.x},${s.y}`).join(' ')} />
		<polyline class="done" points={stops.slice(0, you + 1).map((s) => `${s.x},${s.y}`).join(' ')} />
	</svg>
	{#each stops as s, i (i)}
		<div class="stop" class:you={i === you} style:inset-inline-start={`${s.x}%`} style:inset-block-start={`${s.y}%`}>
			{#if s.kind === 'check'}
				<span class="node flag"><Flag size={16} /></span>
			{:else}
				<span class="node dz" class:solid={s.done} class:new={!s.done && !s.today}></span>
			{/if}
			{#if i === you}<span class="lbl me">you</span>{/if}
			<span class="name">{s.kind === 'check' ? `Checkpoint: ${s.name}` : s.name}</span>
			{#if s.tag}<span class="tag acc">{s.tag === 'rolled' ? 'from Tue' : 'done early'}</span>{/if}
		</div>
	{/each}
	<span class="more mono">+{rest} more · done {md(p.end)} · exam {md(EXAM)}</span>
</div>

<style>
	.road {
		position: relative;
		block-size: 100%;
		min-block-size: 0;
	}
	svg {
		position: absolute;
		inset: 0;
		inline-size: 100%;
		block-size: 100%;
	}
	polyline {
		fill: none;
		stroke-width: 2;
		vector-effect: non-scaling-stroke;
		stroke-linejoin: round;
	}
	.ahead {
		stroke: var(--dx-line-3);
		stroke-dasharray: 4 5;
	}
	.done {
		stroke: var(--dx-accent);
		stroke-width: 3;
	}
	.stop {
		position: absolute;
		display: grid;
		justify-items: center;
		gap: 4px;
		inline-size: 120px;
		transform: translate(-50%, -14px);
		text-align: center;
	}
	.node {
		inline-size: 28px;
		block-size: 28px;
		background-color: var(--dx-accent);
	}
	.node.new {
		background: var(--dx-ground);
		box-shadow: inset 0 0 0 1px var(--dx-line-3);
	}
	.flag {
		display: grid;
		place-items: center;
		background: var(--dx-ground);
		border: 1px solid var(--dx-line-3);
		color: var(--dx-ink-2);
	}
	.you .node {
		outline: 2px solid var(--dx-ink);
		outline-offset: 3px;
	}
	.me {
		position: absolute;
		inset-block-start: -22px;
		color: var(--dx-ink);
	}
	.name {
		font-size: 12px;
		line-height: 1.25;
		color: var(--dx-ink-2);
	}
	.you .name {
		color: var(--dx-ink);
		font-weight: 600;
	}
	.more {
		position: absolute;
		inset-inline-end: 0;
		inset-block-end: 0;
		font-size: 12px;
		color: var(--dx-ink-3);
	}
</style>
