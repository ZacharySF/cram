<script lang="ts">
	import Meter from '#lib/dx/Meter.svelte';
	import { pct } from '#lib/format.ts';
	import { recallNote } from '#lib/components/unit/unit.ts';
	import { NEEDS, REFS, STATE, UNLOCKS } from './data.ts';

	/**
	 * The page's side column, shortened: your recall, what you knew before, its sources and its place on the map, as
	 * the page has them for this unit. `row` lays the four side by side.
	 */
	let { row = false }: { row?: boolean } = $props();
</script>

<div class="info" class:row>
	<section>
		<h2 class="dx-label">Your recall</h2>
		<div class="fig"><span class="dx-figure">{STATE.recall != null ? pct(STATE.recall) : '–'}</span><span class="dx-soft small">not reviewed yet</span></div>
		<Meter value={STATE.recall ?? 0} mark={0.9} label="Recall not measured yet, target 90%" />
		<p class="small dx-faint">{recallNote(STATE, true)}</p>
	</section>
	<section>
		<h2 class="dx-label">What you knew before</h2>
		<p class="small dx-soft">You said you know it. Prove it confirms it.</p>
	</section>
	<section>
		<h2 class="dx-label">Sources</h2>
		<ul>
			{#each REFS as r, i (i)}<li class="small"><span>{r.name}</span><span class="dx-faint">{r.locator}</span></li>{/each}
		</ul>
	</section>
	<section>
		<h2 class="dx-label">On the map</h2>
		<p class="small dx-soft">
			{NEEDS.length ? `Needs ${NEEDS.join(', ')} first.` : 'Nothing needs to come first.'}
			Unlocks <b>{UNLOCKS.join(' and ')}</b>.
		</p>
	</section>
</div>

<style>
	.info {
		display: grid;
		gap: 24px;
		align-content: start;
		min-inline-size: 0;
	}
	.row {
		grid-template-columns: repeat(4, minmax(0, 1fr));
	}
	section {
		display: grid;
		gap: 8px;
		align-content: start;
		min-inline-size: 0;
	}
	h2 {
		margin: 0;
	}
	.fig {
		display: flex;
		align-items: baseline;
		gap: 10px;
	}
	.small {
		margin: 0;
		font-size: 13px;
		line-height: 1.45;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 8px;
	}
	li {
		display: grid;
		gap: 2px;
		overflow-wrap: anywhere;
	}
	b {
		font-weight: 600;
		color: var(--dx-ink);
	}
</style>
