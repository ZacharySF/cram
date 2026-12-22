<script lang="ts">
	import { page } from '$app/state';
	import TopicRoad from '#lib/components/exam/TopicRoad.svelte';
	import { live } from '#lib/api/events.svelte.ts';
	import { examLine } from '#lib/plan.ts';
	import { comfort } from '#lib/comfort/comfort.svelte.ts';

	/**
	 * Exam prep: the exam as a road of topics (TopicRoad) under the title line, kept small (40px stops, 13px names,
	 * tight rows), and how ready you are now in the bottom right corner, below the road as it scrolls, never over it.
	 */
	const store = $derived(live.course(page.params.id ?? ''));
	const g = $derived(store.graph.value!);
	const plan = $derived(store.plan);
</script>

<svelte:head><title>Exam prep · {g.course.title}</title></svelte:head>

<section class="page dx-pane">
	<div class="road">
		<header class="head">
			<h1 class="dx-title">Exam prep</h1>
			<span class="dx-soft">{examLine(g.course.examAt, g.course.examLabel || 'Exam', Date.now(), comfort.calm)}</span>
		</header>

		{#if plan.error && !plan.value}
			<div class="dx-error" role="alert"><span>Couldn’t make the plan: {plan.error}</span><button type="button" class="dx-link" onclick={() => plan.load()}>Try again</button></div>
		{/if}
		<TopicRoad {store} stopSize={40} labelSize={13} rowGap={20} />
	</div>

	{#if g.readiness.unitsTotal}
		<p class="ready">
			<span class="fig dx-pixel">{Math.round(g.readiness.ready * 100)}<small>%</small></span>
			<span class="dx-label">ready now</span>
		</p>
	{/if}
</section>

<style>
	.page {
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-rows: minmax(0, 1fr) auto;
		grid-template-columns: minmax(0, 1fr);
	}
	.road {
		overflow: auto;
		display: grid;
		align-content: start;
		/* every row as tall as its content: the road scrolls, nothing in it shrinks */
		grid-auto-rows: max-content;
		grid-template-columns: minmax(0, 1fr);
		gap: 32px;
		padding: 28px 32px;
	}
	.head {
		display: flex;
		align-items: baseline;
		flex-wrap: wrap;
		gap: 6px 18px;
	}
	.ready {
		justify-self: end;
		display: grid;
		justify-items: end;
		gap: 6px;
		margin: 0;
		padding: 0 32px 28px;
	}
	.fig {
		font-size: 44px;
		line-height: 1;
	}
	.fig small {
		font-size: 20px;
	}
	@media (max-width: 760px) {
		.road,
		.ready {
			padding-inline: 12px;
		}
	}
</style>
