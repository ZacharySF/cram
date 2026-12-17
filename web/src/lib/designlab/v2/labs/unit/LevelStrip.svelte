<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Button from '#lib/dx/Button.svelte';
	import Staircase from '#lib/components/levels/Staircase.svelte';
	import { STEPS } from '#lib/levels.ts';
	import { LEVEL, LEVEL_LINE as next, STORE, UNIT } from './data.ts';

	/**
	 * The unit's level drawn smaller than the real staircase: `chip` a chip that opens the real staircase under it;
	 * `slim` one line of five small steps, what the next needs and Quiz me; `mini` the five steps stacked for a rail.
	 */
	let { v }: { v: 'chip' | 'slim' | 'mini' } = $props();

	let open = $state(false);
</script>

{#snippet steps(tall: boolean)}
	<span class="steps" class:tall>
		{#each STEPS as name, i (name)}
			<i class:past={i + 1 < LEVEL.level} class:cur={i + 1 === LEVEL.level} style:block-size={tall ? `${8 + i * 5}px` : undefined} title={`${i + 1} ${name}`}></i>
		{/each}
	</span>
{/snippet}

{#if v === 'chip'}
	<span class="chipbox">
		<button type="button" class="chip dx-dith" aria-expanded={open} onclick={() => (open = !open)}>
			{@render steps(true)}<span>Level {LEVEL.level}</span><ChevronDown />
		</button>
		{#if open}<div class="pop dx-pane dx-raised"><Staircase store={STORE} unitId={UNIT.id} /></div>{/if}
	</span>
{:else if v === 'slim'}
	<div class="slim">
		{@render steps(false)}
		<span class="where">Level {LEVEL.level}</span>
		<span class="need">{next}</span>
		<span class="acts"><Button>Quiz me</Button><Button variant="quiet">Move up anyway</Button></span>
	</div>
{:else}
	<div class="mini">
		<span class="dx-label">Level {LEVEL.level} of 5</span>
		{@render steps(true)}
		<span class="need">{next}</span>
		<Button>Quiz me</Button>
	</div>
{/if}

<style>
	.steps {
		display: inline-flex;
		align-items: end;
		gap: 2px;
	}
	.steps i {
		inline-size: 22px;
		block-size: 8px;
		border: 1px solid var(--dx-line-3);
		border-radius: 2px 2px 0 0;
	}
	.steps.tall i {
		inline-size: 8px;
	}
	.steps i.past {
		background: var(--dx-accent);
		opacity: 0.6;
	}
	.steps i.cur {
		border-color: var(--dx-accent);
		background: var(--dx-accent);
	}
	.chipbox {
		position: relative;
		display: inline-block;
	}
	.chip {
		display: inline-flex;
		align-items: end;
		gap: 8px;
		padding: 6px 8px 6px 10px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: none;
		color: var(--dx-ink);
		font: 12px var(--dx-mono);
		cursor: pointer;
	}
	.chip :global(svg) {
		inline-size: 14px;
		block-size: 14px;
		color: var(--dx-ink-3);
	}
	.pop {
		position: absolute;
		z-index: 5;
		inset-block-start: calc(100% + 6px);
		inset-inline-start: 0;
		inline-size: 760px;
		padding: 0 18px;
	}
	.slim {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 14px;
		padding: 10px 0;
		border-block: 1px solid var(--dx-line);
	}
	.where {
		font: 13px var(--dx-mono);
	}
	.need {
		font-size: 13px;
		color: var(--dx-ink-3);
	}
	.acts {
		display: flex;
		gap: 4px;
		margin-inline-start: auto;
	}
	.mini {
		display: grid;
		justify-items: start;
		gap: 8px;
		padding-block-end: 16px;
		border-block-end: 1px solid var(--dx-line);
	}
</style>
