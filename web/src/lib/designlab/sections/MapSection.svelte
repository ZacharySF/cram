<script lang="ts">
	import QuestionCard from '../QuestionCard.svelte';
	import type { Section } from '../spec.ts';
	import MapMock from '../mock/map/MapMock.svelte';

	/** q20: MATH 151's dependency map today and redrawn (mock/map). */
	let { section }: { section: Section } = $props();
</script>

{#each section.questions as q (q.id)}
	<QuestionCard section={section.id} {q}>
		{#snippet mock(k: string)}
			<MapMock {k} />
		{/snippet}
	</QuestionCard>
{/each}
