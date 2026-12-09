<script lang="ts">
	import QuestionCard from '../QuestionCard.svelte';
	import type { Section } from '../spec.ts';
	import AccountsMock from '../mock/people/AccountsMock.svelte';
	import SharingMock from '../mock/people/SharingMock.svelte';

	/** q14–q16 (sign in, profile, friends) draw in AccountsMock; q17–q19 (sharing, priming, privacy) in SharingMock. */
	let { section }: { section: Section } = $props();
	const ACCOUNTS = new Set(['q14', 'q15', 'q16']);
</script>

{#each section.questions as q (q.id)}
	<QuestionCard section={section.id} {q}>
		{#snippet mock(k: string)}
			{#if ACCOUNTS.has(q.id)}<AccountsMock q={q.id} {k} />{:else}<SharingMock q={q.id} {k} />{/if}
		{/snippet}
	</QuestionCard>
{/each}
