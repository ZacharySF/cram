<script lang="ts">
	import Root from './Root.svelte';
	import Top from './Top.svelte';
	import Ladder from './Ladder.svelte';
	import Gauge from './Gauge.svelte';
	import Heat from './Heat.svelte';
	import Bars from './Bars.svelte';
	import Raise from './Raise.svelte';
	import Range from './Range.svelte';
	import Trend from './Trend.svelte';

	/** Question 2: one readiness visual for MATH 152, on the course's ground. */
	let { variant }: { variant: 'ladder' | 'gauge' | 'heat' | 'bars' | 'raise' | 'range' | 'trend' } = $props();
	const PIECES = { ladder: Ladder, gauge: Gauge, heat: Heat, bars: Bars, raise: Raise, range: Range, trend: Trend };
	const Piece = $derived(PIECES[variant]);
</script>

<Root>
	<div class="q">
		<Top />
		<section class="pane"><Piece /></section>
	</div>
</Root>

<style>
	.q {
		display: grid;
		grid-template-rows: auto 1fr;
		gap: 16px;
		block-size: 100%;
	}
	.pane {
		padding: 24px;
	}
</style>
