<script lang="ts">
	import PkSegment from '../people/sharing/PkSegment.svelte';
	import QuizHead from './QuizHead.svelte';
	import { QUIZZES, STATE_LABEL, pct } from './study.ts';

	/**
	 * q25 B: a compact table. Filters (Waiting · Taken · All, All chosen) above it, New quiz at the top right; one
	 * 48px row per quiz with kind, units, score, date and state.
	 */
	const waiting = QUIZZES.filter((q) => q.state === 'ready').length;
	const FILTERS = [
		{ value: 'waiting', label: `Waiting · ${waiting}` },
		{ value: 'taken', label: `Taken · ${QUIZZES.length - waiting}` },
		{ value: 'all', label: `All · ${QUIZZES.length}` }
	];
</script>

<section class="screen pk-pane">
	<QuizHead />
	<div class="tools"><PkSegment options={FILTERS} value="all" /></div>
	<table>
		<thead>
			<tr>
				<th class="pk-label">Quiz</th>
				<th class="pk-label">Units</th>
				<th class="pk-label num">Score</th>
				<th class="pk-label">Date</th>
				<th class="pk-label">State</th>
			</tr>
		</thead>
		<tbody>
			{#each QUIZZES as q (q.id)}
				<tr class:waiting={q.state === 'ready'}>
					<td class="kind">{q.kind}<span class="pk-faint">&nbsp;· {q.count} questions</span></td>
					<td><span class="chips">{#each q.units as u (u)}<span class="pk-chip">{u}</span>{/each}</span></td>
					<td class="num score">{q.score === null ? '—' : pct(q.score)}</td>
					<td class="pk-soft">{q.date}</td>
					<td><span class="state {q.state}"><span class="pk-dot"></span>{STATE_LABEL[q.state]}</span></td>
				</tr>
			{/each}
		</tbody>
	</table>
</section>

<style>
	.screen {
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-rows: auto auto minmax(0, 1fr);
		align-content: start;
		gap: 22px;
		padding: 32px 36px;
		overflow: hidden;
	}
	.tools {
		display: flex;
		margin-block-start: 6px;
	}
	table {
		inline-size: 100%;
		border-collapse: collapse;
		align-self: start;
		font-size: 14px;
	}
	th {
		padding: 0 14px 10px;
		text-align: start;
		border-block-end: 1px solid var(--dx-line-2);
	}
	td {
		block-size: 50px;
		padding: 0 14px;
		border-block-end: 1px solid var(--dx-line);
		white-space: nowrap;
	}
	th:first-child,
	td:first-child {
		padding-inline-start: 4px;
	}
	.num {
		text-align: end;
	}
	.kind {
		font-weight: 600;
	}
	.kind .pk-faint {
		font-weight: 400;
	}
	.chips {
		display: inline-flex;
		gap: 6px;
	}
	.score {
		font-variant-numeric: tabular-nums;
		font-size: 15px;
	}
	.state {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		color: var(--dx-ink-2);
	}
	.state.passed {
		--tone: var(--dx-accent);
	}
	.state.notyet,
	.state.done {
		--tone: var(--dx-a2);
	}
	.state.ready {
		--tone: var(--dx-ink);
		color: var(--dx-ink);
		font-weight: 600;
	}
	tr.waiting td {
		background: color-mix(in oklch, var(--dx-accent) 7%, transparent);
	}
</style>
