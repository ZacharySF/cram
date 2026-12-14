<script lang="ts">
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Check from '@lucide/svelte/icons/check';
	import Heart from '@lucide/svelte/icons/heart';
	import X from '@lucide/svelte/icons/x';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import Markdown from '#lib/components/Markdown.svelte';
	import PkFrame from '../picked/PkFrame.svelte';
	import PkButton from '../picked/PkButton.svelte';
	import TypeEmblem from './parts/TypeEmblem.svelte';
	import Radar from './reveal/Radar.svelte';
	import RevealBar from './reveal/RevealBar.svelte';
	import { ALSO_NEAR, MIX, RING, TASTE } from './reveal/reveal.ts';
	import { CHECK, DIALS, RESULT, TASTE_TOPIC, type } from './learn.ts';

	/**
	 * q47 B, the constellation: Maya's six dials as a radar in the theme's dither, the Sparring Partner's and the
	 * Cartographer's shapes as dashed and dotted outlines over it. Round it the six types sit as emblems, each beside
	 * the types that teach most like it, and Maya's point falls on the line between her two, 70% of the way to the
	 * Sparring Partner. The side names the nearest two with their share, and what the taste test measured: she liked
	 * the picture best, but the question first is what she still got right.
	 */
	const W = 860;
	const H = 650;
	const R = 292;
	const CX = W / 2;
	const CY = H / 2 + 4;
	const nearest = new Set(MIX.map((m) => m.id));
	/** each type's emblem centred on its spot on the orbit, its name on the outward side */
	const nodes = RING.map((n) => {
		const a = (n.angle * Math.PI) / 180;
		const [cos, sin] = [Math.cos(a), Math.sin(a)];
		const side = sin < -0.5 ? 'up' : sin > 0.5 ? 'down' : cos > 0 ? 'right' : 'left';
		return { ...n, t: type(n.id), xy: [CX + R * cos, CY + R * sin] as const, side, size: nearest.has(n.id) ? 52 : 40 };
	});
	const [mainMix, touchMix] = MIX;
	const [main, touch] = MIX.map((m) => nodes.find((n) => n.id === m.id)!);
	const [sx, sy] = main.xy;
	const [tx, ty] = touch.xy;
	const share = mainMix.share / 100;
	const star = [sx * share + tx * (1 - share), sy * share + ty * (1 - share)] as const;
	const RADAR = 300;
	const lean = (id: 'start' | 'see') => {
		const d = DIALS.find((x) => x.id === id)!;
		return { name: d.name, pole: RESULT.dials[id] >= 50 ? d.high.label : d.low.label, v: RESULT.dials[id] };
	};
</script>

<PkFrame>
	<div class="screen">
		<RevealBar title="Your learning type">
			{#snippet end()}<PkButton variant="quiet" size="sm">Skip to today</PkButton>{/snippet}
		</RevealBar>

		<div class="body">
			<section class="sky pk-pane">
				<header class="head">
					<div>
						<span class="eyebrow">{RESULT.name}’s constellation</span>
						<h1 class="pk-title">Mostly {type(mainMix.id).name}, with a touch of {type(touchMix.id).name}</h1>
					</div>
					<ul class="legend">
						<li><span class="sw fill"><DitherFill ramp="flat" from={0.45} to={0.45} cell={2} colors={ink.sweep} /></span>Your dials</li>
						<li><span class="sw dash"></span>{type(mainMix.id).name}</li>
						<li><span class="sw dot"></span>{type(touchMix.id).name}</li>
					</ul>
				</header>

				<div class="plot" style:--w={`${W}px`} style:--h={`${H}px`}>
					<svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
						<circle class="orbit" cx={CX} cy={CY} r={R} />
						<polygon class="links" points={nodes.map((n) => n.xy.join(',')).join(' ')} />
						<line class="pull main" x1={star[0]} y1={star[1]} x2={sx} y2={sy} />
						<line class="pull touch" x1={star[0]} y1={star[1]} x2={tx} y2={ty} />
					</svg>

					<div class="core" style:left={`${CX - RADAR / 2}px`} style:top={`${CY - RADAR / 2}px`}>
						<Radar
							values={RESULT.dials}
							size={RADAR}
							r={112}
							ghosts={[
								{ dials: type(mainMix.id).dials, line: 'dash' },
								{ dials: type(touchMix.id).dials, line: 'dot' }
							]}
						/>
					</div>

					{#each nodes as n (n.id)}
						<span class="node {n.side}" class:near={nearest.has(n.id)} class:also={n.id === ALSO_NEAR.id} style:left={`${n.xy[0]}px`} style:top={`${n.xy[1]}px`} style:--half={`${n.size / 2}px`}>
							<span class="em"><TypeEmblem id={n.id} size={n.size} /></span>
							<span class="tname">{n.t.name}</span>
						</span>
					{/each}

					<!-- each share sits midway between your point and the emblem's edge -->
					<span class="pct" style:left={`${(star[0] + sx - main.size / 2) / 2}px`} style:top={`${sy}px`}>{mainMix.share}%</span>
					<span class="pct" style:left={`${(star[0] + tx + touch.size / 2) / 2}px`} style:top={`${ty}px`}>{touchMix.share}%</span>

					<span class="star" style:left={`${star[0]}px`} style:top={`${star[1]}px`}>
						<span class="glow"><DitherFill ramp="center" from={-0.25} to={0.85} cell={2} colors={[ink.accent]} /></span>
						<span class="pip"></span>
						<span class="you">You · {RESULT.name}</span>
					</span>
				</div>

				<p class="note pk-faint">Types sit beside the ones that teach most like them. Your point sits at your mix of the nearest two.</p>
			</section>

			<aside class="side">
				<section class="near pk-pane">
					<h2 class="label">Nearest to you</h2>
					{#each MIX as m, i (m.id)}
						{@const t = type(m.id)}
						<div class="match" class:first={i === 0}>
							<TypeEmblem id={t.id} size={44} />
							<div class="who">
								<b>{t.name}</b>
								<span class="pk-faint">{m.why}</span>
							</div>
							<span class="share">{m.share}<small>%</small></span>
							<span class="bar"><span class="in" style:inline-size={`${m.share}%`}><DitherFill ramp="right" from={0.2} to={1} cell={2} colors={ink.sweep} /></span></span>
						</div>
					{/each}
					<p class="also">
						<TypeEmblem id={ALSO_NEAR.id} size={20} />
						<span><b>Also close: {type(ALSO_NEAR.id).name}.</b> {ALSO_NEAR.why}</span>
					</p>
				</section>

				<section class="taste pk-pane">
					<h2 class="label">What the taste test measured</h2>
					<p class="lede pk-soft">
						{TASTE_TOPIC}, told two ways, then the same check: <Markdown text={CHECK.prompt} inline />
					</p>
					<div class="pair">
						{#each [{ k: 'You liked most', ...TASTE.liked }, { k: 'What stuck', ...TASTE.stuck }] as row (row.k)}
							<div class="cell pk-sunk" class:won={row.right}>
								<span class="k">{row.k}</span>
								<b class="tell">{row.telling.label}</b>
								<span class="rate" aria-label={`${row.rating} of 5`}>
									<Heart size={13} aria-hidden="true" />
									{#each [1, 2, 3, 4, 5] as s (s)}<span class="sq" class:on={s <= row.rating}></span>{/each}
								</span>
								<span class="ans">
									{#if row.right}<Check size={15} strokeWidth={2.5} aria-hidden="true" />{:else}<X size={15} strokeWidth={2.5} aria-hidden="true" />{/if}
									<Markdown text={row.answer} inline />
									<span class="pk-faint">{row.note}</span>
								</span>
							</div>
						{/each}
					</div>
					<p class="so">
						So questions lead and the picture follows:
						{#each [lean('start'), lean('see')] as l, i (l.name)}
							<span class="moved"><span class="pk-faint">{l.name}</span> {l.pole} <b>{l.v}</b></span>{i === 0 ? ' and ' : '.'}
						{/each}
					</p>
					<p class="motto pk-faint">We measure what sticks, not just what you like.</p>
				</section>

				<footer class="actions pk-pane">
					<PkButton variant="quiet">Retake</PkButton>
					<PkButton variant="quiet">Adjust dials</PkButton>
					<PkButton variant="primary" size="lg">Start learning <ArrowRight aria-hidden="true" /></PkButton>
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
		grid-template-columns: 1fr 470px;
		gap: 6px;
		min-block-size: 0;
	}

	/* the sky */
	.sky {
		display: grid;
		grid-template-rows: auto 1fr auto;
		justify-items: center;
		padding: 24px 28px 18px;
		overflow: hidden;
	}
	.head {
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 24px;
		inline-size: 100%;
	}
	.eyebrow,
	.label {
		margin: 0;
		color: var(--dx-ink-3);
		font: 400 11.5px / 1.3 var(--dx-mono);
	}
	.head .pk-title {
		margin-block-start: 6px;
		max-inline-size: 520px;
		font-size: 26px;
		text-wrap: balance;
	}
	.legend {
		display: grid;
		gap: 6px;
		margin: 0;
		padding: 0;
		list-style: none;
		color: var(--dx-ink-2);
		font-size: 12.5px;
	}
	.legend li {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.sw {
		position: relative;
		inline-size: 22px;
		block-size: 10px;
		flex: none;
	}
	.sw.fill {
		border: 1px solid var(--dx-ink);
	}
	.sw.dash {
		border-block-start: 1.5px dashed var(--dx-ink-2);
		block-size: 0;
	}
	.sw.dot {
		border-block-start: 2px dotted var(--dx-ink-2);
		block-size: 0;
	}
	.plot {
		position: relative;
		inline-size: var(--w);
		block-size: var(--h);
		align-self: center;
	}
	.plot svg {
		position: absolute;
		inset: 0;
	}
	.orbit {
		fill: none;
		stroke: var(--dx-line);
	}
	.links {
		fill: none;
		stroke: var(--dx-line-2);
		stroke-dasharray: 2 5;
	}
	.pull {
		stroke-width: 2;
	}
	.pull.main {
		stroke: var(--dx-accent);
	}
	.pull.touch {
		stroke: var(--dx-accent);
		stroke-dasharray: 5 5;
		opacity: 0.6;
	}
	.core {
		position: absolute;
	}
	.node {
		position: absolute;
	}
	.em {
		position: absolute;
		display: grid;
		translate: -50% -50%;
	}
	.node :global(.emblem) {
		box-shadow: 0 0 0 5px var(--dx-pane-solid);
	}
	.node.near :global(.emblem) {
		box-shadow:
			0 0 0 5px var(--dx-pane-solid),
			0 0 0 6px var(--dx-ink-3);
	}
	.tname {
		position: absolute;
		color: var(--dx-ink-3);
		font-size: 12.5px;
		line-height: 1.3;
		white-space: nowrap;
	}
	.up .tname,
	.down .tname {
		translate: -50% 0;
	}
	.up .tname {
		bottom: calc(var(--half) + 10px);
	}
	.down .tname {
		top: calc(var(--half) + 10px);
	}
	.left .tname,
	.right .tname {
		translate: 0 -50%;
	}
	.right .tname {
		left: calc(var(--half) + 12px);
	}
	.left .tname {
		right: calc(var(--half) + 12px);
	}
	.near .tname {
		color: var(--dx-ink);
		font-weight: 600;
		font-size: 13.5px;
	}
	.also .tname {
		color: var(--dx-ink-2);
	}
	.pct {
		position: absolute;
		translate: -50% -150%;
		padding: 0 6px;
		background: var(--dx-pane-solid);
		color: var(--dx-accent-ink);
		font: 500 12px / 1.4 var(--dx-mono);
	}
	.star {
		position: absolute;
		display: grid;
		place-items: center;
	}
	.glow {
		position: absolute;
		inline-size: 76px;
		block-size: 76px;
		translate: -50% -50%;
		left: 0;
		top: 0;
	}
	.pip {
		position: absolute;
		inline-size: 14px;
		block-size: 14px;
		translate: -50% -50%;
		left: 0;
		top: 0;
		border-radius: 3px;
		background: var(--dx-ink);
		box-shadow:
			0 0 0 3px var(--dx-pane-solid),
			0 0 0 4.5px var(--dx-accent);
	}
	.you {
		position: absolute;
		left: 0;
		top: 18px;
		translate: -50% 0;
		padding: 1px 7px;
		border-radius: 4px;
		background: var(--dx-ink);
		color: var(--dx-ground);
		font: 600 11.5px / 1.5 var(--dx-mono);
		white-space: nowrap;
	}
	.note {
		margin: 0;
		font-size: 12.5px;
	}

	/* the side */
	.side {
		display: grid;
		grid-template-rows: auto 1fr auto;
		gap: 6px;
		min-block-size: 0;
	}
	.side > section {
		display: grid;
		align-content: start;
		gap: 12px;
		padding: 20px 22px;
	}
	.match {
		display: grid;
		grid-template-columns: auto 1fr auto;
		align-items: center;
		gap: 6px 14px;
		padding-block-start: 14px;
		border-block-start: 1px solid var(--dx-line);
	}
	.match.first {
		padding-block-start: 0;
		border: 0;
	}
	.who {
		display: grid;
		gap: 2px;
		font-size: 12.5px;
		line-height: 1.4;
	}
	.who b {
		font-size: 15px;
		font-weight: 600;
	}
	.share {
		font: 300 36px / 1 var(--pk-ui);
		letter-spacing: -0.03em;
		font-variant-numeric: tabular-nums;
	}
	.share small {
		font-size: 16px;
		color: var(--dx-ink-3);
	}
	.match:not(.first) .share {
		color: var(--dx-ink-2);
	}
	.bar {
		position: relative;
		grid-column: 2 / -1;
		block-size: 6px;
		border: 1px solid var(--dx-line-2);
		border-radius: 2px;
		background: var(--dx-sunk);
	}
	.bar .in {
		position: absolute;
		inset-block: 0;
		inset-inline-start: 0;
	}
	.also {
		display: flex;
		align-items: flex-start;
		gap: 10px;
		margin: 2px 0 0;
		padding: 10px 12px;
		border: 1px dashed var(--dx-line-2);
		color: var(--dx-ink-3);
		font-size: 12.5px;
		line-height: 1.45;
	}
	.also b {
		color: var(--dx-ink-2);
		font-weight: 500;
	}
	.lede {
		margin: 0;
		font-size: 13.5px;
		line-height: 1.5;
	}
	.pair {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
	}
	.cell {
		display: grid;
		gap: 6px;
		padding: 12px 14px;
	}
	.cell.won {
		border-color: var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 9%, var(--dx-sunk));
	}
	.k {
		color: var(--dx-ink-3);
		font: 11px / 1.3 var(--dx-mono);
	}
	.tell {
		font-size: 17px;
		font-weight: 600;
		letter-spacing: -0.01em;
	}
	.rate {
		display: inline-flex;
		align-items: center;
		gap: 3px;
		color: var(--dx-ink-3);
	}
	.rate :global(svg) {
		margin-inline-end: 4px;
	}
	.sq {
		inline-size: 9px;
		block-size: 9px;
		border: 1px solid var(--dx-line-3);
		border-radius: 2px;
	}
	.sq.on {
		border-color: var(--dx-ink-2);
		background: var(--dx-ink-2);
	}
	.ans {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 6px;
		padding-block-start: 8px;
		border-block-start: 1px solid var(--dx-line);
		font-size: 13.5px;
	}
	.ans .pk-faint {
		inline-size: 100%;
		font-size: 12px;
	}
	.ans :global(svg) {
		color: var(--dx-ink-3);
	}
	.won .ans :global(svg) {
		color: var(--dx-accent-ink);
	}
	.so {
		margin: 0;
		font-size: 14px;
		line-height: 1.6;
	}
	.moved {
		white-space: nowrap;
	}
	.moved b {
		padding: 0 5px;
		border: 1px solid var(--dx-line-2);
		border-radius: 4px;
		font: 500 11.5px / 1.4 var(--dx-mono);
	}
	.motto {
		margin: 0;
		padding-block-start: 12px;
		border-block-start: 1px solid var(--dx-line);
		font-size: 13px;
	}
	.actions {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 6px;
		padding: 14px;
	}
</style>
