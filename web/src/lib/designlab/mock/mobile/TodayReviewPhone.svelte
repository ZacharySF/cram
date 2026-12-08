<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import Button from '#lib/dx/Button.svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import Markdown from '#lib/components/Markdown.svelte';
	import ConfidenceRail from '#lib/components/study/ConfidenceRail.svelte';
	import { RATING_LABEL } from '#lib/model.ts';
	import type { Rating } from '#lib/api/bindings.ts';
	import { CARD, COURSE } from '../data.ts';

	/**
	 * The review focus today at 390px (routes/c/[id]/review/+page.svelte's ≤600px rule: the stage 2vh from the top,
	 * the card padded 18/16/20, the front at 18px, the four keys two by two), static. Before the answer: the
	 * confidence rail and Show the answer; after: the back, why, and the rating keys with their return times.
	 */
	let { revealed = false }: { revealed?: boolean } = $props();

	const KEYS: { rating: Rating; key: string; minor: boolean; when: string }[] = [
		{ rating: 'again', key: '1', minor: false, when: 'again soon' },
		{ rating: 'good', key: '2', minor: false, when: 'back in 3 days' },
		{ rating: 'hard', key: 'shift 1', minor: true, when: 'back in 1 day' },
		{ rating: 'easy', key: 'shift 2', minor: true, when: 'back in 8 days' }
	];
	const progress = CARD.done / CARD.total;
</script>

<div class="focus">
	<div class="progress"><div class="bar" style:inline-size={`${progress * 100}%`}><DitherFill ramp="right" from={0.3} to={1} cell={2} colors={ink.sweep} /></div></div>
	<header class="top">
		<span class="dx-icon"><X /></span>
		<span class="dx-label">{COURSE.title} · review</span>
	</header>

	<main class="stage">
		<article class="card dx-pane">
			<p class="dx-label meta">{CARD.unit} · at the forgetting point</p>
			<div class="front"><Markdown text={CARD.front} /></div>
			{#if !revealed}
				<ConfidenceRail value="sure" label="How sure are you, before you look?" />
				<div class="row">
					<Button variant="secondary">Show the answer</Button>
					<span class="dx-label">or press space</span>
				</div>
			{:else}
				<div class="back">
					<div class="answertext"><Markdown text={CARD.back} /></div>
					<div class="why"><span class="dx-label">Why</span><Markdown text={CARD.why} /></div>
				</div>
			{/if}
		</article>

		{#if revealed}
			<div class="keys" role="group" aria-label="How well did you remember?">
				{#each KEYS as k (k.rating)}
					<span class="key" class:minor={k.minor}>
						<span class="name">{RATING_LABEL[k.rating]}</span>
						<kbd>{k.key}</kbd>
						<span class="when dx-label">{k.when}</span>
					</span>
				{/each}
			</div>
		{/if}
	</main>
</div>

<style>
	.focus {
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-rows: auto auto 1fr;
		align-content: start;
	}
	.progress {
		position: relative;
		block-size: 4px;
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
		padding: 8px 10px;
		min-inline-size: 0;
	}
	.top .dx-label {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.stage {
		display: grid;
		justify-items: center;
		align-content: start;
		gap: 14px;
		padding: 17px 16px 48px;
	}
	.card {
		inline-size: 100%;
		display: grid;
		gap: 20px;
		padding: 18px 16px 20px;
		background: var(--dx-pane-solid);
	}
	.meta {
		margin: 0 0 -6px;
	}
	.front {
		font-size: 18px;
		line-height: 1.45;
		color: var(--dx-ink);
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px;
	}
	.back {
		display: grid;
		gap: 14px;
		padding-block-start: 18px;
		border-block-start: 1px solid var(--dx-line-2);
	}
	.answertext {
		font-size: 18px;
		color: var(--dx-ink);
	}
	.why {
		display: grid;
		gap: 4px;
		font-size: 14.5px;
		color: var(--dx-ink-2);
	}
	.keys {
		inline-size: 100%;
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 6px;
		padding: 8px;
		border: 1px solid var(--dx-line);
		background: var(--dx-sunk);
	}
	.key {
		display: grid;
		justify-items: center;
		gap: 4px;
		padding: 10px 6px 8px;
		min-block-size: 64px;
		background: var(--dx-pane-solid);
		border: 1px solid var(--dx-line-2);
		border-block-end-width: 3px;
	}
	.key .name {
		font-size: 15px;
		font-weight: 600;
		color: var(--dx-ink);
	}
	.key.minor .name {
		font-weight: 500;
		color: var(--dx-ink-2);
	}
	.when {
		font-size: 10.5px;
	}
</style>
