<script lang="ts">
	import PkUnitMap from '../people/sharing/PkUnitMap.svelte';
	import { EDGES, UNITS } from '../data.ts';

	/**
	 * MATH 251's map on a phone in the picked look, panned rather than shrunk: PkUnitMap laid out 1100px wide (so the
	 * units read) and slid left so Chain rule sits in the middle of the 390px screen. Fills its positioned parent.
	 */
</script>

<div class="map"><div class="world"><PkUnitMap units={UNITS} edges={EDGES} /></div></div>

<style>
	.map {
		position: absolute;
		inset: 0;
		overflow: hidden;
	}
	.world {
		position: absolute;
		inset-block: 0;
		inset-inline-start: -560px;
		inline-size: 1100px;
	}
</style>
