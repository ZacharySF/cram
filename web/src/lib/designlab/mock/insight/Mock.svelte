<script lang="ts">
	import PkCourseShell from '../people/sharing/PkCourseShell.svelte';
	import TodayShell from '../TodayShell.svelte';
	import Countdown from './Countdown.svelte';
	import InsightsGrid from './InsightsGrid.svelte';
	import InsightsStory from './InsightsStory.svelte';
	import InsightsTiles from './InsightsTiles.svelte';
	import Motivation from './Motivation.svelte';
	import TodayInsights from './TodayInsights.svelte';

	/**
	 * Progress and motivation (q27 insights, q28 streaks, q29 exam countdown). Today is Insights in the course shell
	 * (q27 at its top, q28 at its foot where the 30 activity squares are) and the course shell's top bar (q29).
	 */
	let { q = '', k = '' }: { q?: string; k?: string } = $props();
</script>

{#if q === 'q27'}
	{#if k === 'today'}
		<TodayInsights />
	{:else}
		<PkCourseShell active="insights">
			<section class="screen pk-pane">
				{#if k === 'A'}<InsightsTiles />{:else if k === 'B'}<InsightsStory />{:else}<InsightsGrid />{/if}
			</section>
		</PkCourseShell>
	{/if}
{:else if q === 'q28'}
	{#if k === 'today'}<TodayInsights end />{:else}<Motivation k={k as 'A' | 'B' | 'C'} />{/if}
{:else if q === 'q29'}
	{#if k === 'today'}<TodayShell />{:else}<Countdown k={k as 'A' | 'B' | 'C'} />{/if}
{/if}

<style>
	.screen {
		position: absolute;
		inset: 0;
		overflow: hidden;
	}
</style>
