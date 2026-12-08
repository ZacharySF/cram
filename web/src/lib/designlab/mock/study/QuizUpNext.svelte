<script lang="ts">
	import Flag from '@lucide/svelte/icons/flag';
	import PkButton from '../picked/PkButton.svelte';
	import QuizHead from './QuizHead.svelte';
	import { QUIZZES, STATE_LABEL, pct } from './study.ts';

	/**
	 * q25 C: the one quiz waiting, Chain rule's checkpoint, as a big card with Start; the history below it as quiet
	 * rows (title, state, score, date) with no borders but a hairline between.
	 */
	const up = QUIZZES.find((q) => q.state === 'ready')!;
	const history = QUIZZES.filter((q) => q !== up);
</script>

<section class="screen pk-pane">
	<QuizHead />
	<div class="col">
		<article class="next">
			<span class="icon"><Flag /></span>
			<div class="what">
				<span class="pk-label">Up next</span>
				<h2 class="pk-title">{up.title}</h2>
				<p class="pk-soft">{up.count} questions · about 10 minutes · pass it to master Chain rule, one of the two steps to Lagrange multipliers.</p>
			</div>
			<PkButton variant="primary" size="lg">Start</PkButton>
		</article>

		<section class="history">
			<h3 class="pk-label">Earlier</h3>
			<ul>
				{#each history as q (q.id)}
					<li>
						<span class="t">{q.title}</span>
						<span class="s" class:pass={q.state === 'passed'}>{STATE_LABEL[q.state]}</span>
						<span class="num">{q.score === null ? '' : pct(q.score)}</span>
						<span class="d pk-faint">{q.date}</span>
					</li>
				{/each}
			</ul>
		</section>
	</div>
</section>

<style>
	.screen {
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		gap: 30px;
		padding: 32px 36px;
		overflow: hidden;
	}
	p,
	h2,
	h3,
	ul {
		margin: 0;
	}
	.col {
		display: grid;
		align-content: start;
		gap: 36px;
		inline-size: min(880px, 100%);
	}
	.next {
		position: relative;
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: 24px;
		padding: 30px 32px;
		border: 1px solid color-mix(in oklch, var(--dx-accent) 70%, var(--dx-pane-solid));
		background: var(--dx-pane-solid);
	}
	.icon {
		display: inline-grid;
		place-items: center;
		inline-size: 56px;
		block-size: 56px;
		border-radius: 999px;
		background: color-mix(in oklch, var(--dx-accent) 20%, transparent);
		color: var(--dx-ink);
		align-self: start;
	}
	.icon :global(svg) {
		inline-size: 24px;
		block-size: 24px;
	}
	.what {
		display: grid;
		gap: 8px;
	}
	.what .pk-title {
		font-size: 28px;
	}
	.what p {
		max-inline-size: 52ch;
	}
	.history {
		display: grid;
		gap: 8px;
	}
	.history ul {
		list-style: none;
		padding: 0;
	}
	.history li {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 110px 56px 110px;
		align-items: center;
		gap: 16px;
		min-block-size: 46px;
		border-block-end: 1px solid var(--dx-line);
		color: var(--dx-ink-2);
		font-size: 14.5px;
	}
	.t {
		color: var(--dx-ink);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.s {
		font-size: 13px;
	}
	.s.pass {
		color: var(--dx-accent-ink);
	}
	.num {
		text-align: end;
		font-variant-numeric: tabular-nums;
		color: var(--dx-ink);
	}
	.d {
		text-align: end;
		font-size: 13px;
	}
</style>
