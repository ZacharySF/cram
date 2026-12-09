<script lang="ts">
	import PkButton from '../picked/PkButton.svelte';
	import QuizHead from './QuizHead.svelte';
	import Ring from './Ring.svelte';
	import { QUIZZES, STATE_LABEL, pct } from './study.ts';

	/**
	 * q25 A: one card per quiz in a four-column grid. Each card has its score ring (dashed and empty while it waits),
	 * its kind and state, its units as dotted chips, and when it was taken; the waiting one carries Start.
	 */
</script>

<section class="screen pk-pane">
	<QuizHead />
	<ul class="grid">
		{#each QUIZZES as q (q.id)}
			<li class="card" class:waiting={q.state === 'ready'}>
				<div class="top">
					<Ring value={q.score} size={76} stroke={5} tone={q.score !== null && q.score >= 0.7 ? 'var(--dx-accent)' : 'var(--dx-a2)'}>
						<span class="score">{q.score === null ? '—' : pct(q.score)}</span>
					</Ring>
					<span class="state" class:pass={q.state === 'passed'}>{STATE_LABEL[q.state]}</span>
				</div>
				<div class="what">
					<h2 class="pk-h3">{q.kind}</h2>
					<div class="chips">{#each q.units as u (u)}<span class="pk-chip">{u}</span>{/each}</div>
				</div>
				<div class="foot">
					{#if q.state === 'ready'}
						<span class="pk-faint">{q.count} questions · made today</span>
						<PkButton variant="primary" size="sm">Start</PkButton>
					{:else}
						<span class="pk-faint">Taken {q.date}</span>
					{/if}
				</div>
			</li>
		{/each}
	</ul>
</section>

<style>
	.screen {
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		gap: 28px;
		padding: 32px 36px;
		overflow: hidden;
	}
	.grid {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		grid-auto-rows: minmax(0, 300px);
		gap: 12px;
		align-content: start;
	}
	.card {
		display: grid;
		grid-template-rows: auto 1fr auto;
		gap: 18px;
		padding: 20px 20px 18px;
		border: 1px solid var(--dx-line);
		background: var(--dx-pane-solid);
		min-block-size: 0;
	}
	.card.waiting {
		border-color: color-mix(in oklch, var(--dx-accent) 70%, var(--dx-pane-solid));
	}
	.top {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
	}
	.score {
		font: 400 17px / 1 var(--pk-ui);
		font-variant-numeric: tabular-nums;
	}
	.state {
		color: var(--dx-ink-2);
		font: 600 12.5px / 1.3 var(--pk-ui);
	}
	.state.pass {
		color: var(--dx-accent-ink);
	}
	.what {
		display: grid;
		align-content: start;
		gap: 10px;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		min-block-size: 28px;
		font-size: 13px;
	}
</style>
