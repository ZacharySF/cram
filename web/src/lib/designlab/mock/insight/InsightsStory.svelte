<script lang="ts">
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import Meter from '#lib/dx/Meter.svelte';
	import { minutes } from '#lib/format.ts';
	import PkButton from '../picked/PkButton.svelte';
	import { ACTIVITY, HEAT } from './insight.ts';

	/**
	 * q27 B: "Your week" as a short story, what went well, what slipped and one thing to do next, with small charts
	 * inline: the week's days as dithered squares, a level bar, the slipping unit's line.
	 */
	const week = ACTIVITY.slice(-7);
	const most = Math.max(...week.map((d) => d.reviews));
	const total = minutes(week.reduce((s, d) => s + d.minutes, 0));
	const curve = HEAT.u5.filter((v): v is number => v !== null);
	const SW = 76;
	const SH = 22;
	const lo = Math.min(...curve);
	const hi = Math.max(...curve);
	const pts = curve.map((v, i) => [(i / (curve.length - 1)) * (SW - 4) + 2, SH - 3 - ((v - lo) / (hi - lo)) * (SH - 6)]);
	const last = pts[pts.length - 1];
</script>

<article class="story">
	<header>
		<span class="pk-label">Dec 2 – Dec 8 · MATH 251</span>
		<h1 class="pk-title">Your week</h1>
	</header>

	<section>
		<h2 class="pk-h3">What went well</h2>
		<p>
			You studied six days in a row, {total} in all
			<span class="days" aria-hidden="true">
				{#each week as d (d.day)}<span class="sq" class:off={!d.reviews}>{#if d.reviews}<DitherFill ramp="flat" from={0} to={0.25 + 0.7 * (d.reviews / most)} cell={2} />{/if}</span>{/each}
			</span>.
		</p>
		<p>
			Vectors, Cross product and Lines & planes are solid, all above 90%
			<span class="meter"><Meter value={0.93} mark={0.9} height={7} label="Geometry of space: 93%" /></span>.
		</p>
	</section>

	<section>
		<h2 class="pk-h3">What slipped</h2>
		<p>
			Arc length & curvature slid from 62% to 48%
			<svg class="spark" viewBox={`0 0 ${SW} ${SH}`} width={SW} height={SH} aria-hidden="true">
				<polyline points={pts.map((p) => p.join(',')).join(' ')} />
				<circle cx={last[0]} cy={last[1]} r="2.5" />
			</svg>. You were sure a circle of radius 3 curves by 3; it’s 1/3.
		</p>
	</section>

	<section class="next">
		<h2 class="pk-h3">One thing to do next</h2>
		<p class="pk-soft">Review Arc length & curvature: 9 cards, about 12 minutes.</p>
		<span class="go"><PkButton variant="primary" size="lg" icon={ArrowRight}>Review Arc length & curvature</PkButton></span>
	</section>
</article>

<style>
	.story {
		max-inline-size: 680px;
		margin-inline: auto;
		padding: 56px 24px 40px;
		display: grid;
		gap: 36px;
	}
	header {
		display: grid;
		gap: 8px;
	}
	section {
		display: grid;
		gap: 10px;
	}
	p {
		margin: 0;
		font-size: 18px;
		line-height: 1.65;
	}
	.days {
		display: inline-flex;
		gap: 4px;
		margin-inline-start: 6px;
		vertical-align: -1px;
	}
	.sq {
		position: relative;
		inline-size: 13px;
		block-size: 13px;
		border: 1px solid var(--dx-line-2);
	}
	.sq.off {
		border-style: dashed;
	}
	.meter {
		display: inline-block;
		inline-size: 96px;
		margin-inline-start: 6px;
		vertical-align: 2px;
	}
	.spark {
		margin-inline-start: 6px;
		vertical-align: -5px;
		overflow: visible;
	}
	.spark polyline {
		fill: none;
		stroke: var(--dx-a2);
		stroke-width: 1.6;
		stroke-linejoin: round;
		stroke-linecap: round;
	}
	.spark circle {
		fill: var(--dx-a2);
	}
	.next {
		gap: 12px;
		padding: 24px 26px 26px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane-solid);
	}
	.next p {
		font-size: 16px;
	}
	.go {
		margin-block-start: 6px;
	}
</style>
