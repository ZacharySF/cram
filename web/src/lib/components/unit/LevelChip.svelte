<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { STEPS } from '#lib/levels.ts';

	/**
	 * A unit's level as a small chip by its title: five rising steps with the ones cleared and the one it stands on
	 * filled, and "Level N". It opens and closes the real staircase, which the page draws under its head (`controls`).
	 */
	let { level, open = $bindable(false), controls }: { level: number; open?: boolean; controls: string } = $props();
</script>

<button type="button" class="chip dx-dith" aria-expanded={open} aria-controls={controls} title={open ? 'Hide the staircase' : 'Your level: what the next step needs'} onclick={() => (open = !open)}>
	<span class="steps" aria-hidden="true">
		{#each STEPS as name, i (name)}<i class:past={i + 1 < level} class:cur={i + 1 === level} style:block-size="{6 + i * 3}px"></i>{/each}
	</span>
	Level {level}<ChevronDown class={open ? 'up' : ''} aria-hidden="true" />
</button>

<style>
	.chip {
		display: inline-flex;
		align-items: end;
		gap: 7px;
		padding: 4px 6px 4px 8px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: none;
		color: var(--dx-ink);
		font: 12px/1 var(--dx-mono);
		cursor: pointer;
	}
	.chip:hover,
	.chip[aria-expanded='true'] {
		border-color: var(--dx-line-3);
	}
	.steps {
		display: inline-flex;
		align-items: end;
		gap: 2px;
	}
	.steps i {
		inline-size: 6px;
		border: 1px solid var(--dx-line-3);
		border-radius: 1px 1px 0 0;
	}
	.steps i.past {
		background: var(--dx-accent);
		opacity: 0.6;
	}
	.steps i.cur {
		border-color: var(--dx-accent);
		background: var(--dx-accent);
	}
	.chip :global(svg) {
		inline-size: 13px;
		block-size: 13px;
		color: var(--dx-ink-3);
		transition: transform 0.15s;
	}
	.chip :global(svg.up) {
		transform: rotate(180deg);
	}
</style>
