<script lang="ts">
	import TodayLearn from './TodayLearn.svelte';
	import FindTaste from './FindTaste.svelte';
	import FindPairs from './FindPairs.svelte';
	import FindInterview from './FindInterview.svelte';
	import FindDials from './FindDials.svelte';
	import RevealCard from './RevealCard.svelte';
	import RevealConstellation from './RevealConstellation.svelte';
	import RevealLetter from './RevealLetter.svelte';
	import LiveProfile from './LiveProfile.svelte';
	import LiveDock from './LiveDock.svelte';
	import LiveTune from './LiveTune.svelte';

	/** The learning type lab: q46 how it finds your type, q47 the reveal, q48 living with it; today's tutor otherwise. */
	let { q, k }: { q: string; k: string } = $props();
</script>

{#if q === 'q46' && k === 'A'}<FindTaste />
{:else if q === 'q46' && k === 'B'}<FindPairs />
{:else if q === 'q46' && k === 'C'}<FindInterview />
{:else if q === 'q46' && k === 'D'}<FindDials />
{:else if q === 'q47' && k === 'A'}<RevealCard />
{:else if q === 'q47' && k === 'B'}<RevealConstellation />
{:else if q === 'q47' && k === 'C'}<RevealLetter />
{:else if q === 'q48' && k === 'A'}<LiveProfile />
{:else if q === 'q48' && k === 'B'}<LiveDock />
{:else if q === 'q48' && k === 'C'}<LiveTune />
{:else}<TodayLearn />{/if}
