<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import { rkVars, type Look } from '../../looks.ts';
	import { CARD, COURSE } from '../data.ts';

	/**
	 * Review in focus, in Rika's look, after the answer is shown. No shell: a thin meter with "14 of 38" across the
	 * top, then the card. `kind`: 'panel' a centred 14px-corner panel (unit eyebrow, front, hairline, back, muted why,
	 * the three-pill confidence segment, pill Again / Good); 'bare' no card, the front as a large Fraunces title on the
	 * void, a hairline, the back and why, the pills pinned to the foot; 'tiles' the panel plus a StandBy strip under
	 * it (due left, streak, recall).
	 */
	let { look, kind }: { look: Look; kind: 'panel' | 'bare' | 'tiles' } = $props();

	const progress = CARD.done / CARD.total;
	const dueLeft = CARD.total - CARD.done;
	const CONF = ['Guess', 'Unsure', 'Sure'];
</script>

{#snippet rate()}
	<div class="rate">
		<span class="rk-btn lg">Again<span class="rk-kbd">1</span></span>
		<span class="rk-btn lg primary">Good<span class="rk-kbd">2</span></span>
	</div>
{/snippet}

<div class="rk review kind-{kind}" style={rkVars(look, { '--rk-r-panel': '14px' })}>
	<header class="top">
		<span class="rk-icon"><X /></span>
		<span class="rk-mute where">{COURSE.code} · Review</span>
		<div class="rk-bar-meter meter"><i style:inline-size={`${progress * 100}%`}></i></div>
		<span class="rk-dim count">{CARD.done} of {CARD.total}</span>
	</header>

	<main class="stage">
		{#if kind === 'bare'}
			<article class="bare">
				<span class="rk-eyebrow">{CARD.unit}</span>
				<h1 class="rk-h1 serif front">{CARD.front}</h1>
				<div class="rk-hairline-top rule"></div>
				<p class="back">{CARD.back}</p>
				<p class="rk-mute why">{CARD.why}</p>
			</article>
			<div class="foot">{@render rate()}</div>
		{:else}
			<article class="card rk-panel">
				<span class="rk-eyebrow">{CARD.unit}</span>
				<p class="front">{CARD.front}</p>
				<div class="sure">
					<span class="rk-label">Before you looked</span>
					<div class="rk-segment">
						{#each CONF as c (c)}<span class:on={c === 'Sure'}>{c}</span>{/each}
					</div>
				</div>
				<div class="rk-hairline-top rule"></div>
				<p class="back">{CARD.back}</p>
				<div class="why">
					<span class="rk-label">Why</span>
					<p class="rk-mute">{CARD.why}</p>
				</div>
				{@render rate()}
			</article>
			{#if kind === 'tiles'}
				<div class="strip">
					<section class="rk-tile toned" style:--tone="var(--rk-tile-5)">
						<h3 class="rk-h3">Due left</h3>
						<span class="rk-number">{dueLeft}</span>
						<span class="rk-mute small">of {CARD.total} today</span>
					</section>
					<section class="rk-tile">
						<h3 class="rk-h3">Streak</h3>
						<span class="rk-number streak">6</span>
						<span class="rk-mute small">days</span>
					</section>
					<section class="rk-tile recall">
						<div>
							<h3 class="rk-h3">Recall</h3>
							<span class="rk-number">{Math.round(COURSE.recall * 100)}%</span>
						</div>
						<span class="rk-ring" style:--p={COURSE.recall} style:--tone="var(--rk-tile-3)"></span>
					</section>
				</div>
			{/if}
		{/if}
	</main>
</div>

<style>
	.review {
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		block-size: 100%;
		overflow: hidden;
	}
	.top {
		display: flex;
		align-items: center;
		gap: 14px;
		block-size: 52px;
		padding: 0 26px 0 18px;
	}
	.top :global(svg) {
		inline-size: 18px;
		block-size: 18px;
	}
	.where {
		font-size: 15px;
		white-space: nowrap;
	}
	.meter {
		flex: 1;
		block-size: 3px;
		margin-inline: 18px;
	}
	.count {
		font: 500 13px / 1 var(--rk-font-ui);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.stage {
		position: relative;
		display: grid;
		justify-items: center;
		align-content: start;
		gap: 14px;
		padding: 64px 26px 40px;
	}
	p {
		margin: 0;
	}
	.card {
		inline-size: 680px;
		display: grid;
		gap: 16px;
		padding: 28px 32px 26px;
	}
	.card .front {
		font-size: 22px;
		line-height: 1.4;
	}
	.sure {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.rule {
		margin-block: 4px;
	}
	.back {
		font-size: 19px;
		line-height: 1.4;
	}
	.why {
		display: grid;
		gap: 4px;
	}
	.why p,
	.bare .why {
		font-size: 15px;
	}
	.rate {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
		margin-block-start: 6px;
	}
	.rate .rk-btn {
		gap: 10px;
		padding-inline: 16px 8px;
		font-size: 15px;
	}
	.rate .primary .rk-kbd {
		border-color: color-mix(in srgb, var(--rk-void) 28%, transparent);
		color: color-mix(in srgb, var(--rk-void) 62%, transparent);
	}
	.bare {
		inline-size: 760px;
		display: grid;
		gap: 18px;
		padding-block-start: 40px;
	}
	.bare .front {
		font-size: 46px;
		line-height: 1.12;
	}
	.bare .back {
		font-size: 22px;
	}
	.foot {
		position: absolute;
		inset-block-end: 44px;
		inset-inline: 0;
		display: flex;
		justify-content: center;
	}
	.foot .rate {
		margin: 0;
	}
	.strip {
		inline-size: 680px;
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 14px;
	}
	.strip .rk-number {
		font-size: 38px;
	}
	.streak {
		color: var(--rk-tile-1);
	}
	.small {
		font-size: 13px;
	}
	.recall {
		flex-direction: row;
		align-items: center;
		justify-content: space-between;
	}
	.recall > div {
		display: grid;
		gap: 10px;
	}
	.recall .rk-ring {
		inline-size: 52px;
		block-size: 52px;
	}
</style>
