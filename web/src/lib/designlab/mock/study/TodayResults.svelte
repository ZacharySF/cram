<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import Button from '#lib/dx/Button.svelte';
	import Meter from '#lib/dx/Meter.svelte';
	import { cssVars } from '#lib/dx/theme.svelte.ts';
	import Markdown from '#lib/components/Markdown.svelte';
	import FieldFill from '../FieldFill.svelte';
	import { OBJECTIVES, RESULT, confWord, pct } from './study.ts';

	/**
	 * Quiz results today (routes/c/[id]/quiz/[qid]/+page.svelte, the finished state), static: the leave icon and
	 * kind · title, the score pane (pixel score, pass mark, meter, outcome line, Make cards, Retake, Back to the map),
	 * By objective, then every question as a pane with verdict, prompt, You / Answer and Why.
	 */
</script>

<div class="dx results-today" style={cssVars()}>
	<FieldFill />
	<div class="focus">
		<div class="progress" aria-hidden="true"></div>
		<header class="top">
			<span class="dx-icon"><X /></span>
			<span class="dx-label">{RESULT.kind} · {RESULT.title}</span>
		</header>

		<main class="stage">
			<section class="results">
				<header class="score dx-pane">
					<div class="big">
						<span class="dx-pixel num">{pct(RESULT.score)}</span>
						<span class="dx-label">pass mark {pct(RESULT.passMark)}</span>
					</div>
					<Meter value={RESULT.score} mark={RESULT.passMark} height={10} label="Score against the pass mark" />
					<div class="outcome"><p>Below the pass mark this time. The misses below show where.</p></div>
					<div class="row">
						<Button variant="secondary">Make cards from my misses</Button>
						<Button variant="quiet">Retake</Button>
						<span class="back">Back to the map</span>
					</div>
				</header>

				<section class="objs dx-pane">
					<h2 class="dx-label">By objective</h2>
					{#each OBJECTIVES as o (o.objective)}
						<div class="obj">
							<span class="otext"><Markdown text={o.objective} inline /></span>
							<Meter value={o.score} label={o.objective} />
							<span class="dx-label num">{pct(o.score)}</span>
						</div>
					{/each}
				</section>

				<ol class="review">
					{#each RESULT.questions as qq, i (i)}
						<li class="dx-pane" class:good={qq.right}>
							<p class="dx-label">{i + 1} · {qq.right ? 'Right' : 'Not this time'} · you were {confWord(qq.conf)}</p>
							<div class="prompt"><Markdown text={qq.prompt} /></div>
							<div class="pair">
								<div><span class="dx-label">You</span><Markdown text={qq.you} /></div>
								<div><span class="dx-label">Answer</span><Markdown text={qq.answer} /></div>
							</div>
							<div class="note"><span class="dx-label">Why</span><Markdown text={qq.why} /></div>
						</li>
					{/each}
				</ol>
			</section>
		</main>
	</div>
</div>

<style>
	.results-today {
		position: relative;
		overflow: hidden;
		block-size: 100%;
		background: var(--dx-ground);
		color: var(--dx-ink);
		font-family: var(--dx-sans);
	}
	p,
	h2 {
		margin: 0;
	}
	.focus {
		position: relative;
		z-index: 1;
		block-size: 100%;
		display: grid;
		grid-template-rows: auto auto 1fr;
	}
	.progress {
		block-size: 4px;
		background: var(--dx-line);
	}
	.top {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 8px 12px;
	}
	.stage {
		display: grid;
		justify-items: center;
		align-content: start;
		gap: 16px;
		padding: 45px 16px 64px;
		min-block-size: 0;
		overflow: hidden;
	}
	.results {
		inline-size: min(760px, 100%);
		display: grid;
		gap: 12px;
	}
	.score {
		display: grid;
		gap: 14px;
		padding: 22px 24px;
	}
	.big {
		display: flex;
		align-items: baseline;
		gap: 14px;
	}
	.big .dx-pixel {
		font-size: 56px;
		line-height: 1;
	}
	.outcome {
		font-size: 15px;
		color: var(--dx-ink-2);
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px;
	}
	.back {
		font-family: var(--dx-mono);
		font-size: 12px;
		color: var(--dx-accent-ink);
	}
	.objs {
		display: grid;
		gap: 10px;
		padding: 16px 18px;
	}
	.obj {
		display: grid;
		grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr) 4ch;
		align-items: center;
		gap: 12px;
		font-size: 13.5px;
	}
	.review {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 6px;
	}
	.review li {
		display: grid;
		gap: 10px;
		padding: 14px 16px;
	}
	.review li.good {
		border-color: color-mix(in oklch, var(--dx-accent) 35%, var(--dx-line));
	}
	.prompt {
		font-size: 15px;
		line-height: 1.45;
	}
	.pair {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 12px;
		font-size: 14px;
	}
	.pair > div,
	.note {
		display: grid;
		gap: 3px;
		align-content: start;
	}
	.note {
		font-size: 14.5px;
		color: var(--dx-ink-2);
	}
</style>
