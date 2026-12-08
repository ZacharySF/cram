<script lang="ts">
	import TodayShell from '../TodayShell.svelte';
	import ColumnsMap from './ColumnsMap.svelte';
	import FitMap from './FitMap.svelte';
	import FocusMap from './FocusMap.svelte';

	/** q20: MATH 151's map screen in today's course shell (dock closed, so the map has the whole screen). */
	let { k }: { k: string } = $props();
</script>

<TodayShell dock={false} code="MATH 151">
	{#if k === 'today'}<FitMap look="today" />
	{:else if k === 'A'}<FitMap look="readable" />
	{:else if k === 'B'}<ColumnsMap />
	{:else if k === 'C'}<FocusMap />
	{:else if k === 'D'}<FitMap look="picked" />
	{/if}
</TodayShell>
