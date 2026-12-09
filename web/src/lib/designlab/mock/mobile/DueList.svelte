<script lang="ts">
	import Layers from '@lucide/svelte/icons/layers';
	import GraduationCap from '@lucide/svelte/icons/graduation-cap';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import { DUE_TODAY } from './data.ts';

	/** What is due today as one square pane of rows: an icon, what and about, the minutes. The first is next. */
	const ICON = { review: Layers, learn: GraduationCap, quiz: ListChecks } as const;
</script>

<ol class="list pk-pane">
	{#each DUE_TODAY as d, i (d.id)}
		{@const Icon = ICON[d.id]}
		<li class:next={i === 0}>
			<span class="icon"><Icon /></span>
			<span class="words">
				<span class="what">{d.what}</span>
				<span class="about">{d.about}</span>
			</span>
			<span class="min">{d.minutes} min</span>
		</li>
	{/each}
</ol>

<style>
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	li {
		display: flex;
		align-items: center;
		gap: 14px;
		min-block-size: 68px;
		padding: 0 16px;
		border-block-start: 1px solid var(--dx-line);
	}
	li:first-child {
		border-block-start: 0;
	}
	.icon {
		display: inline-grid;
		place-items: center;
		inline-size: 36px;
		block-size: 36px;
		flex: none;
		border-radius: 999px;
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line);
		color: var(--dx-ink-2);
	}
	.next .icon {
		border-color: color-mix(in oklch, var(--dx-accent) 60%, transparent);
		background: color-mix(in oklch, var(--dx-accent) 16%, transparent);
		color: var(--dx-ink);
	}
	.icon :global(svg) {
		inline-size: 17px;
		block-size: 17px;
	}
	.words {
		flex: 1;
		min-inline-size: 0;
		display: grid;
		gap: 2px;
	}
	.what {
		font: 600 15.5px / 1.25 var(--pk-ui);
	}
	.about {
		color: var(--dx-ink-3);
		font-size: 13.5px;
		line-height: 1.3;
	}
	.min {
		color: var(--dx-ink-2);
		font-size: 14px;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
</style>
