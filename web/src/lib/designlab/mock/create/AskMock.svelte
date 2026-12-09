<script lang="ts">
	import TodayAsk from './ask/TodayAsk.svelte';
	import AskScreen from './ask/AskScreen.svelte';
	import AskA from './ask/AskA.svelte';
	import AskB from './ask/AskB.svelte';
	import AskC from './ask/AskC.svelte';
	import AskD from './ask/AskD.svelte';
	import AskE from './ask/AskE.svelte';

	/** q22, one "Find what you know" question: today's panel beside the map, then A–D with a flag and a 1–10 sure slider. */
	let { k }: { k: string } = $props();
</script>

{#if k === 'A'}
	<AskA />
{:else if k === 'B'}
	<AskB />
{:else if k === 'C'}
	<AskC />
{:else if k === 'D'}
	<AskD />
{:else if k === 'E'}
	<AskE />
{:else}
	<AskScreen><TodayAsk /></AskScreen>
{/if}
