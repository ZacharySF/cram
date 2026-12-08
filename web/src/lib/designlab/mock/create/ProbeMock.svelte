<script lang="ts">
	import TodayProbe from './probe/TodayProbe.svelte';
	import SortScreen from './probe/SortScreen.svelte';
	import QuizScreen from './probe/QuizScreen.svelte';
	import ChatScreen from './probe/ChatScreen.svelte';
	import TapScreen from './probe/TapScreen.svelte';

	/** q21, probing what you already know: today's tutor probe in the dock, then A–D in the picked direction. */
	let { k }: { k: string } = $props();
</script>

{#if k === 'A'}<SortScreen />{:else if k === 'B'}<QuizScreen />{:else if k === 'C'}<ChatScreen />{:else if k === 'D'}<TapScreen />{:else}<TodayProbe />{/if}
