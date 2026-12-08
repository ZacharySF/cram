<script lang="ts">
	import type { Component } from 'svelte';
	import QuestionCard from '../QuestionCard.svelte';
	import type { Section } from '../spec.ts';

	/** A section whose every question draws through one mock component taking `{ q, k }`. */
	let { section, mock: Mock }: { section: Section; mock: Component<{ q: string; k: string }> } = $props();
</script>

{#each section.questions as q (q.id)}
	<QuestionCard section={section.id} {q}>
		{#snippet mock(k: string)}<Mock q={q.id} {k} />{/snippet}
	</QuestionCard>
{/each}
