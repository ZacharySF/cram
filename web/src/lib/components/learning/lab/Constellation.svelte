<script lang="ts">
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Button from '#lib/dx/Button.svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import TypeEmblem from '#lib/components/learning/TypeEmblem.svelte';
	import Radar from './Radar.svelte';
	import type { LabPair, LearningCatalog, LearningProfile } from '#lib/api/bindings.ts';
	import { DIAL_IDS, MID, dialOf, nearest, pace, pole, pullToward, ring, steps, typeOf } from '#lib/learning.ts';

	/**
	 * The reveal (q47 B), the constellation: the learner's six dials as a radar in the theme's dither, their nearest two
	 * types' shapes as dashed and dotted outlines over it. Round it the six types sit as emblems, each beside the types
	 * that teach most like it, and the learner's point falls on the line between their two at their mix. The side names
	 * the nearest two with their shares, and what their answers said: which pair moved which dial, how far, how fast.
	 */
	let {
		catalog,
		profile,
		pairs,
		name,
		course,
		onretake,
		onadjust,
		onnext
	}: {
		catalog: LearningCatalog;
		profile: LearningProfile;
		pairs: LabPair[];
		name: string;
		course: string;
		onretake: () => void;
		onadjust: () => void;
		onnext: () => void;
	} = $props();

	// the sky's own canvas, room for the names round the orbit; scaled down to fit the pane
	const W = 960;
	const H = 700;
	const R = 292;
	const CX = W / 2;
	const CY = H / 2 + 4;
	const RADAR = 300;

	let boxW = $state(W);
	let boxH = $state(H);
	const scale = $derived(Math.min(1, boxW / W, boxH / H));

	const mix = $derived(profile.mix);
	const nearIds = $derived(new Set(mix.map((m) => m.typeId)));
	const main = $derived(typeOf(catalog, mix[0]?.typeId ?? ''));
	const touch = $derived(typeOf(catalog, mix[1]?.typeId ?? ''));
	const also = $derived(nearest(profile.dials, catalog.types).find((t) => !nearIds.has(t.id)));
	/** each type's emblem centred on its seat on the orbit, its name on the outward side */
	const nodes = $derived(
		ring(catalog.types, mix).map((n) => {
			const a = (n.angle * Math.PI) / 180;
			const [cos, sin] = [Math.cos(a), Math.sin(a)];
			const side = sin < -0.5 ? 'up' : sin > 0.5 ? 'down' : cos > 0 ? 'right' : 'left';
			return { ...n, t: typeOf(catalog, n.id)!, xy: [CX + R * cos, CY + R * sin] as const, side, size: nearIds.has(n.id) ? 52 : 40 };
		})
	);
	const mainNode = $derived(nodes.find((n) => n.id === main?.id));
	const touchNode = $derived(nodes.find((n) => n.id === touch?.id));
	const star = $derived.by(() => {
		if (!mainNode || !touchNode) return [CX, CY] as const;
		const s = (mix[0]?.share ?? 100) / 100;
		return [mainNode.xy[0] * s + touchNode.xy[0] * (1 - s), mainNode.xy[1] * s + touchNode.xy[1] * (1 - s)] as const;
	});

	/** midway between your point and the emblem's near edge, so the share never sits on the emblem */
	function shareAt(n: { xy: readonly [number, number]; size: number }): [number, number] {
		const [dx, dy] = [n.xy[0] - star[0], n.xy[1] - star[1]];
		const d = Math.hypot(dx, dy) || 1;
		const k = Math.max(0, d - n.size / 2 - 6) / d / 2;
		return [star[0] + dx * k, star[1] + dy * k];
	}

	/** why each of the nearest two: the main type's motto, and the dial that pulls toward the second */
	const touchWhy = $derived.by(() => {
		if (!main || !touch) return '';
		const k = pullToward(profile.dials, main, touch);
		const d = k ? dialOf(catalog, k) : undefined;
		return d && k ? `Your pull toward it: ${pole(d, profile.dials[k]).label.toLowerCase()} (${d.name.toLowerCase()}).` : touch.motto;
	});

	const said = $derived(steps(pairs, profile.answers));
	/** the two dials that ended furthest from the middle */
	const strongest = $derived(
		[...DIAL_IDS]
			.sort((a, b) => Math.abs(profile.dials[b] - MID) - Math.abs(profile.dials[a] - MID))
			.slice(0, 2)
			.map((k) => ({ d: dialOf(catalog, k)!, v: profile.dials[k] }))
			.filter((x) => x.d)
	);
	const picked = (s: (typeof said)[number]) => {
		const d = dialOf(catalog, s.answer.dial);
		if (s.answer.side === 'same') return 'Both the same';
		return s.pair ? s.pair[s.answer.side].label : (d?.[s.answer.side].label ?? '');
	};
</script>

<div class="body">
	<section class="sky dx-pane">
		<header class="head">
			<div>
				<span class="eyebrow">{name ? `${name}’s constellation` : 'Your constellation'}</span>
				{#if main}
					<h1 class="title">
						{#if !touch || (mix[1]?.share ?? 0) === 0}{main.name}
						{:else if mix[0].share >= 60}Mostly {main.name}, with a touch of {touch.name}
						{:else}Between {main.name} and {touch.name}{/if}
					</h1>
				{/if}
			</div>
			<ul class="legend">
				<li><span class="sw fill"><DitherFill ramp="flat" from={0.45} to={0.45} cell={2} colors={ink.sweep} /></span>Your dials</li>
				{#if main}<li><span class="sw dash"></span>{main.name}</li>{/if}
				{#if touch}<li><span class="sw dot"></span>{touch.name}</li>{/if}
			</ul>
		</header>

		<div class="fit" bind:clientWidth={boxW} bind:clientHeight={boxH}>
			<div class="plot" style:--w={`${W}px`} style:--h={`${H}px`} style:scale>
				<svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
					<circle class="orbit" cx={CX} cy={CY} r={R} />
					<polygon class="links" points={nodes.map((n) => n.xy.join(',')).join(' ')} />
					{#if mainNode}<line class="pull main" x1={star[0]} y1={star[1]} x2={mainNode.xy[0]} y2={mainNode.xy[1]} />{/if}
					{#if touchNode}<line class="pull touch" x1={star[0]} y1={star[1]} x2={touchNode.xy[0]} y2={touchNode.xy[1]} />{/if}
				</svg>

				<div class="core" style:left={`${CX - RADAR / 2}px`} style:top={`${CY - RADAR / 2}px`}>
					<Radar
						dials={catalog.dials}
						values={profile.dials}
						size={RADAR}
						r={112}
						ghosts={[...(main ? [{ dials: main.dials, line: 'dash' as const }] : []), ...(touch ? [{ dials: touch.dials, line: 'dot' as const }] : [])]}
					/>
				</div>

				{#each nodes as n (n.id)}
					<span
						class="node {n.side}"
						class:near={nearIds.has(n.id)}
						class:also={n.id === also?.id}
						style:left={`${n.xy[0]}px`}
						style:top={`${n.xy[1]}px`}
						style:--half={`${n.size / 2}px`}
					>
						<span class="em"><TypeEmblem id={n.id} size={n.size} /></span>
						<span class="tname">{n.t.name}</span>
					</span>
				{/each}

				<!-- each share sits midway between your point and the emblem's edge -->
				{#if mainNode}
					{@const [x, y] = shareAt(mainNode)}
					<span class="pct" style:left={`${x}px`} style:top={`${y}px`}>{mix[0].share}%</span>
				{/if}
				{#if touchNode && (mix[1]?.share ?? 0) > 0}
					{@const [x, y] = shareAt(touchNode)}
					<span class="pct" style:left={`${x}px`} style:top={`${y}px`}>{mix[1].share}%</span>
				{/if}

				<span class="star" style:left={`${star[0]}px`} style:top={`${star[1]}px`}>
					<span class="glow"><DitherFill ramp="center" from={-0.25} to={0.85} cell={2} colors={[ink.accent]} /></span>
					<span class="pip"></span>
					<span class="you">You{name ? ` · ${name}` : ''}</span>
				</span>
			</div>
		</div>

		<p class="note dx-faint">Types sit beside the ones that teach most like them. Your point sits at your mix of the nearest two.</p>
	</section>

	<aside class="side">
		<section class="near dx-pane">
			<h2 class="label">Nearest to you</h2>
			{#each mix as m, i (m.typeId)}
				{@const t = typeOf(catalog, m.typeId)}
				{#if t}
					<div class="match" class:first={i === 0}>
						<TypeEmblem id={t.id} size={44} />
						<div class="who">
							<b>{t.name}</b>
							<span class="dx-faint">{i === 0 ? `“${t.motto}”` : touchWhy}</span>
						</div>
						<span class="share">{m.share}<small>%</small></span>
						<span class="bar"><span class="in" style:inline-size={`${m.share}%`}><DitherFill ramp="right" from={0.2} to={1} cell={2} colors={ink.sweep} /></span></span>
					</div>
				{/if}
			{/each}
			{#if also}
				<p class="also">
					<TypeEmblem id={also.id} size={20} />
					<span><b>Also close: {also.name}.</b> “{also.motto}”</span>
				</p>
			{/if}
		</section>

		<section class="said dx-pane">
			<h2 class="label">What your answers said</h2>
			<p class="lede dx-soft">
				{said.length} pairs, told with {course || 'your course'}. Each pick pulled one dial toward its side; quick picks pulled a little harder.
			</p>
			<ol class="steps">
				{#each said as s (s.answer.pairId)}
					{@const d = dialOf(catalog, s.answer.dial)}
					<li class:big={Math.abs(s.to - s.from) >= 20}>
						<span class="k">{d?.name ?? s.answer.dial}</span>
						<span class="pick">{picked(s)}{#if pace(s.answer.ms)}<span class="pace dx-faint">{pace(s.answer.ms)}</span>{/if}</span>
						<span class="mv">{s.from}<span aria-hidden="true">→</span><span class="sr">to</span>{s.to}</span>
					</li>
				{/each}
			</ol>
			{#if strongest.length}
				<p class="so">
					So your strongest pulls:
					{#each strongest as x, i (x.d.id)}
						<span class="moved"><span class="dx-faint">{x.d.name}</span> {pole(x.d, x.v).label} <b>{x.v}</b></span>{i === 0 ? ' and ' : '.'}
					{/each}
				</p>
			{/if}
			<p class="motto dx-faint">We measure what sticks, not just what you like: your tutor keeps checking, and says when a dial should move.</p>
		</section>

		<footer class="actions dx-pane">
			<Button variant="quiet" onclick={onretake}>Retake</Button>
			<Button variant="quiet" onclick={onadjust}>Adjust dials</Button>
			<Button variant="primary" size="lg" onclick={onnext}>
				Your tutor’s letter
				{#snippet icon()}<ArrowRight size={16} aria-hidden="true" />{/snippet}
			</Button>
		</footer>
	</aside>
</div>

<style>
	.body {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 460px;
		gap: var(--dx-gap);
		min-block-size: 0;
	}

	/* the sky */
	.sky {
		display: grid;
		grid-template-rows: auto minmax(0, 1fr) auto;
		justify-items: center;
		gap: 8px;
		padding: 22px 26px 16px;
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
		color: var(--dx-ink-3);
		font: 400 11.5px / 1.3 var(--dx-mono);
	}
	.title {
		margin-block-start: 6px;
		max-inline-size: 560px;
		font: 400 26px / 1.15 var(--dx-pixel);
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
	.fit {
		position: relative;
		inline-size: 100%;
		block-size: 100%;
		min-block-size: 360px;
		overflow: hidden;
	}
	.plot {
		position: absolute;
		left: 50%;
		top: 50%;
		inline-size: var(--w);
		block-size: var(--h);
		translate: -50% -50%;
		transform-origin: center;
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
		stroke: var(--dx-accent);
		stroke-width: 2;
	}
	.pull.touch {
		stroke-dasharray: 5 5;
		opacity: 0.6;
	}
	.core,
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
	}
	.glow,
	.pip {
		position: absolute;
		left: 0;
		top: 0;
		translate: -50% -50%;
	}
	.glow {
		inline-size: 76px;
		block-size: 76px;
	}
	.pip {
		inline-size: 14px;
		block-size: 14px;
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
		border-radius: var(--dx-r-sm);
		background: var(--dx-ink);
		color: var(--dx-ground);
		font: 600 11.5px / 1.5 var(--dx-mono);
		white-space: nowrap;
	}
	.note {
		font-size: 12.5px;
	}

	/* the side */
	.side {
		display: grid;
		grid-template-rows: auto minmax(0, 1fr) auto;
		gap: var(--dx-gap);
		min-block-size: 0;
	}
	.side > section {
		display: grid;
		align-content: start;
		gap: 12px;
		padding: 20px 22px;
	}
	.said {
		overflow: auto;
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
		font: 400 36px / 1 var(--dx-pixel);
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
		margin-block-start: 2px;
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
		font-size: 13.5px;
		line-height: 1.5;
	}
	.steps {
		display: grid;
		margin: 0;
		padding: 0;
		list-style: none;
		border-block-start: 1px solid var(--dx-line);
	}
	.steps li {
		display: grid;
		grid-template-columns: 9.5em 1fr auto;
		align-items: baseline;
		gap: 10px;
		padding: 7px 2px;
		border-block-end: 1px solid var(--dx-line);
		font-size: 13px;
	}
	.k {
		color: var(--dx-ink-3);
		font: 11px / 1.3 var(--dx-mono);
	}
	.mv {
		display: inline-flex;
		gap: 4px;
		color: var(--dx-ink-3);
		font: 11.5px / 1.3 var(--dx-mono);
		white-space: nowrap;
	}
	.big .mv {
		color: var(--dx-accent-ink);
	}
	.pace {
		margin-inline-start: 8px;
		font: 400 11px / 1 var(--dx-mono);
	}
	.pace::before {
		content: '· ';
	}
	.big .pick {
		color: var(--dx-ink);
		font-weight: 500;
	}
	.sr {
		position: absolute;
		inline-size: 1px;
		block-size: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
	.so {
		font-size: 14px;
		line-height: 1.6;
	}
	.moved {
		white-space: nowrap;
	}
	.moved b {
		padding: 0 5px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r-sm);
		font: 500 11.5px / 1.4 var(--dx-mono);
	}
	.motto {
		padding-block-start: 12px;
		border-block-start: 1px solid var(--dx-line);
		font-size: 13px;
	}
	.actions {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 6px;
		padding: 12px;
	}
	@media (max-width: 1100px) {
		.body {
			grid-template-columns: 1fr;
		}
	}
</style>
