<script lang="ts">
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Markdown from '#lib/components/Markdown.svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import PkFrame from '../picked/PkFrame.svelte';
	import PkButton from '../picked/PkButton.svelte';
	import DialBar from './parts/DialBar.svelte';
	import TypeEmblem from './parts/TypeEmblem.svelte';
	import LabBar from './find-cd/LabBar.svelte';
	import Gears from './parts/Gears.svelte';
	import { ranked } from './find-cd/nearest.ts';
	import { DIALS, RESULT, TELLINGS, type, type DialId } from './learn.ts';

	/**
	 * q46 D, dials lab: the six dials as big sliders on the left, "How a new idea starts" mid-drag over to "Let me
	 * try first". On the right, the tutor's next message rewritten for these dials (the gears picture leads, a
	 * question before any explaining, a strict line, explain it back), the changed paragraph marked and a "What
	 * changed" note holding the version it replaced. The nearest type, computed from the sliders, sits at the top,
	 * just flipped from The Cartographer to The Sparring Partner.
	 */
	const DRAG: DialId = 'start';
	const dragged = DIALS.find((d) => d.id === DRAG)!;
	const dials = RESULT.dials;
	// the nearest type from the sliders; the mix-in stays the lab's verdict (RESULT), which also weighs the taste test
	const near = ranked(dials)[0];
	const next = type(RESULT.secondary);
	const was = ranked({ ...dials, [DRAG]: 30 })[0];

	const SIDE_WORD: Record<DialId, [string, string]> = {
		start: ['Example first', 'Question first'],
		see: ['Words lead', 'Picture leads'],
		hook: ['How first', 'Why first'],
		pace: ['Bite-sized', 'Deep dive'],
		push: ['Gentle', 'Strict'],
		prove: ['Drill', 'Explain back']
	};
	const example = TELLINGS.find((t) => t.id === 'example')!.text;
</script>

<PkFrame>
	<div class="screen">
		<LabBar step="Dials lab">
			{#snippet end()}
				<span class="near">
					<span class="was pk-faint">was <s>{was.name}</s><ArrowRight aria-hidden="true" /></span>
					<TypeEmblem id={near.id} size={38} />
					<span class="who">
						<span class="pk-label">Nearest type</span>
						<b>{near.name}<span class="mix pk-faint">, a little {next.name.replace('The ', '')}</span></b>
					</span>
				</span>
			{/snippet}
		</LabBar>

		<div class="body">
			<section class="dials pk-pane">
				<header>
					<h1 class="pk-h2">Tune how your tutor teaches</h1>
					<p class="pk-soft lede">Each dial picks between methods that work. Drag one; the message rewrites.</p>
				</header>

				<div class="list">
					{#each DIALS as d (d.id)}
						{@const dragging = d.id === DRAG}
						<div class="row" class:dragging>
							<DialBar dial={d} value={dials[d.id]} state={dragging ? 'drag' : 'rest'} />
							<span class="does">
								{#if dragging}<span class="prev pk-faint">was {d.low.label} ·</span>{/if}
								{dials[d.id] >= 50 ? d.high.does : d.low.does}
							</span>
						</div>
					{/each}
				</div>

				<footer class="foot">
					<PkButton variant="quiet" icon={RotateCcw}>Back to my lab result</PkButton>
					<PkButton variant="primary" size="lg">Teach me like this</PkButton>
				</footer>
			</section>

			<section class="preview pk-pane">
				<header class="phead">
					<div>
						<span class="pk-label">Live preview · the chain rule</span>
						<h2 class="pk-h2">Your tutor’s next message</h2>
					</div>
					<span class="tags">
						{#each DIALS as d (d.id)}
							<span class="pk-chip" class:on={d.id === DRAG}>{SIDE_WORD[d.id][dials[d.id] >= 50 ? 1 : 0]}</span>
						{/each}
					</span>
				</header>

				<div class="stage">
					<article class="bubble pk-raised">
						<span class="from">
							<span class="pk-avatar">T</span>
							<b>Tutor</b>
							<span class="pk-faint">· strict, one question at a time</span>
						</span>

						<figure class="fig pk-sunk">
							<Gears ask width={300} />
							<figcaption class="pk-faint"><Markdown text={'Gear $x$ turns gear $u$; gear $u$ turns gear $y$.'} inline /></figcaption>
						</figure>

						<div class="changed">
							<span class="mark" aria-hidden="true"><DitherFill ramp="up" from={0.2} to={1} cell={2} colors={[ink.accent]} /></span>
							<Markdown text={'Before I explain anything: $u$ turns **twice** for each turn of $x$, and $y$ turns **three times** for each turn of $u$. One turn of $x$ turns $y$ how many times?'} />
							<span class="flag">new</span>
						</div>

						<p class="strict">Commit to a number. No hints until you’ve tried twice.</p>
						<p class="back pk-soft">Then tell me in one sentence why it works, as if I’d never seen it.</p>
					</article>

					<aside class="diff">
						<span class="dh"><span class="pk-label">What changed</span><span class="pk-chip on">{dragged.name}</span></span>
						<div class="line gone">
							<span class="sign">−</span>
							<span class="txt"><Markdown text={`Opened with one solved: ${example}`} /></span>
						</div>
						<div class="line came">
							<span class="sign">+</span>
							<span class="txt">Opens with a question; nothing is explained until you’ve answered.</span>
						</div>
						<p class="why pk-faint">{dragged.evidence}</p>
					</aside>
				</div>

				<footer class="pfoot pk-faint">Preview only, nothing is sent. Picture and words both stay in every message; the dials pick which one leads.</footer>
			</section>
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
		grid-template-columns: 600px 1fr;
		gap: 6px;
		min-block-size: 0;
	}

	/* ---- nearest type, top right ---- */
	.near {
		display: inline-flex;
		align-items: center;
		gap: 12px;
	}
	.who {
		display: grid;
		gap: 1px;
	}
	.who .pk-label {
		font-size: 11.5px;
	}
	.who b {
		font-weight: 600;
		font-size: 15px;
		line-height: 1.2;
	}
	.mix {
		font-weight: 400;
		font-size: 13.5px;
	}
	.was {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		margin-inline-end: 4px;
		font-size: 12.5px;
		white-space: nowrap;
	}
	.was s {
		text-decoration-color: var(--dx-line-3);
	}
	.was :global(svg) {
		inline-size: 13px;
		block-size: 13px;
	}

	/* ---- the dials ---- */
	.dials {
		display: grid;
		grid-template-rows: auto 1fr auto;
		gap: 18px;
		padding: 26px 36px 20px;
		min-block-size: 0;
	}
	.lede {
		margin: 6px 0 0;
		font-size: 14px;
	}
	.list {
		display: grid;
		align-content: center;
		gap: 4px;
	}
	.row {
		display: grid;
		gap: 4px;
		padding: 8px 16px;
		border: 1px solid transparent;
		border-radius: 10px;
	}
	.row :global(.track) {
		block-size: 12px;
	}
	.row.dragging {
		border-color: var(--dx-line-2);
		background: var(--dx-sunk);
	}
	.does {
		overflow: hidden;
		font-size: 13px;
		line-height: 1.35;
		color: var(--dx-ink-3);
		white-space: nowrap;
		text-overflow: ellipsis;
	}
	.dragging .does {
		color: var(--dx-ink);
		white-space: normal;
	}
	.prev {
		font-size: 12.5px;
	}
	.foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding-block-start: 18px;
		border-block-start: 1px solid var(--dx-line);
	}

	/* ---- the live preview ---- */
	.preview {
		display: grid;
		grid-template-rows: auto 1fr auto;
		min-block-size: 0;
		background: oklch(0.1 var(--dx-c) var(--dx-h) / 0.88);
	}
	.phead {
		display: grid;
		gap: 14px;
		padding: 26px 32px 0;
	}
	.phead h2 {
		margin-block-start: 4px;
	}
	.tags {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.tags .pk-chip {
		font-size: 12.5px;
		padding: 3px 11px;
	}
	.stage {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 236px;
		align-items: start;
		align-content: center;
		gap: 22px;
		padding: 18px 32px;
		min-block-size: 0;
	}
	.bubble {
		display: grid;
		gap: 16px;
		padding: 20px 26px 24px;
		border-radius: 4px 18px 18px 18px;
		font-size: 16.5px;
		line-height: 1.55;
	}
	.bubble :global(p),
	.bubble p {
		margin: 0;
	}
	.from {
		display: flex;
		align-items: center;
		gap: 10px;
		font-size: 13.5px;
	}
	.from .pk-avatar {
		inline-size: 26px;
		block-size: 26px;
		font-size: 12px;
	}
	.from b {
		font-weight: 600;
	}
	.fig {
		display: grid;
		justify-items: center;
		gap: 4px;
		margin: 0;
		padding: 16px 20px 12px;
		border-radius: 10px;
	}
	.fig figcaption {
		font-size: 12.5px;
	}
	.changed {
		position: relative;
		padding: 2px 44px 2px 16px;
	}
	.changed .mark {
		position: absolute;
		inset-block: 2px;
		inset-inline-start: -2px;
		inline-size: 4px;
		border-radius: 2px;
		overflow: hidden;
	}
	.changed :global(strong) {
		font-weight: 600;
	}
	.flag {
		position: absolute;
		inset-block-start: 4px;
		inset-inline-end: 0;
		padding: 1px 6px;
		border: 1px solid color-mix(in oklch, var(--dx-accent) 55%, transparent);
		border-radius: 4px;
		color: var(--dx-accent-ink);
		font: 500 10.5px / 1.4 var(--dx-mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
	.strict {
		font-weight: 600;
	}
	.back {
		font-size: 15px;
	}

	.diff {
		display: grid;
		gap: 12px;
		padding-block-start: 6px;
		font-size: 13px;
		line-height: 1.45;
	}
	.dh {
		display: grid;
		justify-items: start;
		gap: 8px;
	}
	.line {
		display: grid;
		grid-template-columns: 14px 1fr;
		gap: 6px;
	}
	.sign {
		font: 500 13px / 1.45 var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.gone .txt {
		color: var(--dx-ink-3);
		text-decoration: line-through;
		text-decoration-color: var(--dx-line-3);
	}
	.gone .txt :global(p) {
		margin: 0;
	}
	.came .sign,
	.came .txt {
		color: var(--dx-ink);
	}
	.came .sign {
		color: var(--dx-accent-ink);
	}
	.why {
		margin: 4px 0 0;
		padding-block-start: 12px;
		border-block-start: 1px solid var(--dx-line);
		font-size: 12.5px;
	}
	.pfoot {
		padding: 14px 32px 18px;
		border-block-start: 1px solid var(--dx-line);
		font-size: 12.5px;
	}
</style>
