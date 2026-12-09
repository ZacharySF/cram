<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { cssVars, ink } from '#lib/dx/theme.svelte.ts';
	import Markdown from '#lib/components/Markdown.svelte';
	import ConfidenceRail from '#lib/components/study/ConfidenceRail.svelte';
	import { RATING_LABEL } from '#lib/model.ts';
	import type { Rating } from '#lib/api/bindings.ts';
	import FieldFill from '../FieldFill.svelte';
	import { CARD, COURSE } from '../data.ts';

	/**
	 * q7 D: today's review (TodayReview) grown to fill the page. Same pieces and look (root field, dithered progress
	 * line, square card, the real confidence rail, mono key labels), but the card spans the page, the question is at
	 * title size, answer and why at large body size, the rail runs the card's width, and the four rating keys are a
	 * full-width row of big keys.
	 */
	const KEYS: { rating: Rating; key: string; minor: boolean; when: string }[] = [
		{ rating: 'again', key: '1', minor: false, when: 'again soon' },
		{ rating: 'good', key: '2', minor: false, when: 'back in 3 days' },
		{ rating: 'hard', key: 'shift 1', minor: true, when: 'back in 1 day' },
		{ rating: 'easy', key: 'shift 2', minor: true, when: 'back in 8 days' }
	];
	const progress = CARD.done / CARD.total;
</script>

<div class="dx review" style={cssVars()}>
	<FieldFill />
	<div class="focus">
		<div class="progress" role="progressbar" aria-label="Session progress" aria-valuemin={0} aria-valuemax={CARD.total} aria-valuenow={CARD.done}>
			<div class="bar" style:inline-size={`${progress * 100}%`}><DitherFill ramp="right" from={0.3} to={1} cell={2} colors={ink.sweep} /></div>
		</div>
		<header class="top">
			<span class="dx-icon"><X /></span>
			<span class="dx-label">{COURSE.title} · review</span>
			<span class="grow"></span>
			<span class="dx-label num">{CARD.done} / {CARD.total}</span>
		</header>

		<main class="stage">
			<article class="card dx-pane">
				<p class="dx-label meta">{CARD.unit} · at the forgetting point</p>
				<div class="front"><Markdown text={CARD.front} /></div>
				<div class="rail"><ConfidenceRail value="sure" readonly label="How sure are you, before you look?" /></div>
				<div class="back">
					<div class="answertext"><Markdown text={CARD.back} /></div>
					<div class="why"><span class="dx-label">Why</span><Markdown text={CARD.why} /></div>
				</div>
			</article>

			<div class="keys" role="group" aria-label="How well did you remember?">
				{#each KEYS as k (k.rating)}
					<span class="key" class:minor={k.minor}>
						<span class="name">{RATING_LABEL[k.rating]}</span>
						<kbd>{k.key}</kbd>
						<span class="when dx-label">{k.when}</span>
					</span>
				{/each}
			</div>
		</main>
	</div>
</div>

<style>
	.review {
		position: relative;
		overflow: hidden;
		background: var(--dx-ground);
		color: var(--dx-ink);
		font-family: var(--dx-sans);
	}
	.focus {
		position: relative;
		z-index: 1;
		block-size: 100%;
		display: grid;
		grid-template-rows: auto auto 1fr;
	}
	.progress {
		position: relative;
		block-size: 6px;
		background: var(--dx-line);
	}
	.bar {
		position: absolute;
		inset-block: 0;
		inset-inline-start: 0;
	}
	.top {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 10px 14px;
	}
	.top .dx-label {
		font-size: 12.5px;
	}
	.grow {
		flex: 1;
	}
	.stage {
		min-block-size: 0;
		display: grid;
		grid-template-rows: minmax(0, 1fr) auto;
		gap: 10px;
		padding: 18px 96px 40px;
	}
	.card {
		display: grid;
		align-content: center;
		gap: 30px;
		padding: 40px 56px 44px;
		background: var(--dx-pane-solid);
	}
	.meta {
		margin: 0 0 -14px;
		font-size: 13px;
	}
	.front {
		font-size: 40px;
		line-height: 1.25;
		letter-spacing: -0.01em;
		color: var(--dx-ink);
	}
	/* the real rail, stretched across the card with bigger stops */
	.rail :global(.rail) {
		max-inline-size: none;
		gap: 10px;
	}
	.rail :global(.rail .head) {
		font-size: 12.5px;
	}
	.rail :global(.rail .track) {
		block-size: 10px;
		margin-inline: 10px;
	}
	.rail :global(.rail .tick) {
		inset-block-start: -6px;
		inline-size: 13px;
		block-size: 20px;
		margin-inline-start: -6.5px;
	}
	.rail :global(.rail button) {
		min-block-size: 40px;
		padding: 0 12px;
		font-size: 14px;
	}
	.back {
		display: grid;
		gap: 20px;
		padding-block-start: 30px;
		border-block-start: 1px solid var(--dx-line-2);
	}
	.answertext {
		font-size: 30px;
		line-height: 1.4;
		color: var(--dx-ink);
	}
	.why {
		display: grid;
		gap: 8px;
		font-size: 20px;
		line-height: 1.5;
		color: var(--dx-ink-2);
	}
	.why .dx-label {
		font-size: 12.5px;
	}
	.keys {
		display: grid;
		grid-template-columns: 1fr 1fr 0.8fr 0.8fr;
		gap: 8px;
		padding: 10px;
		border: 1px solid var(--dx-line);
		background: var(--dx-sunk);
	}
	.key {
		display: grid;
		justify-items: center;
		align-content: center;
		gap: 8px;
		padding: 16px 10px 14px;
		min-block-size: 116px;
		background: var(--dx-pane-solid);
		border: 1px solid var(--dx-line-2);
		border-block-end-width: 4px;
	}
	.key .name {
		font-size: 22px;
		font-weight: 600;
		color: var(--dx-ink);
	}
	.key.minor .name {
		font-weight: 500;
		color: var(--dx-ink-2);
	}
	.key kbd {
		font-size: 13px;
	}
	.when {
		font-size: 12.5px;
	}
</style>
