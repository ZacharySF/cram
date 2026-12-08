<script lang="ts">
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import GraduationCap from '@lucide/svelte/icons/graduation-cap';
	import Layers from '@lucide/svelte/icons/layers';
	import PkButton from '../picked/PkButton.svelte';
	import PkCourseShell from '../people/sharing/PkCourseShell.svelte';
	import PkUnitMap from '../people/sharing/PkUnitMap.svelte';
	import { EDGES, UNITS } from '../data.ts';
	import { unitBox } from './mapAt.ts';
	import { UNIT } from './data.ts';

	/** q31 C: a small card that pops up on the map next to the unit: status, recall, Learn, Review, “More”. */
	const pct = (x: number) => `${Math.round(x * 100)}%`;
	const POP = 300;
	let vw = $state(0);
	let vh = $state(0);
	const box = $derived(vw ? unitBox(UNITS, UNIT.id, vw, vh) : null);
</script>

<PkCourseShell active="map">
	<section class="screen pk-pane">
		<div class="map" bind:clientWidth={vw} bind:clientHeight={vh}>
			<PkUnitMap units={UNITS} edges={EDGES} />
			{#if box}
				<span class="ring" style:left={`${box.x - 4}px`} style:top={`${box.y - 4}px`} style:width={`${box.w + 8}px`} style:height={`${box.h + 8}px`}></span>
				<div class="pop pk-raised" style:left={`${box.x + box.w / 2 - POP / 2}px`} style:top={`${box.y + box.h + 16}px`} style:width={`${POP}px`}>
					<span class="arrow"></span>
					<div class="top">
						<span class="pk-h3">{UNIT.title}</span>
						<span class="pk-chip" style:--tone="var(--dx-a3)"><i class="pk-dot"></i>{UNIT.status}</span>
					</div>
					<div class="recall">
						<span class="line"><span class="pk-soft">Recall</span><b>{pct(UNIT.recall)}</b><span class="pk-faint">{UNIT.recallWords}</span></span>
						<span class="track"><i style:width={pct(UNIT.recall)}></i><s style:left="90%"></s></span>
					</div>
					<div class="go">
						<PkButton variant="primary" wide icon={GraduationCap}>Learn</PkButton>
						<PkButton wide icon={Layers}>Review · {UNIT.due}</PkButton>
					</div>
					<span class="more">More<ChevronRight /></span>
				</div>
			{/if}
		</div>
	</section>
</PkCourseShell>

<style>
	.screen {
		position: absolute;
		inset: 0;
		overflow: hidden;
	}
	.map {
		position: absolute;
		inset: 0;
	}
	.ring {
		position: absolute;
		border: 2px solid var(--dx-accent);
		pointer-events: none;
	}
	.pop {
		position: absolute;
		z-index: 2;
		display: grid;
		gap: 14px;
		padding: 16px 16px 12px;
		background: var(--dx-pane-solid, var(--dx-pane-2));
	}
	.arrow {
		position: absolute;
		inset-block-start: -7px;
		inset-inline-start: calc(50% - 6px);
		inline-size: 12px;
		block-size: 12px;
		background: inherit;
		border-block-start: 1px solid var(--dx-line-2);
		border-inline-start: 1px solid var(--dx-line-2);
		transform: rotate(45deg);
	}
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}
	.top .pk-h3 {
		font-size: 17px;
	}
	.recall {
		display: grid;
		gap: 8px;
	}
	.line {
		display: flex;
		align-items: baseline;
		gap: 8px;
		font-size: 13.5px;
	}
	.line b {
		font-weight: 600;
	}
	.line .pk-faint {
		margin-inline-start: auto;
		font-size: 12.5px;
	}
	.track {
		position: relative;
		display: block;
		block-size: 4px;
		border-radius: 999px;
		background: var(--dx-line);
	}
	.track i {
		position: absolute;
		inset-block: 0;
		inset-inline-start: 0;
		border-radius: 999px;
		background: var(--dx-a3);
	}
	.track s {
		position: absolute;
		inset-block: -3px;
		inline-size: 1px;
		background: var(--dx-ink-3);
	}
	.go {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
	}
	.more {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 4px;
		padding-block: 4px 2px;
		border-block-start: 1px solid var(--dx-line);
		padding-block-start: 10px;
		color: var(--dx-ink-2);
		font-size: 13.5px;
	}
	.more :global(svg) {
		inline-size: 15px;
		block-size: 15px;
	}
</style>
