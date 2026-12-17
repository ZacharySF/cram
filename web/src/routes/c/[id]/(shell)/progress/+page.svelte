<script lang="ts">
	import { page } from '$app/state';
	import CrunchPlan from '#lib/components/crunch/CrunchPlan.svelte';
	import MeterCard from '#lib/components/exam/MeterCard.svelte';
	import TopicRoad from '#lib/components/exam/TopicRoad.svelte';
	import { live } from '#lib/api/events.svelte.ts';
	import { isCrunch } from '#lib/model.ts';
	import { examLine } from '#lib/plan.ts';
	import { comfort } from '#lib/comfort/comfort.svelte.ts';

	/**
	 * Exam prep: under the title line a band with the meter (readiness and how memory is holding, MeterCard); under
	 * it, the main thing, the exam as a road of topics (TopicRoad) at full width. Crunch mode shows its own plan in
	 * place of the road.
	 */
	const store = $derived(live.course(page.params.id ?? ''));
	const g = $derived(store.graph.value!);
	const plan = $derived(store.plan);
	const crunch = $derived(plan.value !== undefined && isCrunch(plan.value.mode));
</script>

<svelte:head><title>Exam prep · {g.course.title}</title></svelte:head>

<section class="page dx-pane">
	<header class="head">
		<h1 class="dx-title">Exam prep</h1>
		<span class="dx-soft">{examLine(g.course.examAt, g.course.examLabel || 'Exam', Date.now(), comfort.calm)}</span>
	</header>

	<section class="band">
		<MeterCard {store} />
	</section>

	{#if plan.error && !plan.value}
		<div class="dx-error" role="alert"><span>Couldn’t make the plan: {plan.error}</span><button type="button" class="dx-link" onclick={() => plan.load()}>Try again</button></div>
	{/if}
	{#if plan.value && crunch}
		<div class="crunch"><CrunchPlan {store} plan={plan.value} /></div>
	{:else}
		<TopicRoad {store} plan={plan.value ?? null} stopSize={64} labelSize={18} />
	{/if}
</section>

<style>
	.page {
		position: absolute;
		inset: 0;
		overflow: auto;
		display: grid;
		align-content: start;
		/* every row as tall as its content: the page scrolls, nothing in it shrinks */
		grid-auto-rows: max-content;
		grid-template-columns: minmax(0, 1fr);
		gap: 22px;
		padding: 20px 22px 40px;
	}
	.head {
		display: flex;
		align-items: baseline;
		flex-wrap: wrap;
		gap: 6px 18px;
	}
	.band {
		padding: 18px 22px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-sunk);
	}
	.crunch {
		position: relative;
		block-size: min(820px, calc(100vh - 80px));
	}
	@media (max-width: 760px) {
		.page {
			padding-inline: 12px;
		}
		.band {
			padding: 14px;
		}
	}
</style>
