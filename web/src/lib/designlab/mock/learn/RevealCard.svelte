<script lang="ts">
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal';
	import DotField from '#lib/dx/DotField.svelte';
	import PkFrame from '../picked/PkFrame.svelte';
	import PkButton from '../picked/PkButton.svelte';
	import DialBar from './parts/DialBar.svelte';
	import TypeEmblem from './parts/TypeEmblem.svelte';
	import RevealBar from './reveal/RevealBar.svelte';
	import { DIALS, RESULT, type } from './learn.ts';

	/**
	 * q47 A, the type card: one big centred card, the hero moment. A living band of the theme's dots carries the large
	 * emblem; under it the type's name and motto in big type and "with a touch of The Cartographer". Below, the six
	 * dials as bars and "Your tutor will…" with the type's three promises (plus the one the touch adds) and its
	 * lineage; Start learning leads the foot, Adjust and Retake stay quiet.
	 */
	const main = type(RESULT.primary);
	const touch = type(RESULT.secondary);
</script>

<PkFrame>
	<div class="screen">
		<RevealBar title="Your learning type">
			{#snippet end()}<PkButton variant="quiet" size="sm">Skip to today</PkButton>{/snippet}
		</RevealBar>

		<main class="stage">
			<article class="card pk-raised">
				<header class="hero">
					<div class="band"><DotField energy={0.35} /></div>
					<div class="mark"><TypeEmblem id={main.id} size={116} /></div>
					<span class="eyebrow">{RESULT.name}, you learn like</span>
					<h1 class="name">{main.name}</h1>
					<p class="motto">“{main.motto}”</p>
					<span class="touch">
						with a touch of
						<TypeEmblem id={touch.id} size={22} />
						<b>{touch.name}</b>
					</span>
				</header>

				<div class="body">
					<section class="dials">
						<h2 class="pk-label head">Your six dials</h2>
						<div class="grid">
							{#each DIALS as d (d.id)}
								<DialBar dial={d} value={RESULT.dials[d.id]} />
							{/each}
						</div>
					</section>

					<section class="will">
						<h2 class="pk-label head">Your tutor will…</h2>
						<ol class="promises">
							{#each main.promises as p, i (p)}
								<li><span class="n">0{i + 1}</span><span>{p}</span></li>
							{/each}
							<li class="extra">
								<span class="n"><TypeEmblem id={touch.id} size={18} /></span>
								<span>{touch.promises[0]} <i class="pk-faint">From the touch of {touch.name}.</i></span>
							</li>
						</ol>
						<p class="lineage"><span>Lineage</span>{main.lineage}</p>
					</section>
				</div>

				<footer class="foot">
					<p class="why pk-faint">We measure what sticks, not just what you like: these dials come from what you got right.</p>
					<div class="actions">
						<PkButton variant="quiet" icon={RotateCcw}>Retake</PkButton>
						<PkButton variant="quiet" icon={SlidersHorizontal}>Adjust</PkButton>
						<PkButton variant="primary" size="lg" state="hover">Start learning <ArrowRight aria-hidden="true" /></PkButton>
					</div>
				</footer>
			</article>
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
	.stage {
		display: grid;
		place-items: center;
		min-block-size: 0;
	}
	.card {
		display: grid;
		inline-size: 1080px;
		overflow: hidden;
	}

	/* the hero: dots drifting behind the emblem, the name and motto big under it */
	.hero {
		position: relative;
		display: grid;
		justify-items: center;
		padding: 0 48px 30px;
		text-align: center;
	}
	.band {
		position: absolute;
		inset: 0 0 auto;
		block-size: 200px;
	}
	.mark {
		position: relative;
		display: grid;
		place-items: center;
		block-size: 200px;
	}
	.mark :global(.emblem) {
		box-shadow:
			0 0 0 8px var(--dx-pane-2),
			0 0 0 9px var(--dx-line-2);
	}
	.eyebrow {
		position: relative;
		margin-block-start: 2px;
		color: var(--dx-ink-3);
		font: 12px / 1.4 var(--dx-mono);
	}
	.name {
		margin: 8px 0 0;
		font: 600 60px / 1.05 var(--pk-ui);
		letter-spacing: -0.035em;
	}
	.motto {
		margin: 12px 0 0;
		color: var(--dx-ink-2);
		font: 300 26px / 1.3 var(--pk-ui);
		letter-spacing: -0.015em;
	}
	.touch {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		margin-block-start: 18px;
		padding: 4px 12px 4px 12px;
		border: 1px dashed var(--dx-line-3);
		border-radius: 999px;
		color: var(--dx-ink-3);
		font-size: 13.5px;
	}
	.touch b {
		color: var(--dx-ink);
		font-weight: 500;
	}
	.touch :global(.emblem) {
		margin-inline-start: 2px;
	}

	/* dials beside promises */
	.body {
		display: grid;
		grid-template-columns: 1.15fr 1fr;
		border-block: 1px solid var(--dx-line);
	}
	.body > section {
		display: grid;
		align-content: start;
		gap: 18px;
		padding: 26px 40px 28px;
	}
	.will {
		border-inline-start: 1px solid var(--dx-line);
	}
	.head {
		margin: 0;
		font: 11.5px / 1.3 var(--dx-mono);
		font-weight: 400;
	}
	.grid {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 20px 32px;
	}
	.promises {
		display: grid;
		gap: 14px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.promises li {
		display: grid;
		grid-template-columns: 30px 1fr;
		align-items: baseline;
		font-size: 16px;
		line-height: 1.45;
	}
	.n {
		color: var(--dx-accent-ink);
		font: 12px / 1 var(--dx-mono);
	}
	.promises .extra {
		align-items: start;
		padding-block-start: 14px;
		border-block-start: 1px dashed var(--dx-line-2);
	}
	.extra .n {
		padding-block-start: 2px;
	}
	.extra i {
		font-style: normal;
		font-size: 13.5px;
	}
	.lineage {
		display: flex;
		gap: 10px;
		margin: 4px 0 0;
		color: var(--dx-ink-3);
		font-size: 13px;
	}
	.lineage span {
		font: 11px / 1.7 var(--dx-mono);
		color: var(--dx-ink-3);
		padding-inline-end: 10px;
		border-inline-end: 1px solid var(--dx-line-2);
	}

	.foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 24px;
		padding: 18px 20px 18px 40px;
	}
	.why {
		margin: 0;
		max-inline-size: 440px;
		font-size: 13.5px;
	}
	.actions {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
</style>
