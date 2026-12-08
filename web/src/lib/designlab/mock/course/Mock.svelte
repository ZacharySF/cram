<script lang="ts">
	import TodayShell from '../TodayShell.svelte';
	import TodayMap from '../TodayMap.svelte';
	import TodaySources from './TodaySources.svelte';
	import SourcesGrid from './SourcesGrid.svelte';
	import SourcesByKind from './SourcesByKind.svelte';
	import SourceReader from './SourceReader.svelte';
	import TodayDrawer from './TodayDrawer.svelte';
	import UnitPage from './UnitPage.svelte';
	import UnitTabs from './UnitTabs.svelte';
	import UnitPop from './UnitPop.svelte';
	import TodaySettingsTop from './TodaySettingsTop.svelte';
	import SettingsGrouped from './SettingsGrouped.svelte';
	import SettingsList from './SettingsList.svelte';
	import SettingsSheet from './SettingsSheet.svelte';
	import CardSideBySide from './CardSideBySide.svelte';
	import CardInPlace from './CardInPlace.svelte';
	import CardAsk from './CardAsk.svelte';

	/**
	 * Inside a course: q30 sources, q31 a unit's details, q32 course settings, q33 editing a card. Today for q31 and
	 * q33 is the map with UnitDrawer open on Chain rule (for q33, scrolled to its first card in the CardEditor).
	 */
	let { q, k }: { q: string; k: string } = $props();
</script>

{#if q === 'q30'}
	{#if k === 'A'}<SourcesGrid />{:else if k === 'B'}<SourcesByKind />{:else if k === 'C'}<SourceReader />{:else}<TodaySources />{/if}
{:else if q === 'q31'}
	{#if k === 'A'}<UnitPage />{:else if k === 'B'}<UnitTabs />{:else if k === 'C'}<UnitPop />{:else}<TodayShell><TodayMap /><TodayDrawer /></TodayShell>{/if}
{:else if q === 'q32'}
	{#if k === 'A'}<SettingsGrouped />{:else if k === 'B'}<SettingsList />{:else if k === 'C'}<SettingsSheet />{:else}<TodaySettingsTop />{/if}
{:else if q === 'q33'}
	{#if k === 'A'}<CardSideBySide />{:else if k === 'B'}<CardInPlace />{:else if k === 'C'}<CardAsk />{:else}<TodayShell><TodayMap /><TodayDrawer editing /></TodayShell>{/if}
{/if}
