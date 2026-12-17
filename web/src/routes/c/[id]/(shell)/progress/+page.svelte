<script lang="ts">
	import { page } from '$app/state';
	import Loader from '#lib/dx/Loader.svelte';
	import CrunchPlan from '#lib/components/crunch/CrunchPlan.svelte';
	import Gauge from '#lib/components/exam/Gauge.svelte';
	import Road from '#lib/components/exam/Road.svelte';
	import Chapters from '#lib/components/exam/Chapters.svelte';
	import InsightsContent from '#lib/components/insights/InsightsContent.svelte';
	import { live } from '#lib/api/events.svelte.ts';
	import { isCrunch } from '#lib/model.ts';
	import { examLine } from '#lib/plan.ts';
	import { comfort } from '#lib/comfort/comfort.svelte.ts';

	/**
	 * Exam prep: how ready the course is for its exam (the gauge, a tick per unit), the plan to it as a road, which
	 * follows what is done by itself, the chapters opening down to units and objectives, and how memory is holding
	 * (InsightsContent).
	 */
	const store = $derived(live.course(page.params.id ?? ''));
	const g = $derived(store.graph.value!);
	const plan = $derived(store.plan);
	const examPassed = $derived(g.course.examAt !== null && g.course.examAt < Date.now());
</script>

<svelte:head><title>Exam prep · {g.course.title}</title></svelte:head>

<section class="page dx-pane">
	<header class="head">
		<h1 class="dx-title">Exam prep</h1>
		<span class="dx-soft">{examLine(g.course.examAt, g.course.examLabel || 'Exam', Date.now(), comfort.calm)}</span>
	</header>

	<section class="hero" aria-label="Readiness">
		<Gauge readiness={g.readiness} units={g.units} />
	</section>

	<section class="block" aria-label="Plan">
		<h2 class="dx-label">Plan</h2>
		{#if plan.error && !plan.value}
			<div class="dx-error" role="alert"><span>Couldn’t make the plan: {plan.error}</span><button type="button" class="dx-link" onclick={() => plan.load()}>Try again</button></div>
		{:else if !plan.value}
			<Loader kind="breathe" size={18} label="Planning" />
		{:else if isCrunch(plan.value.mode)}
			<div class="crunch"><CrunchPlan {store} plan={plan.value} /></div>
		{:else}
			<Road {store} plan={plan.value} {examPassed} />
		{/if}
	</section>

	<section class="block" aria-label="Chapters">
		<h2 class="dx-label">Chapters</h2>
		<Chapters {store} />
	</section>

	<div class="progress"><InsightsContent {store} /></div>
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
		gap: 22px;
		padding: 20px 22px 40px;
	}
	.head {
		display: flex;
		align-items: baseline;
		flex-wrap: wrap;
		gap: 6px 18px;
	}
	.hero {
		padding: 22px 28px 18px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane-solid);
	}
	.block {
		display: grid;
		gap: 10px;
	}
	.crunch {
		position: relative;
		block-size: min(820px, calc(100vh - 80px));
	}
	.progress {
		padding-block-start: 14px;
		border-block-start: 1px solid var(--dx-line);
	}
	@media (max-width: 760px) {
		.page {
			padding-inline: 12px;
		}
		.hero {
			padding: 16px;
		}
	}
</style>
