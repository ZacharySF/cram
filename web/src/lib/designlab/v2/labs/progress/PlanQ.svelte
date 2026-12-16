<script lang="ts">
	import Root from './Root.svelte';
	import Top from './Top.svelte';
	import Status from './Status.svelte';
	import Lanes from './Lanes.svelte';
	import Timeline from './Timeline.svelte';
	import Road from './Road.svelte';
	import Cal from './Cal.svelte';
	import Agenda from './Agenda.svelte';
	import type { PlanState } from './data.ts';

	/** Question 3: one plan view, with a switch between the two adaptive states (a missed day, ahead by 2). */
	let { variant }: { variant: 'lanes' | 'timeline' | 'road' | 'cal' | 'agenda' } = $props();
	const VIEWS = { lanes: Lanes, timeline: Timeline, road: Road, cal: Cal, agenda: Agenda };
	const View = $derived(VIEWS[variant]);
	let mode = $state<PlanState>('behind');
</script>

<Root>
	<div class="q">
		<Top />
		<Status bind:mode switcher />
		<div class="view">
			{#key mode}<View {mode} />{/key}
		</div>
	</div>
</Root>

<style>
	.q {
		display: grid;
		grid-template-rows: auto auto 1fr;
		gap: 16px;
		block-size: 100%;
	}
	.view {
		min-block-size: 0;
	}
</style>
