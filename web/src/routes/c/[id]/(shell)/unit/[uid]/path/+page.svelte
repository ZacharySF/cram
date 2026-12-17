<script lang="ts">
	import { page } from '$app/state';
	import PathPage from '#lib/components/unit/PathPage.svelte';
	import { live } from '#lib/api/events.svelte.ts';

	const store = $derived(live.course(page.params.id ?? ''));
	const uid = $derived(page.params.uid ?? '');
</script>

<!-- Notes → Quiz → Fix → Level for one unit, laid out by the room beside the sidebar and the dock -->
<div class="room">
	{#key uid}<PathPage {store} unitId={uid} />{/key}
</div>

<style>
	.room {
		position: absolute;
		inset: 0;
		container-type: inline-size;
	}
</style>
