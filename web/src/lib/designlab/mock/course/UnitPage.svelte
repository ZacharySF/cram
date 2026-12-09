<script lang="ts">
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import GraduationCap from '@lucide/svelte/icons/graduation-cap';
	import Layers from '@lucide/svelte/icons/layers';
	import Check from '@lucide/svelte/icons/check';
	import Meter from '#lib/dx/Meter.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import PkButton from '../picked/PkButton.svelte';
	import PkCourseShell from '../people/sharing/PkCourseShell.svelte';
	import SourceThumb from './SourceThumb.svelte';
	import { SOURCES, UNIT, UNIT_CARDS } from './data.ts';

	/** q31 A: a full page for the unit: what it covers, your recall, its cards, its sources, and Learn / Review. */
	const pct = (x: number) => `${Math.round(x * 100)}%`;
	const refs = UNIT.refs.map((r) => ({ ...r, s: SOURCES.find((s) => s.name === r.source)! }));
</script>

<PkCourseShell active="map">
	<section class="screen pk-pane">
		<span class="back pk-soft"><ArrowLeft />Map</span>

		<header class="hero">
			<div class="words">
				<span class="pk-chip" style:--tone="var(--dx-a3)"><i class="pk-dot"></i>{UNIT.status}</span>
				<h1 class="pk-title">{UNIT.title}</h1>
				<span class="pk-faint">{UNIT.module} · {UNIT.minutes} · {UNIT.weight} on the exam</span>
			</div>
			<div class="go">
				<PkButton size="lg" icon={Layers}>Review · {UNIT.due} due</PkButton>
				<PkButton variant="primary" size="lg" icon={GraduationCap}>Learn</PkButton>
			</div>
		</header>

		<div class="cols">
			<div class="main">
				<section class="block">
					<h2 class="pk-label">What it covers</h2>
					<div class="summary"><Markdown text={UNIT.summary} /></div>
					<ul class="objectives">
						{#each UNIT.objectives as o, i (i)}<li><Check /><Markdown text={o} inline /></li>{/each}
					</ul>
				</section>

				<section class="block">
					<h2 class="pk-label">Cards · {UNIT_CARDS.length}</h2>
					<ul class="cards pk-pane">
						{#each UNIT_CARDS as c (c.id)}
							<li>
								<span class="front"><Markdown text={c.front} inline /></span>
								<span class="pk-faint state" class:due={c.state === 'due now'}>{c.state}</span>
							</li>
						{/each}
					</ul>
				</section>
			</div>

			<aside class="side">
				<section class="recall pk-sunk">
					<h2 class="pk-label">Your recall</h2>
					<div class="figure-row">
						<span class="pk-figure">{pct(UNIT.recall)}</span>
						<span class="pk-soft">{UNIT.recallWords}</span>
					</div>
					<Meter value={UNIT.recall} mark={0.9} label="Recall 78%, target 90%" />
					<p class="pk-faint small">On exam day without review: {pct(UNIT.atExam)}. Mastery {pct(UNIT.mastery)}, no checkpoint yet.</p>
				</section>

				<section class="block">
					<h2 class="pk-label">Sources</h2>
					<ul class="refs">
						{#each refs as r (r.source)}
							<li>
								<span class="icon"><SourceThumb s={r.s} small /></span>
								<span class="ref">
									<span class="name">{r.source}</span>
									<span class="pk-faint small">{r.where}</span>
								</span>
							</li>
						{/each}
					</ul>
				</section>

				<section class="block">
					<h2 class="pk-label">On the map</h2>
					<p class="pk-soft small">Needs <b>{UNIT.needs.join(', ')}</b> first. Unlocks <b>{UNIT.unlocks.join(', ')}</b>.</p>
				</section>
			</aside>
		</div>
	</section>
</PkCourseShell>

<style>
	.screen {
		position: absolute;
		inset: 0;
		overflow: hidden;
		display: grid;
		grid-template-rows: auto auto minmax(0, 1fr);
		gap: 18px;
		padding: 26px 44px 32px;
	}
	.back {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		font-size: 14px;
	}
	.back :global(svg) {
		inline-size: 16px;
		block-size: 16px;
	}
	.hero {
		display: flex;
		align-items: end;
		gap: 24px;
		padding-block-end: 22px;
		border-block-end: 1px solid var(--dx-line);
	}
	.words {
		flex: 1;
		display: grid;
		justify-items: start;
		gap: 8px;
	}
	.go {
		display: flex;
		gap: 10px;
	}
	.cols {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 380px;
		gap: 48px;
		min-block-size: 0;
	}
	.main,
	.side {
		display: grid;
		align-content: start;
		gap: 28px;
		min-inline-size: 0;
	}
	.block {
		display: grid;
		gap: 10px;
	}
	.block h2 {
		margin: 0;
	}
	.summary {
		font-size: 15.5px;
		line-height: 1.6;
	}
	.objectives {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 6px;
		font-size: 14.5px;
		color: var(--dx-ink-2);
	}
	.objectives li {
		display: flex;
		align-items: baseline;
		gap: 10px;
	}
	.objectives :global(svg) {
		flex: none;
		inline-size: 14px;
		block-size: 14px;
		color: var(--dx-ink-3);
		transform: translateY(2px);
	}
	.cards {
		list-style: none;
		margin: 0;
		padding: 0;
		background: var(--dx-pane-solid, var(--dx-pane));
	}
	.cards li {
		display: flex;
		align-items: center;
		gap: 16px;
		min-block-size: 46px;
		padding: 8px 16px;
		font-size: 14px;
	}
	.cards li + li {
		border-block-start: 1px solid var(--dx-line);
	}
	.front {
		flex: 1;
		min-inline-size: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.state {
		flex: none;
		font-size: 12.5px;
	}
	.state.due {
		color: var(--dx-a2);
	}
	.recall {
		display: grid;
		gap: 12px;
		padding: 18px 20px 20px;
	}
	.recall h2 {
		margin: 0;
	}
	.figure-row {
		display: flex;
		align-items: baseline;
		gap: 12px;
	}
	.small {
		margin: 0;
		font-size: 13px;
		line-height: 1.5;
	}
	.refs {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 10px;
	}
	.refs li {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.icon {
		position: relative;
		flex: none;
		inline-size: 48px;
		block-size: 36px;
		overflow: hidden;
		border: 1px solid var(--dx-line);
	}
	.ref {
		display: grid;
		min-inline-size: 0;
	}
	.name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 14px;
	}
	b {
		font-weight: 600;
		color: var(--dx-ink);
	}
</style>
