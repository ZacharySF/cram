<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import { page } from '$app/state';
	import Button from '#lib/dx/Button.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import { live } from '#lib/api/events.svelte.ts';
	import type { Quiz } from '#lib/api/bindings.ts';
	import { newQuiz } from '#lib/actions.ts';
	import { pct } from '#lib/format.ts';
	import { planning, quizKindLabel } from '#lib/model.ts';
	import DuelButton from '#lib/components/together/DuelButton.svelte';
	import { groupQuizzes, quizName, shortMeta } from './quizlist.ts';

	const store = $derived(live.course(page.params.id ?? ''));
	const g = $derived(store.graph.value!);
	$effect(() => store.quizzes.ensure());
	const agentOff = $derived(live.agent.value?.available === false);

	const groups = $derived(groupQuizzes(store.quizzes.value ?? []));
	const unitTitles = (q: Quiz) => q.config.unitIds.map((id) => g.units.find((u) => u.id === id)?.title ?? 'a removed unit');
	const meta = (q: Quiz, title: string) =>
		shortMeta({
			units: unitTitles(q),
			title,
			count: q.config.count,
			auto: planning(q),
			at: q.createdAt
		});
	const state = (q: Quiz) =>
		q.status === 'writing'
			? planning(q)
				? 'Planning the questions'
				: q.questions.length
					? `Being written, ${q.questions.length} of ${q.config.count}`
					: 'Being written'
			: q.status === 'ready'
				? 'Ready to take'
				: q.status === 'inProgress'
					? 'In progress'
					: q.status === 'grading'
						? 'Grading the written answers'
							: q.status === 'failed'
								? 'Couldn’t be written'
								: q.passed
									? 'Passed'
									: q.config.kind === 'checkpoint' || q.config.kind === 'placement'
										? 'Not yet'
										: 'Done';
</script>

<section class="page dx-pane">
	<header class="head">
		<h1 class="dx-title">Quizzes</h1>
		<span class="acts">
			<DuelButton courseId={store.id} />
			<Button variant="secondary" disabled={agentOff} onclick={() => newQuiz(store, 'practice', [])}>{#snippet icon()}<Plus />{/snippet}New quiz</Button>
		</span>
	</header>

	{#if store.quizzes.error && !store.quizzes.value}
		<div class="dx-error" role="alert"><span>Couldn’t load the quizzes: {store.quizzes.error}</span><button type="button" class="dx-link" onclick={() => store.quizzes.load()}>Try again</button></div>
	{:else if !store.quizzes.value}
		<Loader kind="breathe" size={18} label="Loading quizzes" />
	{:else if !store.quizzes.value.length}
		<div class="empty">
			<p class="dx-soft">No quizzes yet. Open a unit on the map and take its checkpoint, or make a practice quiz on anything.</p>
		</div>
	{:else}
		{#each groups as grp (grp.kind)}
			{@const label = quizKindLabel(grp.kind)}
			<section class="group" data-kind={grp.kind}>
				<h2 class="dx-label gh">{label} <span class="num">{grp.quizzes.length}</span></h2>
				<ul class="list">
					{#each grp.quizzes as q (q.id)}
						{@const title = quizName(q.title, label, unitTitles(q))}
						<li>
							<a class="row" href={`/c/${store.id}/quiz/${q.id}`}>
								<span class="main">
									<span class="title">{title}</span>
									<span class="dx-label">{meta(q, title)}</span>
								</span>
								<span class="state" class:pass={q.passed === true} class:quiet={q.status === 'ready'}>
									{#if q.status === 'writing' || q.status === 'grading'}<Loader kind="spiral" size={12} label={state(q)} />{/if}
									{state(q)}
								</span>
								<span class="score num">{q.score !== null && (q.status === 'done' || q.status === 'grading') ? pct(q.score) : ''}</span>
							</a>
						</li>
					{/each}
				</ul>
			</section>
		{/each}
	{/if}
</section>

<style>
	.page {
		position: absolute;
		inset: 0;
		overflow: auto;
		padding: 22px 24px;
		display: grid;
		align-content: start;
		gap: 20px;
	}
	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
	}
	.acts {
		display: flex;
		gap: 8px;
	}
	/* one theme colour per kind: heading, row edge and the lines between rows */
	.group {
		--k: var(--dx-chat);
		display: grid;
		gap: 8px;
	}
	.group[data-kind='practice'] {
		--k: var(--dx-accent);
	}
	.group[data-kind='checkpoint'] {
		--k: var(--dx-a3);
	}
	.group[data-kind='mock'] {
		--k: var(--dx-a2);
	}
	.group[data-kind='placement'] {
		--k: var(--dx-a1);
	}
	.gh {
		display: flex;
		align-items: baseline;
		gap: 8px;
		margin: 0;
		color: var(--k);
	}
	.gh .num {
		color: var(--dx-ink-3);
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		border-inline-start: 2px solid var(--k);
		border-block: 1px solid color-mix(in oklab, var(--k) 35%, transparent);
	}
	.list li + li {
		border-block-start: 1px solid color-mix(in oklab, var(--k) 22%, transparent);
	}
	.row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto 56px;
		align-items: center;
		gap: 14px;
		padding: 10px 14px;
		color: inherit;
	}
	.row:hover {
		background: color-mix(in oklab, var(--k) 10%, transparent);
		text-decoration: none;
	}
	.main {
		display: grid;
		gap: 2px;
		min-inline-size: 0;
	}
	.title {
		color: var(--dx-ink);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.state {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		font-size: 13px;
		color: var(--dx-ink-2);
	}
	.state.pass {
		color: var(--dx-accent-ink);
	}
	.state.quiet {
		color: var(--dx-ink-3);
	}
	.score {
		text-align: end;
		font-family: var(--dx-sans);
		font-variant-numeric: tabular-nums;
		color: var(--dx-ink);
	}
	@media (max-width: 760px) {
		.page {
			padding: 16px 12px;
		}
		.row {
			grid-template-columns: minmax(0, 1fr) auto;
			gap: 4px 10px;
		}
		.state {
			grid-row: 2;
			grid-column: 1;
		}
		.score {
			grid-row: 1 / span 2;
			grid-column: 2;
		}
	}
</style>
