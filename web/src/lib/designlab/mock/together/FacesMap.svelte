<script lang="ts">
	import PkUnitMap from '../people/sharing/PkUnitMap.svelte';
	import Face from '../people/accounts/Face.svelte';
	import { firstName } from '../people/accounts/accounts.ts';
	import { EDGES, UNITS } from '../data.ts';
	import { MARCUS, MARCUS_ON } from './data.ts';

	/**
	 * q38 A: MATH 251's map (PkUnitMap) with Marcus's face sitting on the unit he is studying right now, a live dot on
	 * it and his name under it. The overlay repeats PkUnitMap's geometry and fit (its W/H/COL/ROW/PAD and the
	 * centred, capped scale) so the face lands on the unit's top-right corner.
	 */
	const W = 200;
	const COL = 262;
	const ROW = 132;
	const PAD = 36;
	const H = 66;
	const cols = Math.max(...UNITS.map((u) => u.col)) + 1;
	const rows = Math.max(...UNITS.map((u) => u.row)) + 1;
	const world = { w: PAD * 2 + (cols - 1) * COL + W, h: PAD * 2 + 26 + (rows - 1) * ROW + H };
	const on = UNITS.find((u) => u.id === MARCUS_ON.unit)!;
	/* the face's centre: just over the unit's top-right corner; the name sits to its left, above the unit */
	const at = { x: PAD + on.col * COL + W - 4, y: PAD + 26 + on.row * ROW - 12 };

	let vw = $state(0);
	let vh = $state(0);
	const k = $derived(vw && vh ? Math.min(1.1, (vw - 24) / world.w, (vh - 24) / world.h) : 1);
</script>

<section class="screen pk-pane">
	<PkUnitMap units={UNITS} edges={EDGES} />
	<div class="over" bind:clientWidth={vw} bind:clientHeight={vh}>
		{#if vw}
			<div class="world" style:inline-size={`${world.w}px`} style:block-size={`${world.h}px`} style:transform={`translate(${(vw - world.w * k) / 2}px, ${(vh - world.h * k) / 2}px) scale(${k})`}>
				<span class="friend" style:left={`${at.x}px`} style:top={`${at.y}px`}>
					<span class="tag pk-raised">{firstName(MARCUS)} is here now · {MARCUS_ON.for}</span>
					<span class="face"><Face p={MARCUS} size={40} ring /><i class="live"></i></span>
				</span>
			</div>
		{/if}
	</div>
</section>

<style>
	.screen {
		position: absolute;
		inset: 0;
	}
	.over {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
	}
	.world {
		position: absolute;
		left: 0;
		top: 0;
		transform-origin: 0 0;
	}
	.friend {
		position: absolute;
		display: flex;
		align-items: center;
		gap: 8px;
		/* the face's centre on `at` */
		transform: translate(calc(-100% + 20px), -50%);
	}
	.face {
		position: relative;
		display: inline-flex;
	}
	.live {
		position: absolute;
		inset-block-end: -1px;
		inset-inline-end: -1px;
		inline-size: 12px;
		block-size: 12px;
		border-radius: 999px;
		background: var(--dx-accent);
		box-shadow: 0 0 0 3px var(--dx-pane-solid);
	}
	.tag {
		padding: 4px 10px;
		border-radius: 999px;
		font: 500 12.5px / 1.2 var(--pk-ui);
		white-space: nowrap;
		box-shadow: none;
	}
</style>
