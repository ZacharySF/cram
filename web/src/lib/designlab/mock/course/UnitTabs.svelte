<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import GraduationCap from '@lucide/svelte/icons/graduation-cap';
	import Check from '@lucide/svelte/icons/check';
	import Markdown from '#lib/components/Markdown.svelte';
	import PkButton from '../picked/PkButton.svelte';
	import PkCourseShell from '../people/sharing/PkCourseShell.svelte';
	import PkUnitMap from '../people/sharing/PkUnitMap.svelte';
	import { EDGES, UNITS } from '../data.ts';
	import { unitBox } from './mapAt.ts';
	import { UNIT, UNIT_CARDS } from './data.ts';

	/** q31 B: a wider right drawer with tabs Learn · Cards · Sources · Notes, on Learn; the map pans so the unit stays in view. */
	const TABS = [
		{ id: 'learn', label: 'Learn' },
		{ id: 'cards', label: 'Cards', n: UNIT_CARDS.length },
		{ id: 'sources', label: 'Sources', n: UNIT.refs.length },
		{ id: 'notes', label: 'Notes' }
	];
	const pct = (x: number) => `${Math.round(x * 100)}%`;
	let vw = $state(0);
	let vh = $state(0);
	const ring = $derived(vw ? unitBox(UNITS, UNIT.id, vw, vh) : null);
</script>

<PkCourseShell active="map">
	<section class="screen pk-pane">
		<div class="map" bind:clientWidth={vw} bind:clientHeight={vh}>
			<PkUnitMap units={UNITS} edges={EDGES} />
			{#if ring}<span class="ring" style:left={`${ring.x - 4}px`} style:top={`${ring.y - 4}px`} style:width={`${ring.w + 8}px`} style:height={`${ring.h + 8}px`}></span>{/if}
		</div>

		<aside class="drawer pk-raised">
			<header class="head">
				<div class="row">
					<span class="pk-chip" style:--tone="var(--dx-a3)"><i class="pk-dot"></i>{UNIT.status}</span>
					<span class="pk-faint small">{UNIT.module} · {UNIT.minutes} · {UNIT.weight} on the exam</span>
					<span class="grow"></span>
					<span class="close"><X /></span>
				</div>
				<h2 class="pk-title">{UNIT.title}</h2>
				<nav class="tabs">
					{#each TABS as t (t.id)}
						<span class="tab" class:on={t.id === 'learn'}>{t.label}{#if t.n}<span class="n">{t.n}</span>{/if}</span>
					{/each}
				</nav>
			</header>

			<div class="body">
				<div class="summary"><Markdown text={UNIT.summary} /></div>
				<section class="block">
					<h3 class="pk-label">By the end you can</h3>
					<ul class="objectives">
						{#each UNIT.objectives as o, i (i)}<li><Check /><Markdown text={o} inline /></li>{/each}
					</ul>
				</section>

				<section class="stats pk-sunk">
					<div><span class="pk-label">Recall now</span><span class="fig">{pct(UNIT.recall)}</span><span class="pk-faint small">{UNIT.recallWords}</span></div>
					<div><span class="pk-label">On exam day</span><span class="fig">{pct(UNIT.atExam)}</span><span class="pk-faint small">without review</span></div>
					<div><span class="pk-label">Mastery</span><span class="fig">{pct(UNIT.mastery)}</span><span class="pk-faint small">no checkpoint yet</span></div>
				</section>

				<section class="block">
					<PkButton variant="primary" size="lg" wide icon={GraduationCap}>Learn it with the tutor</PkButton>
					<div class="more">
						<PkButton>Checkpoint quiz</PkButton>
						<PkButton>Practice</PkButton>
						<PkButton variant="quiet">I already know this</PkButton>
					</div>
				</section>
			</div>
		</aside>
	</section>
</PkCourseShell>

<style>
	.screen {
		position: absolute;
		inset: 0;
		overflow: hidden;
	}
	.map {
		position: absolute;
		/* the map at full size, panned so Chain rule sits just left of the drawer */
		inset-block: 0;
		inset-inline-start: -360px;
		inline-size: 100%;
	}
	.ring {
		position: absolute;
		border: 2px solid var(--dx-accent);
		pointer-events: none;
	}
	.drawer {
		position: absolute;
		inset-block: 10px;
		inset-inline-end: 10px;
		inline-size: 600px;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		background: var(--dx-pane-solid, var(--dx-pane-2));
	}
	.head {
		display: grid;
		gap: 12px;
		padding: 16px 16px 0 28px;
		border-block-end: 1px solid var(--dx-line);
	}
	.row {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.grow {
		flex: 1;
	}
	.close {
		display: inline-grid;
		place-items: center;
		inline-size: 32px;
		block-size: 32px;
		border-radius: 999px;
		color: var(--dx-ink-2);
	}
	.close :global(svg) {
		inline-size: 18px;
		block-size: 18px;
	}
	.tabs {
		display: flex;
		gap: 4px;
		margin-block-start: 4px;
	}
	.tab {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		padding: 10px 14px 12px;
		margin-block-end: -1px;
		border-block-end: 2px solid transparent;
		color: var(--dx-ink-2);
		font: 500 14.5px / 1 var(--pk-ui);
	}
	.tab:first-child {
		padding-inline-start: 0;
	}
	.tab.on {
		border-block-end-color: var(--dx-accent);
		color: var(--dx-ink);
		font-weight: 600;
	}
	.n {
		padding: 2px 7px;
		border-radius: 999px;
		background: var(--dx-sunk);
		color: var(--dx-ink-3);
		font-size: 12px;
	}
	.body {
		overflow: hidden;
		display: grid;
		align-content: start;
		gap: 26px;
		padding: 24px 28px 28px;
	}
	.summary {
		font-size: 15.5px;
		line-height: 1.6;
	}
	.block {
		display: grid;
		gap: 12px;
	}
	.block h3 {
		margin: 0;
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
	.stats {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		padding: 16px 0;
	}
	.stats > div {
		display: grid;
		gap: 4px;
		padding-inline: 20px;
	}
	.stats > div + div {
		border-inline-start: 1px solid var(--dx-line);
	}
	.fig {
		font: 300 34px / 1.1 var(--pk-ui);
		letter-spacing: -0.02em;
	}
	.small {
		font-size: 13px;
	}
	.more {
		display: flex;
		gap: 8px;
	}
</style>
