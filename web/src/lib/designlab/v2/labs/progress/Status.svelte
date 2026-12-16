<script lang="ts">
	import { plan, type PlanState } from './data.ts';

	/** The plan's one-line status (what the plan just did), and in the lab a switch between the two adaptive states. */
	let { mode = $bindable('behind'), switcher = false }: { mode?: PlanState; switcher?: boolean } = $props();
	const p = $derived(plan(mode));
</script>

<div class="status">
	<span class="tag acc">{p.badge}</span>
	<span class="soft">{p.note}</span>
	{#if switcher}
		<span class="seg">
			<button class:on={mode === 'behind'} onclick={() => (mode = 'behind')}>Missed Tue</button>
			<button class:on={mode === 'ahead'} onclick={() => (mode = 'ahead')}>Ahead by 2</button>
		</span>
	{/if}
</div>

<style>
	.status {
		display: flex;
		align-items: center;
		gap: 12px;
		padding-block: 8px;
		border-block: 1px solid var(--dx-line);
	}
	.seg {
		margin-inline-start: auto;
	}
</style>
