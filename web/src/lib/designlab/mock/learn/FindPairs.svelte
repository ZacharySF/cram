<script lang="ts">
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Timer from '@lucide/svelte/icons/timer';
	import Markdown from '#lib/components/Markdown.svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import DotField from '#lib/dx/DotField.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import PkFrame from '../picked/PkFrame.svelte';
	import PkButton from '../picked/PkButton.svelte';
	import ProbeBar from '../create/probe/ProbeBar.svelte';
	import ProbeSteps from '../create/probe/ProbeSteps.svelte';
	import DialBar from './parts/DialBar.svelte';
	import TypeEmblem from './parts/TypeEmblem.svelte';
	import { DIALS, PAIRS, RESULT, type } from './learn.ts';

	/**
	 * q46 B, would you rather: eight quick pairs, here the seventh (“Here’s how it’s done.” or “What do you think
	 * happens if…?”) as two huge cards with ← → keys, the right one hovered. Beside them the six dials settle live
	 * at the learner's values, the one this pair moves dragged and highlighted, and the type they lean toward.
	 */
	const AT = 7;
	const pair = PAIRS[AT - 1];
	const moving = DIALS.find((d) => d.id === pair.dial)!;
	/** how many of the eight pairs ask about each dial, and how many of those are answered once this one is */
	const asks = (id: string) => PAIRS.filter((p) => p.dial === id).length;
	const answered = (id: string) => PAIRS.slice(0, AT).filter((p) => p.dial === id).length;
	const primary = type(RESULT.primary);
	const secondary = type(RESULT.secondary);

	/** what each side would look like in a real chat, so the pick is about something concrete */
	const SIDES = [
		{
			key: 'left',
			quote: pair.a,
			lead: 'Watch one, then try one',
			body: '$\\dfrac{d}{dx}\\sin(x^2)$: outside $\\cos(x^2)$, times inside $2x$, so $2x\\cos(x^2)$.',
			then: 'Now you: $\\dfrac{d}{dx}\\cos(3x)$',
			pole: moving.low.label
		},
		{
			key: 'right',
			quote: pair.b,
			lead: 'Try first, then see how',
			body: 'You nudge $x$ a little. In $\\sin(x^2)$, which part feels it first, and how does that reach $\\sin$?',
			then: 'Your guess…',
			pole: moving.high.label
		}
	];
	const HOVER = 'right';
</script>

<PkFrame>
	<div class="screen">
		<ProbeBar title="Find how you learn">
			{#snippet end()}<PkButton variant="quiet">Skip the lab</PkButton>{/snippet}
		</ProbeBar>

		<div class="body">
			<main class="col">
				<div class="head">
					<ProbeSteps at={AT} total={PAIRS.length} found={Array(AT - 1).fill('mastered')} dots label="pairs" />
					<span class="time pk-faint"><Timer size={15} aria-hidden="true" />About a minute left</span>
				</div>

				<header class="intro">
					<span class="eyebrow">Would you rather</span>
					<h1 class="ask">Something new comes up. Your tutor opens with…</h1>
				</header>

				<section class="cards">
					{#each SIDES as s (s.key)}
						{@const hover = s.key === HOVER}
						<article class="card pk-raised" class:hover>
							{#if hover}
								<span class="lift" aria-hidden="true"><DitherFill ramp="up" from={-0.8} to={0.25} lift={0.45} cell={3} colors={[ink.accent]} /></span>
							{/if}
							<span class="key" class:right={s.key === 'right'}>
								{#if s.key === 'left'}<ArrowLeft size={18} aria-hidden="true" />{:else}<ArrowRight size={18} aria-hidden="true" />{/if}
							</span>
							<p class="quote">{s.quote}</p>
							<div class="taste pk-sunk">
								<span class="eyebrow">{s.lead}</span>
								<div class="taste-body"><Markdown text={s.body} /></div>
								<div class="taste-then" class:blank={s.key === 'right'}><Markdown text={s.then} /></div>
							</div>
							<span class="pole">{s.pole}</span>
						</article>
					{/each}
					<span class="or" aria-hidden="true">or</span>
				</section>

				<div class="hint pk-faint">
					<span class="pk-kbd">←</span><span class="pk-kbd">→</span><span>to choose</span>
					<span class="dot">·</span>
					<span class="pk-kbd space">Space</span><span>if both feel the same</span>
					<PkButton variant="quiet" size="sm">Can’t decide</PkButton>
				</div>
			</main>

			<aside class="side pk-pane">
				<header class="side-head">
					<span class="band" aria-hidden="true"><DotField energy={0.55} /></span>
					<h2 class="pk-h2">Your dials</h2>
					<span class="live"><i class="pulse"></i>Settling as you choose</span>
				</header>

				<div class="dials">
					{#each DIALS as d (d.id)}
						{@const now = d.id === moving.id}
						<div class="dial-row" class:now>
							<span class="meta">{now ? 'this pair' : `${answered(d.id)} of ${asks(d.id)}`}</span>
							<DialBar dial={d} value={RESULT.dials[d.id]} state={now ? 'drag' : 'rest'} />
							{#if now}<span class="preview">→ moves toward <b>{d.high.label}</b></span>{/if}
						</div>
					{/each}
				</div>

				<footer class="lean">
					<span class="eyebrow">Leaning toward</span>
					<div class="lean-types">
						<TypeEmblem id={primary.id} size={44} />
						<div class="lean-name">
							<b>{primary.name}</b>
							<span class="pk-faint">with some of <span class="pk-soft">{secondary.name}</span></span>
						</div>
					</div>
					<p class="note pk-faint">Every dial picks between methods that work. Your picks set where each one starts; the tutor keeps checking what sticks.</p>
				</footer>
			</aside>
		</div>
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
	.body {
		display: grid;
		grid-template-columns: 1fr 440px;
		gap: 6px;
		min-block-size: 0;
	}
	.eyebrow {
		color: var(--dx-ink-3);
		font: 500 11.5px / 1.2 var(--dx-mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	/* the pair */
	.col {
		display: grid;
		align-content: center;
		gap: 24px;
		inline-size: 860px;
		justify-self: center;
	}
	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 28px;
	}
	.time {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		font-size: 14px;
		white-space: nowrap;
	}
	.intro {
		display: grid;
		gap: 10px;
	}
	.ask {
		margin: 0;
		font: 600 30px / 1.2 var(--pk-ui);
		letter-spacing: -0.02em;
	}
	.cards {
		position: relative;
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 16px;
	}
	.card {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		display: grid;
		grid-template-rows: auto 1fr auto auto;
		gap: 22px;
		min-block-size: 420px;
		padding: 28px 30px 26px;
		box-shadow: none;
	}
	.card.hover {
		border-color: var(--dx-line-3);
		background: color-mix(in oklch, var(--dx-ink) 4%, var(--dx-pane-2));
		translate: 0 -4px;
	}
	.lift {
		position: absolute;
		inset: auto 0 0;
		block-size: 120px;
		z-index: -1;
		opacity: 0.8;
	}
	.key {
		display: inline-grid;
		place-items: center;
		inline-size: 40px;
		block-size: 40px;
		border: 1px solid var(--dx-line-2);
		border-radius: 8px;
		color: var(--dx-ink-3);
	}
	.key.right {
		justify-self: end;
	}
	.hover .key {
		border-color: var(--dx-ink);
		background: var(--dx-ink);
		color: var(--dx-ground);
	}
	.quote {
		align-self: center;
		margin: 0;
		font: 600 34px / 1.18 var(--pk-ui);
		letter-spacing: -0.025em;
		text-wrap: balance;
	}
	.taste {
		display: grid;
		gap: 8px;
		padding: 14px 16px;
		border-radius: 8px;
	}
	.taste-body {
		font-size: 14.5px;
		line-height: 1.55;
		color: var(--dx-ink-2);
	}
	.taste-body :global(p),
	.taste-then :global(p) {
		margin: 0;
	}
	.taste-then {
		padding-block-start: 8px;
		border-block-start: 1px dashed var(--dx-line-2);
		font-size: 14px;
		color: var(--dx-ink);
	}
	.taste-then.blank {
		color: var(--dx-ink-3);
		font-style: italic;
	}
	.pole {
		color: var(--dx-ink-3);
		font: 500 12px / 1 var(--dx-mono);
	}
	.hover .pole {
		color: var(--dx-accent-ink);
	}
	.or {
		position: absolute;
		inset-block-start: 50%;
		inset-inline-start: 50%;
		translate: -50% -50%;
		display: grid;
		place-items: center;
		inline-size: 44px;
		block-size: 44px;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		background: var(--dx-pane-solid);
		color: var(--dx-ink-3);
		font: 500 13px / 1 var(--pk-ui);
		z-index: 1;
	}
	.hint {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		font-size: 13.5px;
	}
	.hint .space {
		padding: 0 8px;
	}
	.dot {
		margin-inline: 6px;
	}
	.hint :global(.btn) {
		margin-inline-start: 10px;
	}

	/* the dials, settling */
	.side {
		display: grid;
		grid-template-rows: auto 1fr auto;
		min-block-size: 0;
		background: oklch(0.1 var(--dx-c) var(--dx-h) / 0.9);
	}
	.side-head {
		position: relative;
		display: grid;
		gap: 6px;
		padding: 26px 28px 20px;
		border-block-end: 1px solid var(--dx-line);
		overflow: hidden;
	}
	.band {
		position: absolute;
		inset: 0;
		opacity: 0.35;
		pointer-events: none;
	}
	.side-head > :not(.band) {
		position: relative;
	}
	.live {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		color: var(--dx-ink-3);
		font: 500 12px / 1 var(--dx-mono);
	}
	.pulse {
		inline-size: 7px;
		block-size: 7px;
		border-radius: 999px;
		background: var(--dx-accent);
		box-shadow: 0 0 0 4px color-mix(in oklch, var(--dx-accent) 22%, transparent);
	}
	.dials {
		display: grid;
		align-content: center;
		gap: 4px;
		padding: 12px 14px;
	}
	.dial-row {
		position: relative;
		display: grid;
		gap: 8px;
		padding: 12px 14px 13px;
		border: 1px solid transparent;
		border-radius: 6px;
	}
	.dial-row.now {
		border-color: color-mix(in oklch, var(--dx-accent) 45%, transparent);
		background: color-mix(in oklch, var(--dx-accent) 8%, var(--dx-sunk));
	}
	.meta {
		position: absolute;
		inset-block-start: 12px;
		inset-inline-end: 14px;
		color: var(--dx-ink-3);
		font: 500 11px / 1.3 var(--dx-mono);
	}
	.now .meta {
		color: var(--dx-accent-ink);
	}
	.preview {
		color: var(--dx-ink-3);
		font-size: 12.5px;
	}
	.preview b {
		color: var(--dx-ink);
		font-weight: 600;
	}
	.lean {
		display: grid;
		gap: 12px;
		padding: 20px 28px 24px;
		border-block-start: 1px solid var(--dx-line);
	}
	.lean-types {
		display: flex;
		align-items: center;
		gap: 14px;
	}
	.lean-name {
		display: grid;
		gap: 2px;
		font-size: 13.5px;
	}
	.lean-name b {
		font: 600 17px / 1.2 var(--pk-ui);
		letter-spacing: -0.01em;
	}
	.note {
		margin: 0;
		font-size: 12.5px;
		line-height: 1.5;
	}
</style>
