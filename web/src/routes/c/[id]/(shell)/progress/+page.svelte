<script lang="ts">
	import { page } from '$app/state';
	import CrunchPlan from '#lib/components/crunch/CrunchPlan.svelte';
	import Gauge from '#lib/components/exam/Gauge.svelte';
	import TopicRoad from '#lib/components/exam/TopicRoad.svelte';
	import InsightsContent from '#lib/components/insights/InsightsContent.svelte';
	import { live } from '#lib/api/events.svelte.ts';
	import { isCrunch } from '#lib/model.ts';
	import { examLine, status } from '#lib/plan.ts';
	import { comfort } from '#lib/comfort/comfort.svelte.ts';
	import { pct } from '#lib/format.ts';

	/**
	 * Exam prep: the exam as a road of topics (TopicRoad), the plan's status above it, a compact readiness gauge beside
	 * it, and how memory is holding (InsightsContent), folded shut under a one-line summary. Crunch mode shows its own
	 * plan in place of the road.
	 */
	const store = $derived(live.course(page.params.id ?? ''));
	const g = $derived(store.graph.value!);
	const plan = $derived(store.plan);
	const examPassed = $derived(g.course.examAt !== null && g.course.examAt < Date.now());
	const line = $derived(plan.value && !isCrunch(plan.value.mode) ? status(plan.value, examPassed, comfort.calm) : null);
	/** the folded memory section's one line: recall now and the week's reviews, once insights are in */
	const memoryLine = $derived.by(() => {
		const v = store.insights.value;
		if (!v) return 'Memory';
		const now = v.forecast[0]?.recall;
		return ['Memory', now === undefined ? null : `recall ${pct(now)}`, `${v.dueWeek} ${v.dueWeek === 1 ? 'review' : 'reviews'} this week`].filter(Boolean).join(' · ');
	});
</script>

<svelte:head><title>Exam prep · {g.course.title}</title></svelte:head>

<section class="page dx-pane">
	<header class="head">
		<h1 class="dx-title">Exam prep</h1>
		<span class="dx-soft">{examLine(g.course.examAt, g.course.examLabel || 'Exam', Date.now(), comfort.calm)}</span>
	</header>

	<div class="main">
		<section class="block" aria-label="Plan">
			{#if line}<p class="status {line.tone}" data-testid="plan-status">{line.text}</p>{/if}
			{#if plan.error && !plan.value}
				<div class="dx-error" role="alert"><span>Couldn’t make the plan: {plan.error}</span><button type="button" class="dx-link" onclick={() => plan.load()}>Try again</button></div>
			{/if}
			{#if plan.value && isCrunch(plan.value.mode)}
				<div class="crunch"><CrunchPlan {store} plan={plan.value} /></div>
			{:else}
				<TopicRoad {store} plan={plan.value ?? null} />
			{/if}
		</section>
		<aside class="meter" aria-label="Readiness">
			<Gauge readiness={g.readiness} units={g.units} />
		</aside>
	</div>

	<details class="progress">
		<summary class="dx-label">{memoryLine}</summary>
		<InsightsContent {store} />
	</details>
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
	.main {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 264px;
		align-items: start;
		gap: 24px;
	}
	.meter {
		padding: 14px 16px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane-solid);
	}
	.status {
		margin: 0;
		font-size: 15px;
		color: var(--dx-ink);
	}
	.status.ok,
	.status.done {
		color: var(--dx-accent-ink);
	}
	.status.ahead {
		color: var(--dx-a3);
	}
	.status.behind {
		color: var(--dx-a2);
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
	.progress summary {
		cursor: pointer;
		color: var(--dx-ink-3);
	}
	.progress[open] summary {
		margin-block-end: 14px;
	}
	@media (max-width: 760px) {
		.page {
			padding-inline: 12px;
		}
		.main {
			grid-template-columns: minmax(0, 1fr);
		}
		.meter {
			order: -1;
			justify-self: center;
			inline-size: min(100%, 280px);
		}
	}
</style>
