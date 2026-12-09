<script lang="ts">
	import Markdown from '#lib/components/Markdown.svelte';
	import PkButton from '../picked/PkButton.svelte';
	import ResultsFrame from './ResultsFrame.svelte';
	import { MISSES, RESULT, pct } from './study.ts';

	/**
	 * q26 C: the tutor sums the quiz up in three sentences, then one button, "Review these 3 now" (the three misses,
	 * listed small under it). The score is one quiet line; every answer stays a link away.
	 */
	const SAID = [
		'You have partial derivatives themselves down: all three were right, and you were sure of them.',
		'The tangent plane and the linearization slipped, and they are the same idea: $z = f(a,b) + f_x\\,(x-a) + f_y\\,(y-b)$.',
		'On the chain rule you set it up right but lost a term when you put in $t = 0$.'
	];
</script>

<ResultsFrame width={640}>
	<div class="col">
		<p class="score pk-soft">{pct(RESULT.score)} · {RESULT.right} of {RESULT.questions.length} right</p>
		<div class="who">
			<span class="pk-avatar" style:--tone="var(--dx-accent)">t</span>
			<span class="pk-h3">Tutor</span>
		</div>
		<div class="said">
			{#each SAID as s, i (i)}<p><Markdown text={s} inline /></p>{/each}
		</div>
		<div class="go">
			<PkButton variant="primary" size="lg">Review these 3 now</PkButton>
			<ul class="pk-faint">
				{#each MISSES as m (m.n)}<li><Markdown text={m.prompt} inline /></li>{/each}
			</ul>
		</div>
		<p class="all pk-faint">See every answer</p>
	</div>
</ResultsFrame>

<style>
	.col {
		display: grid;
		justify-items: start;
		gap: 28px;
		padding-block-start: 64px;
	}
	p,
	ul {
		margin: 0;
	}
	.score {
		font-size: 14px;
	}
	.who {
		display: flex;
		align-items: center;
		gap: 12px;
		margin-block-end: -10px;
	}
	.said {
		display: grid;
		gap: 14px;
		font: 400 22px / 1.5 var(--pk-ui);
		letter-spacing: -0.01em;
		text-wrap: pretty;
	}
	.go {
		display: grid;
		justify-items: start;
		gap: 14px;
		padding-block-start: 8px;
	}
	.go ul {
		list-style: none;
		padding: 0;
		display: grid;
		gap: 4px;
		font-size: 13px;
	}
	.go li::before {
		content: '·';
		margin-inline-end: 8px;
	}
	.all {
		font-size: 13.5px;
		text-decoration: underline dotted;
		text-underline-offset: 0.25em;
	}
</style>
