<script lang="ts" module>
	import type { AgentInfo, Effort } from '#lib/api/bindings.ts';

	export const EFFORTS: Effort[] = ['low', 'medium', 'normal', 'extraHigh', 'max'];
	export const EFFORT_LABEL: Record<Effort, string> = { low: 'Low', medium: 'Medium', normal: 'Normal', extraHigh: 'Extra high', max: 'Max' };
	/** What each step means, said once under the rail. */
	const EFFORT_ABOUT: Record<Effort, string> = {
		low: 'Quickest answers, light thinking.',
		medium: 'Thinks a little before it answers.',
		normal: 'omp’s usual depth. Right for most things.',
		extraHigh: 'Thinks longer before it answers or writes.',
		max: 'The longest thinking omp allows. Slowest.'
	};

	/** Whether omp can make `model` put in more effort ('' = omp's default model, which it decides). */
	export function canThink(agent: AgentInfo | null | undefined, model: string): boolean {
		return !agent || !model || !agent.noThinking.includes(model);
	}
</script>

<script lang="ts">
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';

	/**
	 * How much effort the agent puts in, as a stepped dithered rail: Low, Medium, Normal (omp's own level), Extra high,
	 * Max. The steps up to the pick fill with the accent dither, denser the higher they are, so each step reads as
	 * more. A radio group: arrow keys move it, a click picks. Disabled, with why, when the model can't think longer.
	 */
	let {
		value = $bindable(),
		model,
		agent,
		hint = 'More effort is slower and uses more of your plan.'
	}: { value?: Effort; model: string; agent: AgentInfo | null | undefined; hint?: string } = $props();

	const able = $derived(canThink(agent, model));
	const uid = $props.id();
	const at = $derived(Math.max(0, EFFORTS.indexOf(value ?? 'normal')));

	function key(e: KeyboardEvent) {
		const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0;
		if (!d) return;
		e.preventDefault();
		const n = Math.min(EFFORTS.length - 1, Math.max(0, at + d));
		value = EFFORTS[n];
		(e.currentTarget as HTMLElement).parentElement?.querySelector<HTMLElement>(`[data-n="${n}"]`)?.focus();
	}
</script>

<div class="effort" class:off={!able}>
	<span class="dx-label" id={`${uid}-effort`}>Effort</span>
	{#if able}
		<div class="rail" role="radiogroup" aria-labelledby={`${uid}-effort`}>
			{#each EFFORTS as e, n (e)}
				{@const lit = n <= at}
				<button
					type="button"
					class="step"
					class:lit
					class:on={n === at}
					role="radio"
					aria-checked={n === at}
					data-n={n}
					tabindex={n === at ? 0 : -1}
					onclick={() => (value = e)}
					onkeydown={key}
				>
					<span class="bar" aria-hidden="true">
						{#if lit}{@const t = n / (EFFORTS.length - 1)}<DitherFill ramp="up" from={0.15 + t * 0.5} to={0.7 + t * 0.4} cell={2} colors={[ink.accent]} />{/if}
					</span>
					<span class="name">{EFFORT_LABEL[e]}</span>
				</button>
			{/each}
		</div>
		<span class="dx-hint">{EFFORT_ABOUT[value ?? 'normal']} {hint}</span>
	{:else}
		<span class="dx-hint">{model} always works at its normal level.</span>
	{/if}
</div>

<style>
	.effort {
		display: grid;
		gap: 6px;
		min-inline-size: 0;
		max-inline-size: 420px;
	}
	.rail {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 4px;
	}
	.step {
		/* top-aligned, so the bars and the names stay in line when a label wraps */
		display: grid;
		align-content: start;
		gap: 6px;
		padding: 0;
		background: none;
		border: 0;
		color: var(--dx-ink-3);
		font: inherit;
		text-align: start;
		cursor: pointer;
	}
	.bar {
		position: relative;
		display: block;
		overflow: hidden;
		block-size: 12px;
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line-2);
		border-radius: 2px;
		transition: border-color 120ms var(--dx-ease);
	}
	.step:hover .bar {
		border-color: var(--dx-line-3);
	}
	.lit .bar {
		border-color: color-mix(in oklch, var(--dx-accent) 55%, transparent);
	}
	.on .bar {
		border-color: var(--dx-accent);
	}
	.step:focus-visible {
		outline: none;
	}
	.step:focus-visible .bar {
		outline: 1px solid var(--dx-ink);
		outline-offset: 2px;
	}
	.name {
		/* a tight rail wraps "Extra high" rather than running it into "Max" */
		padding-inline-end: 4px;
		font-family: var(--dx-mono);
		font-size: 11px;
	}
	.step:hover .name,
	.on .name {
		color: var(--dx-ink);
	}
	@media (pointer: coarse) {
		.step {
			min-block-size: 44px;
		}
	}
</style>
