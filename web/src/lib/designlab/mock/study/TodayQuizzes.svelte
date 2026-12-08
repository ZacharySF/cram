<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import Button from '#lib/dx/Button.svelte';
	import { QUIZZES, STATE_LABEL, pct } from './study.ts';

	/**
	 * The Quizzes screen today (routes/c/[id]/(shell)/quizzes/+page.svelte), static: the heading and its line, New
	 * quiz, then one bordered list row per quiz: kind chip, title, scope · count · date, state, score.
	 */
</script>

<section class="page dx-pane">
	<header class="head">
		<div>
			<h1 class="dx-title">Quizzes</h1>
			<p class="dx-soft">Checkpoints unlock what comes next. Practice and mock exams show what an exam would.</p>
		</div>
		<Button variant="secondary">{#snippet icon()}<Plus />{/snippet}New quiz</Button>
	</header>

	<ul class="list">
		{#each QUIZZES as q (q.id)}
			<li>
				<div class="row">
					<span class="kind dx-chip">{q.kind}</span>
					<span class="main">
						<span class="title">{q.title}</span>
						<span class="dx-label">{q.units.join(', ')} · {q.count} questions · {q.date}</span>
					</span>
					<span class="state" class:pass={q.state === 'passed'}>{STATE_LABEL[q.state]}</span>
					<span class="score num">{q.score === null ? '' : pct(q.score)}</span>
				</div>
			</li>
		{/each}
	</ul>
</section>

<style>
	.page {
		position: absolute;
		inset: 0;
		overflow: hidden;
		padding: 22px 24px;
		display: grid;
		align-content: start;
		gap: 20px;
	}
	h1,
	p {
		margin: 0;
	}
	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 12px;
	}
	.head p {
		margin-block-start: 6px;
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		border: 1px solid var(--dx-line);
	}
	.list li + li {
		border-block-start: 1px solid var(--dx-line);
	}
	.row {
		display: grid;
		grid-template-columns: 110px minmax(0, 1fr) auto 56px;
		align-items: center;
		gap: 14px;
		padding: 12px 14px;
		min-block-size: 56px;
	}
	.kind {
		justify-self: start;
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
	.score {
		text-align: end;
		font-family: var(--dx-mono);
		color: var(--dx-ink);
	}
</style>
