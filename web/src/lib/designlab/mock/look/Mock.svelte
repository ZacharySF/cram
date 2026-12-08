<script lang="ts">
	import TodayShell from '../TodayShell.svelte';
	import TodayHome from '../home/TodayHome.svelte';
	import LogoBoard from './LogoBoard.svelte';
	import Light from './Light.svelte';
	import Picker from './Picker.svelte';
	import Tinted from './Tinted.svelte';
	import IconShell from './IconShell.svelte';

	/** Section 'look': q43 the logo, q44 themes, q45 icons. */
	let { q = '', k = '' }: { q?: string; k?: string } = $props();
</script>

{#if q === 'q43'}
	{#if k === 'today'}<TodayHome />{:else}<LogoBoard {k} />{/if}
{:else if q === 'q44'}
	{#if k === 'A'}<Light />{:else if k === 'B'}<Picker />{:else if k === 'C'}<Tinted />{:else}<TodayShell />{/if}
{:else if q === 'q45'}
	{#if k === 'A'}<IconShell look="line" />{:else if k === 'B'}<IconShell look="soft" />{:else if k === 'C'}<IconShell look="pixel" />{:else}<TodayShell />{/if}
{/if}
