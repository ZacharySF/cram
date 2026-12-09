<script lang="ts">
	import QuestionCard from '../QuestionCard.svelte';
	import { lab } from '../lab.svelte.ts';
	import type { Section } from '../spec.ts';
	import RkTutor from '../mock/RkTutor.svelte';
	import TodayHome from '../mock/home/TodayHome.svelte';
	import RkHome from '../mock/home/RkHome.svelte';
	import RkTiles from '../mock/home/RkTiles.svelte';
	import RkWidgets from '../mock/home/RkWidgets.svelte';
	import RkChatFirst from '../mock/home/RkChatFirst.svelte';
	import GrowHome from '../mock/home/GrowHome.svelte';

	let { section }: { section: Section } = $props();
</script>

{#each section.questions as q (q.id)}
	<QuestionCard section={section.id} {q}>
		{#snippet mock(k: string)}
			{#if k === 'today'}
				<TodayHome />
			{:else if q.id === 'q6'}
				{#if k === 'A'}
					<RkHome look={lab.look}>
						<div class="board"><RkTiles today size="lg" columns="repeat(4, minmax(0, 1fr))" /></div>
					</RkHome>
				{:else if k === 'B'}
					<RkHome look={lab.look}><RkWidgets /></RkHome>
				{:else if k === 'C'}
					<RkHome look={lab.look}><RkChatFirst /></RkHome>
				{:else if k === 'D'}
					<RkHome look={lab.look}>
						<div class="split">
							<aside class="col"><RkTutor /></aside>
							<RkTiles today size="md" />
						</div>
					</RkHome>
				{:else if k === 'E'}
					<GrowHome />
				{/if}
			{/if}
		{/snippet}
	</QuestionCard>
{/each}

<style>
	.board {
		padding: 28px 26px;
	}
	.split {
		display: grid;
		grid-template-columns: 400px minmax(0, 1fr);
		gap: 48px;
		block-size: 100%;
		padding: 24px 26px 20px;
	}
	.col {
		min-block-size: 0;
	}
</style>
