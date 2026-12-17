<script lang="ts">
	import type { Readiness, ReadinessBand, Unit } from '#lib/api/bindings.ts';
	import { bandCounts, ticks } from '#lib/exam.ts';
	import { pct } from '#lib/format.ts';
	import { BAND_LABEL, bandMask } from './band.ts';

	/**
	 * Readiness as a half dial: one tick per unit on the exam, dense dither for strong, sparse for shaky, an outline for
	 * not started, filling from the left; the readiness figure in the middle and the three counts under it, compact beside the road.
	 * `scale` sizes its figures and gaps (the dial always fills the width).
	 */
	let { readiness, units, scale = 1 }: { readiness: Readiness; units: Unit[]; scale?: number } = $props();
	const title = $derived(new Map(units.map((u) => [u.id, u.title])));
	const t = $derived(ticks(readiness));
	const n = $derived(bandCounts(readiness.units));
	let width = $state(200);
	/** each tick about half its share of the arc, kept between a hairline and a bar */
	const tickW = $derived(Math.max(3, Math.min(11, (0.55 * Math.PI * (width / 2)) / Math.max(1, t.length))));
	const BANDS: ReadinessBand[] = ['strong', 'shaky', 'notStarted'];
</script>

<div class="gauge" style:--k={scale === 1 ? undefined : scale}>
	<div
		class="dial"
		bind:clientWidth={width}
		role="img"
		aria-label={`Ready ${pct(readiness.ready)}: ${n.strong} strong, ${n.shaky} shaky, ${n.notStarted} not started`}
	>
		{#each t as k (k.unitId)}
			<span class="spoke" style:transform={`rotate(${k.angle}deg)`} style:inline-size={`${tickW}px`} style:margin-inline-start={`${-tickW / 2}px`} title={`${title.get(k.unitId) ?? 'Unit'} · ${BAND_LABEL[k.band]}`}
				><i class="tick {k.band}" style:mask={bandMask(k.band)}></i></span
			>
		{/each}
		<div class="mid">
			{#if readiness.unitsTotal}
				<span class="figure num">{Math.round(readiness.ready * 100)}<small>%</small></span>
				<span class="dx-label">ready now</span>
			{:else}
				<span class="dx-soft">No units yet</span>
			{/if}
		</div>
	</div>
	<ul class="counts">
		{#each BANDS as b (b)}
			<li>
				<span class="figure num">{n[b]}</span>
				<span class="dx-label"><i class="swatch {b}" style:mask={bandMask(b)}></i>{BAND_LABEL[b].toLowerCase()}</span>
			</li>
		{/each}
	</ul>
</div>

<style>
	.gauge {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		justify-items: center;
		gap: calc(14px * var(--k, 1));
	}
	.dial {
		position: relative;
		inline-size: 100%;
		aspect-ratio: 2 / 1;
	}
	/* a spoke from the centre to the rim, turned to its angle; only its outer end (the tick) shows */
	.spoke {
		position: absolute;
		inset-block-end: 0;
		inset-inline-start: 50%;
		block-size: 100%;
		transform-origin: 50% 100%;
	}
	.tick {
		position: absolute;
		inset-inline: 0;
		inset-block-start: 0;
		block-size: 24%;
		background: var(--dx-accent);
	}
	.tick.notStarted {
		background: none;
		box-shadow: inset 0 0 0 1px var(--dx-line-3);
	}
	.mid {
		position: absolute;
		inset-inline: 0;
		inset-block-end: 0;
		display: grid;
		justify-items: center;
		gap: 6px;
	}
	.figure {
		font-family: var(--dx-pixel);
		line-height: 1;
	}
	.mid .figure {
		font-size: calc(44px * var(--k, 1));
	}
	.mid small {
		font-size: calc(20px * var(--k, 1));
	}
	.counts {
		display: flex;
		gap: calc(14px * var(--k, 1));
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.counts li {
		display: grid;
		gap: 6px;
	}
	.counts .figure {
		font-size: calc(24px * var(--k, 1));
	}
	.counts .dx-label {
		display: inline-flex;
		white-space: nowrap;
		align-items: center;
		gap: 6px;
	}
	.swatch {
		inline-size: 11px;
		block-size: 11px;
		background: var(--dx-accent);
	}
	.swatch.notStarted {
		background: none;
		box-shadow: inset 0 0 0 1px var(--dx-line-3);
	}
	@media (max-width: 760px) {
		.gauge {
			grid-template-columns: minmax(0, 1fr);
			justify-items: center;
		}
	}
</style>
