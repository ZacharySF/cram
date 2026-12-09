<script lang="ts" module>
	import type { AgentInfo, Thinking } from '#lib/api/bindings.ts';

	export const THINKING: Thinking[] = ['normal', 'more', 'high', 'max'];
	export const THINKING_LABEL: Record<Thinking, string> = { normal: 'Normal', more: 'More', high: 'High', max: 'Max' };

	/** Whether omp can make `model` think harder ('' = omp's default model, which it decides). */
	export function canThink(agent: AgentInfo | null | undefined, model: string): boolean {
		return !agent || !model || !agent.noThinking.includes(model);
	}
</script>

<script lang="ts">
	import Slider from '#lib/dx/Slider.svelte';

	/** How hard the agent thinks: Normal — More — High — Max. Disabled, with why, when the model can't. */
	let {
		value = $bindable(),
		model,
		agent,
		hint = 'Max is slower and uses more of your plan.'
	}: { value?: Thinking; model: string; agent: AgentInfo | null | undefined; hint?: string } = $props();

	const able = $derived(canThink(agent, model));
	let i = $state(0);
	$effect.pre(() => {
		i = Math.max(0, THINKING.indexOf(value ?? 'normal'));
	});
</script>

<div class="thinking" class:off={!able}>
	<span class="dx-label">Thinking</span>
	{#if able}
		<Slider
			bind:value={i}
			min={0}
			max={3}
			label="Thinking"
			format={(v) => THINKING_LABEL[THINKING[v] ?? 'normal']}
			onchange={(v) => (value = THINKING[v] ?? 'normal')}
		/>
		<div class="stops" aria-hidden="true">
			{#each THINKING as t, n (t)}<span class:on={t === (value ?? 'normal')} style:--at={n / 3} style:--pull={n === 0 ? 0.3 : n === 3 ? 1.7 : 1}>{THINKING_LABEL[t]}</span>{/each}
		</div>
		<span class="dx-hint">{hint}</span>
	{:else}
		<span class="dx-hint">{model} can’t think harder, so it always thinks at its normal level.</span>
	{/if}
</div>

<style>
	.thinking {
		display: grid;
		gap: 4px;
		min-inline-size: 0;
		max-inline-size: 520px;
	}
	.stops {
		position: relative;
		block-size: 16px;
		margin-inline-end: 56px;
		font-size: 12px;
		color: var(--dx-ink-3);
	}
	/* under each knob stop: the knob's centre runs from 8px to 100% − 8px */
	.stops span {
		position: absolute;
		inset-inline-start: calc(8px + (100% - 16px) * var(--at));
		transform: translateX(calc(-50% * var(--pull)));
		white-space: nowrap;
	}
	.stops .on {
		color: var(--dx-ink);
		font-weight: 600;
	}
</style>
