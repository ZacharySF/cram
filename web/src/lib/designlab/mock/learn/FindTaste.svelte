<script lang="ts">
	import MessageCircleQuestionMark from '@lucide/svelte/icons/message-circle-question-mark';
	import ListOrdered from '@lucide/svelte/icons/list-ordered';
	import ImageIcon from '@lucide/svelte/icons/image';
	import Lightbulb from '@lucide/svelte/icons/lightbulb';
	import Check from '@lucide/svelte/icons/check';
	import Heart from '@lucide/svelte/icons/heart';
	import Target from '@lucide/svelte/icons/target';
	import Timer from '@lucide/svelte/icons/timer';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Markdown from '#lib/components/Markdown.svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import PkFrame from '../picked/PkFrame.svelte';
	import PkButton from '../picked/PkButton.svelte';
	import ProbeBar from '../create/probe/ProbeBar.svelte';
	import ProbeSteps from '../create/probe/ProbeSteps.svelte';
	import BigChoice from '../create/probe/BigChoice.svelte';
	import Gears from './parts/Gears.svelte';
	import { CHECK, DIALS, RESULT, TASTE_TOPIC, TELLINGS, type Telling } from './learn.ts';

	/**
	 * q46 A, taste test: the chain rule told four ways side by side (a question first, one worked example, the
	 * three-gear picture, an exchange-rate analogy). The learner has marked the picture as what clicked; below, the
	 * one check question with their right answer picked, and the line that sets liking against learning: the
	 * picture was liked, the question first is what stuck. Step 2 of 5, about three minutes, Skip the lab.
	 */
	const ICON = { question: MessageCircleQuestionMark, example: ListOrdered, picture: ImageIcon, story: Lightbulb };
	const told = (id: Telling['id']) => TELLINGS.find((t) => t.id === id)!;
	const liked = told(RESULT.taste.liked);
	const stuck = told(RESULT.taste.stuck);
	const dial = (id: string) => DIALS.find((d) => d.id === id)!;
	const MOVES = [
		{ d: dial('start'), to: dial('start').high.label },
		{ d: dial('see'), to: dial('see').high.label }
	];
</script>

<PkFrame>
	<div class="screen">
		<ProbeBar title="Find how you learn">
			{#snippet end()}<PkButton variant="quiet">Skip the lab</PkButton>{/snippet}
		</ProbeBar>

		<main class="col">
			<div class="head">
				<ProbeSteps at={2} total={5} found={['mastered']} label="steps" />
				<span class="time pk-faint"><Timer size={15} aria-hidden="true" />About {RESULT.minutes} minutes · 2 left</span>
			</div>

			<header class="intro">
				<span class="eyebrow">Taste test · one idea, four tellings</span>
				<h1 class="pk-title">{TASTE_TOPIC}, four ways</h1>
				<p class="pk-soft">Read all four and mark the one that clicked. Then one check shows which one actually stuck.</p>
			</header>

			<section class="tellings">
				{#each TELLINGS as t, i (t.id)}
					{@const Icon = ICON[t.id]}
					{@const isLiked = t.id === liked.id}
					{@const isStuck = t.id === stuck.id}
					<article class="tell pk-pane" class:liked={isLiked}>
						{#if isLiked}
							<span class="glow" aria-hidden="true"><DitherFill ramp="up" from={-0.7} to={0.3} cell={3} colors={[ink.accent]} /></span>
						{/if}
						<header class="tell-head">
							<span class="kind"><Icon size={16} aria-hidden="true" />{t.label}</span>
							<span class="pk-kbd">{i + 1}</span>
						</header>
						{#if t.id === 'picture'}<div class="figure"><Gears width={210} /></div>{/if}
						<div class="text"><Markdown text={t.text} /></div>
						<footer class="tell-foot">
							{#if isLiked}
								<span class="mark on"><Check size={15} aria-hidden="true" />Clicked</span>
							{:else}
								<span class="mark">This clicked</span>
							{/if}
							{#if isStuck}<span class="stuck"><Target size={13} aria-hidden="true" />Stuck</span>{/if}
						</footer>
					</article>
				{/each}
			</section>

			<section class="check pk-raised">
				<div class="ask">
					<div class="ask-head">
						<span class="eyebrow">Now one check</span>
						<span class="right"><Check size={14} aria-hidden="true" />Right · 11 s</span>
					</div>
					<div class="prompt"><Markdown text={CHECK.prompt} /></div>
					<div class="choices">
						{#each CHECK.choices as c, i (c)}
							<BigChoice text={c} key={String.fromCharCode(65 + i)} state={i === CHECK.right ? 'picked' : 'rest'} />
						{/each}
					</div>
				</div>

				<aside class="verdict">
					<dl class="pair">
						<div class="row">
							<dt><Heart size={15} aria-hidden="true" />You liked</dt>
							<dd><i class="pip like"></i>{liked.label}</dd>
						</div>
						<div class="row">
							<dt><Target size={15} aria-hidden="true" />What stuck</dt>
							<dd><i class="pip stick"></i>{stuck.label}</dd>
						</div>
					</dl>
					<div class="why pk-soft">
						<Markdown text={'You solved it by chaining the rates, $5 \\times 3$: the move the question card had you find yourself. So your tutor asks first, and draws the picture beside it.'} />
					</div>
					<p class="moves pk-faint">
						Moves two dials: {#each MOVES as m, i (m.d.id)}{#if i}<span class="sep">·</span>{/if}<b>{m.d.name}</b> → {m.to}{/each}
					</p>
					<footer class="verdict-foot">
						<span class="pk-faint">We measure what sticks, not just what you like.</span>
						<PkButton variant="primary" icon={ArrowRight}>Next</PkButton>
					</footer>
				</aside>
			</section>
		</main>
	</div>
</PkFrame>

<style>
	.screen {
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-rows: auto 1fr;
		gap: 6px;
		padding: 6px;
	}
	.col {
		display: grid;
		align-content: center;
		gap: 16px;
		inline-size: 1300px;
		justify-self: center;
		min-block-size: 0;
	}
	.head {
		display: flex;
		align-items: center;
		gap: 28px;
	}
	.head > :global(:first-child) {
		flex: 1;
	}
	.time {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		font-size: 14px;
		white-space: nowrap;
	}
	.eyebrow {
		color: var(--dx-ink-3);
		font: 500 11.5px / 1.2 var(--dx-mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
	.intro {
		display: grid;
		gap: 6px;
		padding-block-start: 6px;
	}
	.intro p {
		margin: 0;
		font-size: 16px;
	}

	/* the four tellings */
	.tellings {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 10px;
	}
	.tell {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		display: grid;
		grid-template-rows: auto auto 1fr auto;
		gap: 14px;
		padding: 20px 22px 18px;
	}
	.tell.liked {
		border-color: var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 6%, var(--dx-pane));
	}
	.glow {
		position: absolute;
		inset: auto 0 0;
		block-size: 90px;
		z-index: -1;
		opacity: 0.7;
	}
	.tell-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
	}
	.kind {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		color: var(--dx-ink-2);
		font: 600 14px / 1.2 var(--pk-ui);
	}
	.liked .kind {
		color: var(--dx-ink);
	}
	.figure {
		margin: 0 -6px -2px;
	}
	.figure :global(svg) {
		block-size: 118px;
	}
	.text {
		font-size: 15px;
		line-height: 1.6;
		color: var(--dx-ink);
	}
	.text :global(p) {
		margin: 0;
	}
	.tell-foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		padding-block-start: 14px;
		border-block-start: 1px solid var(--dx-line);
	}
	.mark {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		block-size: 30px;
		padding: 0 14px;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		color: var(--dx-ink-3);
		font: 500 13px / 1 var(--pk-ui);
	}
	.mark.on {
		border-color: var(--dx-accent);
		background: var(--dx-accent);
		color: var(--dx-ground);
		font-weight: 600;
	}
	.stuck {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		color: oklch(0.8 0.13 var(--dx-right-h));
		font: 500 11.5px / 1 var(--dx-mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	/* the check, and what it showed */
	.check {
		display: grid;
		grid-template-columns: 1fr 440px;
	}
	.ask {
		display: grid;
		align-content: start;
		gap: 14px;
		padding: 24px 30px 26px;
	}
	.ask-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	.right {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		color: oklch(0.8 0.13 var(--dx-right-h));
		font: 500 12px / 1 var(--dx-mono);
	}
	.prompt {
		font: 500 22px / 1.4 var(--pk-ui);
	}
	.prompt :global(p) {
		margin: 0;
	}
	.choices {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 10px;
		padding-block-start: 2px;
	}
	.choices :global(.choice) {
		min-block-size: 54px;
	}
	.verdict {
		display: grid;
		align-content: start;
		gap: 14px;
		padding: 24px 28px 22px;
		border-inline-start: 1px solid var(--dx-line);
		background: color-mix(in oklch, var(--dx-sunk) 60%, transparent);
	}
	.pair {
		display: grid;
		gap: 2px;
		margin: 0;
	}
	.row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		padding-block: 7px;
		border-block-end: 1px solid var(--dx-line);
	}
	dt {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		color: var(--dx-ink-3);
		font-size: 14px;
	}
	dd {
		display: inline-flex;
		align-items: center;
		gap: 9px;
		margin: 0;
		font: 600 17px / 1.2 var(--pk-ui);
		letter-spacing: -0.01em;
	}
	.pip {
		inline-size: 9px;
		block-size: 9px;
		border-radius: 999px;
		flex: none;
	}
	.pip.like {
		background: var(--dx-accent);
	}
	.pip.stick {
		background: oklch(0.8 0.13 var(--dx-right-h));
	}
	.why {
		font-size: 14.5px;
		line-height: 1.55;
	}
	.why :global(p) {
		margin: 0;
	}
	.moves {
		margin: 0;
		font-size: 12.5px;
		line-height: 1.5;
	}
	.moves b {
		color: var(--dx-ink-2);
		font-weight: 500;
	}
	.sep {
		margin-inline: 6px;
	}
	.verdict-foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 14px;
		font-size: 12.5px;
	}
</style>
