<script lang="ts">
	import { page } from '$app/state';
	import CrunchPlan from '#lib/components/crunch/CrunchPlan.svelte';
	import MeterCard from '#lib/components/exam/MeterCard.svelte';
	import TopicRoad from '#lib/components/exam/TopicRoad.svelte';
	import { live } from '#lib/api/events.svelte.ts';
	import { isCrunch } from '#lib/model.ts';
	import { examLine, status } from '#lib/plan.ts';
	import { comfort } from '#lib/comfort/comfort.svelte.ts';

	/**
	 * Exam prep: under the title line a band with the meter (readiness and how memory is holding, MeterCard) beside the
	 * plan's status and today's list; under it, the main thing, the exam as a road of topics (TopicRoad) at full width.
	 * Crunch mode shows its own plan in place of the road.
	 */
	const store = $derived(live.course(page.params.id ?? ''));
	const g = $derived(store.graph.value!);
	const plan = $derived(store.plan);
	const examPassed = $derived(g.course.examAt !== null && g.course.examAt < Date.now());
	const crunch = $derived(plan.value !== undefined && isCrunch(plan.value.mode));
	const line = $derived(plan.value && !crunch ? status(plan.value, examPassed, comfort.calm) : null);
	/** today's steps, in the plan's order; crunch mode lists its own */
	const today = $derived(crunch ? [] : (plan.value?.days[0]?.items.filter((i) => i.kind !== 'rest') ?? []));
	const planError = $derived(plan.error && !plan.value);
</script>

<svelte:head><title>Exam prep · {g.course.title}</title></svelte:head>

<section class="page dx-pane">
	<header class="head">
		<h1 class="dx-title">Exam prep</h1>
		<span class="dx-soft">{examLine(g.course.examAt, g.course.examLabel || 'Exam', Date.now(), comfort.calm)}</span>
	</header>

	<section class="band">
		<MeterCard {store} />
		{#if line || planError || today.length}
			<section class="plan" aria-label="Plan">
				{#if line}<p class="status {line.tone}" data-testid="plan-status">{line.text}</p>{/if}
				{#if planError}
					<div class="dx-error" role="alert"><span>Couldn’t make the plan: {plan.error}</span><button type="button" class="dx-link" onclick={() => plan.load()}>Try again</button></div>
				{/if}
				{#if today.length}
					<div class="today">
						<span class="dx-label">Today</span>
						<ol>
							{#each today as it, i (i)}<li class:done={it.done} title={it.title}>{it.title}</li>{/each}
						</ol>
					</div>
				{/if}
			</section>
		{/if}
	</section>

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
		container-type: inline-size;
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
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(240px, 0.5fr);
		align-items: center;
		gap: 18px 32px;
		padding: 18px 22px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-sunk);
	}
	.band:not(:has(.plan)) {
		grid-template-columns: minmax(0, 1fr);
	}
	.plan {
		display: grid;
		align-content: center;
		gap: 12px;
		min-inline-size: 0;
		padding-inline-start: 32px;
		border-inline-start: 1px solid var(--dx-line);
		align-self: stretch;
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
	.today {
		display: grid;
		gap: 6px;
	}
	.today ol {
		display: grid;
		gap: 3px;
		margin: 0;
		padding-inline-start: 18px;
		font-size: 13px;
		color: var(--dx-ink-2);
	}
	.today li {
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
	}
	.today li.done {
		text-decoration: line-through;
		color: var(--dx-ink-3);
	}
	.crunch {
		position: relative;
		block-size: min(820px, calc(100vh - 80px));
	}
	/* too narrow for the two side by side: the meter, then the status and today's list under it */
	@container (max-width: 900px) {
		.band {
			grid-template-columns: minmax(0, 1fr);
		}
		.plan {
			padding: 16px 0 0;
			border-inline-start: 0;
			border-block-start: 1px solid var(--dx-line);
		}
		.today ol {
			grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
			column-gap: 28px;
		}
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
