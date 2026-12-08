<script lang="ts">
	import BuildChecklist from './build/BuildChecklist.svelte';
	import BuildLive from './build/BuildLive.svelte';
	import BuildQuiet from './build/BuildQuiet.svelte';
	import PhoneCamera from './build/PhoneCamera.svelte';
	import PhoneShare from './build/PhoneShare.svelte';
	import PhoneSteps from './build/PhoneSteps.svelte';
	import PhoneToday from './build/PhoneToday.svelte';
	import TodayBuild from './build/TodayBuild.svelte';

	/** q12 (while omp builds the course) and q13 (on your phone): Today and each option as a full 1440×900 screen. */
	let { q, k }: { q: string; k: string } = $props();
</script>

{#if q === 'q12'}
	{#if k === 'today'}<TodayBuild />{:else if k === 'A'}<BuildChecklist />{:else if k === 'B'}<BuildQuiet />{:else if k === 'C'}<BuildLive />{/if}
{:else if q === 'q13'}
	{#if k === 'today'}<PhoneToday />{:else if k === 'A'}<PhoneSteps />{:else if k === 'B'}<PhoneCamera />{:else if k === 'C'}<PhoneShare />{/if}
{/if}
