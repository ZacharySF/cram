<script lang="ts">
	import QuestionCard from '../QuestionCard.svelte';
	import { lab } from '../lab.svelte.ts';
	import type { Section } from '../spec.ts';
	import RkShell from '../mock/RkShell.svelte';
	import TodayShell from '../mock/TodayShell.svelte';
	import RkReview from '../mock/focus/RkReview.svelte';
	import RkSpotlight from '../mock/focus/RkSpotlight.svelte';
	import TodayPalette from '../mock/focus/TodayPalette.svelte';
	import TodayReview from '../mock/focus/TodayReview.svelte';
	import GrowReview from '../mock/focus/GrowReview.svelte';
	import GrowPalette from '../mock/focus/GrowPalette.svelte';

	/** Focus screens: q7 the review card after the answer is shown, q8 the Ctrl K palette over the course map. */
	let { section }: { section: Section } = $props();
</script>

{#each section.questions as q (q.id)}
	<QuestionCard section={section.id} {q}>
		{#snippet mock(k: string)}
			{#if q.id === 'q7'}
				{#if k === 'today'}<TodayReview />
				{:else if k === 'A'}<RkReview look={lab.look} kind="panel" />
				{:else if k === 'B'}<RkReview look={lab.look} kind="bare" />
				{:else if k === 'C'}<RkReview look={lab.look} kind="tiles" />
				{:else if k === 'D'}<GrowReview />{/if}
			{:else if q.id === 'q8'}
				<div class="over">
					{#if k === 'today'}
						<TodayShell dock={false} />
						<TodayPalette />
					{:else if k === 'C'}
						<TodayShell dock={false} />
						<GrowPalette />
					{:else}
						<RkShell look={lab.look} nav="bar" />
						<RkSpotlight look={lab.look} grouped={k === 'B'} />
					{/if}
				</div>
			{/if}
		{/snippet}
	</QuestionCard>
{/each}

<style>
	/* the shell fills the stage; the palette layer sits over it */
	.over {
		position: relative;
		display: grid;
		grid-template: minmax(0, 1fr) / minmax(0, 1fr);
		overflow: hidden;
	}
</style>
