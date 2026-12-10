<script lang="ts" module>
	import type { AgentInfo, Effort } from '#lib/api/bindings.ts';

	export const EFFORTS: Effort[] = ['normal', 'more', 'max'];
	export const EFFORT_LABEL: Record<Effort, string> = { normal: 'Normal', more: 'More', max: 'Max' };

	/** Whether omp can make `model` put in more effort ('' = omp's default model, which it decides). */
	export function canThink(agent: AgentInfo | null | undefined, model: string): boolean {
		return !agent || !model || !agent.noThinking.includes(model);
	}
</script>

<script lang="ts">
	import Slider from '#lib/dx/Slider.svelte';

	/**
	 * How much effort the agent puts in: Normal (omp's own level) — More — Max. Each step thinks longer than the one
	 * before. Disabled, with why, when the model can't.
	 */
	let {
		value = $bindable(),
		model,
		agent,
		hint = 'More effort is slower and uses more of your plan.'
	}: { value?: Effort; model: string; agent: AgentInfo | null | undefined; hint?: string } = $props();

	const able = $derived(canThink(agent, model));
	let i = $state(0);
	$effect.pre(() => {
		i = Math.max(0, EFFORTS.indexOf(value ?? 'normal'));
	});
</script>

<div class="effort" class:off={!able}>
	<span class="dx-label">Effort</span>
	{#if able}
		<Slider
			bind:value={i}
			min={0}
			max={2}
			label="Effort"
			format={(v) => EFFORT_LABEL[EFFORTS[v] ?? 'normal']}
			onchange={(v) => (value = EFFORTS[v] ?? 'normal')}
		/>
		<div class="stops" aria-hidden="true">
			{#each EFFORTS as e, n (e)}<span class:on={e === (value ?? 'normal')} style:--at={n / 2} style:--pull={n === 0 ? 0 : n === 2 ? 2 : 1}>{EFFORT_LABEL[e]}</span>{/each}
		</div>
		<span class="dx-hint">{hint}</span>
	{:else}
		<span class="dx-hint">{model} always works at its normal level.</span>
	{/if}
</div>

<style>
	.effort {
		display: grid;
		gap: 4px;
		min-inline-size: 0;
		max-inline-size: 520px;
	}
	.stops {
		position: relative;
		block-size: 16px;
		margin-inline-end: 56px;
		font-family: var(--dx-mono);
		font-size: 11px;
		color: var(--dx-ink-3);
	}
	/* under each knob stop: the knob's centre runs from 6px to 100% − 6px */
	.stops span {
		position: absolute;
		inset-inline-start: calc(6px + (100% - 12px) * var(--at));
		transform: translateX(calc(-50% * var(--pull)));
		white-space: nowrap;
	}
	.stops .on {
		color: var(--dx-ink);
	}
</style>
