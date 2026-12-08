<script lang="ts">
	import QuestionCard from '../QuestionCard.svelte';
	import type { Section } from '../spec.ts';
	import FlowMock from '../mock/create/FlowMock.svelte';
	import BuildPhoneMock from '../mock/create/BuildPhoneMock.svelte';
	import ProbeMock from '../mock/create/ProbeMock.svelte';
	import AskMock from '../mock/create/AskMock.svelte';
	import VoiceMock from '../mock/create/VoiceMock.svelte';

	/** q9–q11 (flow, material, settings) draw in FlowMock; q12–q13 (building, phone) in BuildPhoneMock; q21 in ProbeMock. */
	let { section }: { section: Section } = $props();
	const FLOW = new Set(['q9', 'q10', 'q11']);
</script>

{#each section.questions as q (q.id)}
	<QuestionCard section={section.id} {q}>
		{#snippet mock(k: string)}
			{#if FLOW.has(q.id)}<FlowMock q={q.id} {k} />{:else if q.id === 'q21'}<ProbeMock {k} />{:else if q.id === 'q22'}<AskMock {k} />{:else if q.id === 'q23'}<VoiceMock {k} />{:else}<BuildPhoneMock q={q.id} {k} />{/if}
		{/snippet}
	</QuestionCard>
{/each}
