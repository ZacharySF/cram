<script lang="ts">
	import Head from './Head.svelte';
	import Meter from './Meter.svelte';
	import Road from './Road.svelte';
	import Shell from './Shell.svelte';

	/** Question 2: the page at desktop size with the real road at one stop and name size, the meter in a band under it. */
	let { stopSize, labelSize }: { stopSize: number; labelSize: number } = $props();
	let picked = $state(-1);
</script>

<Shell>
	<div class="stack">
		<Head />
		<Road {stopSize} {labelSize} bind:picked />
		<Meter v="bar" />
	</div>
</Shell>

<style>
	.stack {
		display: grid;
		align-content: start;
		gap: 22px;
	}
</style>
