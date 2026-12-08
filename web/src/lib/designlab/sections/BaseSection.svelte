<script lang="ts">
	import QuestionCard from '../QuestionCard.svelte';
	import { lookById } from '../looks.ts';
	import type { Section } from '../spec.ts';
	import TodayShell from '../mock/TodayShell.svelte';
	import RkShell from '../mock/RkShell.svelte';
	import RkOverField from '../mock/base/RkOverField.svelte';
	import TypeSpecimen from '../mock/base/TypeSpecimen.svelte';
	import ControlRow from '../mock/base/ControlRow.svelte';
	import { DUSK_EXTRA } from '../mock/base/dusk.ts';

	let { section }: { section: Section } = $props();
</script>

{#each section.questions as q (q.id)}
	<QuestionCard section={section.id} {q}>
		{#snippet mock(k: string)}
			{#if q.id === 'q1'}
				{#if k === 'today'}<TodayShell dock={false} />
				{:else if k === 'A'}<RkShell look={lookById('black')} />
				{:else if k === 'B'}<RkOverField />
				{:else if k === 'C'}<RkShell look={lookById('black')} extra={DUSK_EXTRA} />
				{:else if k === 'D'}<RkShell look={lookById('blossom')} />
				{/if}
			{:else if q.id === 'q2'}
				{#if k === 'today' || k === 'A' || k === 'B' || k === 'C' || k === 'D' || k === 'E' || k === 'F' || k === 'G' || k === 'H'}<TypeSpecimen kind={k} />{/if}
			{:else if q.id === 'q3'}
				{#if k === 'today' || k === 'A' || k === 'B' || k === 'C' || k === 'D'}<ControlRow kind={k} />{/if}
			{/if}
		{/snippet}
	</QuestionCard>
{/each}
