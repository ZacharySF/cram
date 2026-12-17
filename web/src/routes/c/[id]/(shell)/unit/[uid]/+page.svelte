<script lang="ts">
	import { page } from '$app/state';
	import UnitPage from '#lib/components/unit/UnitPage.svelte';
	import { live } from '#lib/api/events.svelte.ts';

	const store = $derived(live.course(page.params.id ?? ''));
	const uid = $derived(page.params.uid ?? '');
</script>

<!-- the page lays itself out by the room it has here, beside the sidebar and the dock (the list of parts on the left
     fits its height); keyed on the unit, so going from one unit's page to another starts it fresh -->
<div class="room">
	{#key uid}<UnitPage {store} unitId={uid} />{/key}
</div>

<style>
	.room {
		position: absolute;
		inset: 0;
		container-type: size;
	}
</style>
