<script lang="ts">
	import QuestionCard from '../QuestionCard.svelte';
	import { lab } from '../lab.svelte.ts';
	import type { Section } from '../spec.ts';
	import TodayShell from '../mock/TodayShell.svelte';
	import RkShell from '../mock/RkShell.svelte';
	import FootSheet from '../mock/shell/FootSheet.svelte';
	import TutorFull from '../mock/shell/TutorFull.svelte';

	let { section }: { section: Section } = $props();
</script>

{#each section.questions as q (q.id)}
	<QuestionCard section={section.id} {q}>
		{#snippet mock(k: string)}
			{#if k === 'today'}
				<TodayShell dock />
			{:else if q.id === 'q4'}
				{#if k === 'A'}<RkShell look={lab.look} nav="bar" />
				{:else if k === 'B'}<RkShell look={lab.look} nav="rail" />
				{:else if k === 'C'}<RkShell look={lab.look} nav="switcher" switcherOpen />
				{/if}
			{:else if q.id === 'q5'}
				{#if k === 'A'}<RkShell look={lab.look} nav="bar" tutor="left" />
				{:else if k === 'B'}<RkShell look={lab.look} nav="bar" tutor="dock" />
				{:else if k === 'C'}<RkShell look={lab.look} nav="bar" tutor="foot"><FootSheet /></RkShell>
				{:else if k === 'D'}<TutorFull />
				{:else if k === 'E'}<TutorFull split />
				{/if}
			{/if}
		{/snippet}
	</QuestionCard>
{/each}
