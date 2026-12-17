<script lang="ts" module>
	export type LayoutV =
		| 'band-top'
		| 'band-bottom'
		| 'header'
		| 'hero'
		| 'rail'
		| 'vertical'
		| 'sideways'
		| 'docked'
		| 'tabs'
		| 'districts'
		| 'climb'
		| 'dock-bottom'
		| 'index'
		| 'sidebar';
</script>

<script lang="ts">
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import Flag from '@lucide/svelte/icons/flag';
	import MoveHorizontal from '@lucide/svelte/icons/move-horizontal';
	import Detail from './Detail.svelte';
	import Head from './Head.svelte';
	import Meter from './Meter.svelte';
	import Road from './Road.svelte';
	import Shell from './Shell.svelte';
	import { EXAM_LINE, PLAN, READY, ROAD, STATUS } from './data.ts';

	/**
	 * Question 1: the whole Exam prep page for MATH 151 at desktop size (1400 × 900), laid out as `v`. The road is the
	 * real one at a size bigger than today's in every layout; the meter is always an element of its own.
	 */
	let { v }: { v: LayoutV } = $props();

	let tab = $state<'road' | 'ready'>('road');
	let picked = $state(-1);
	let docked = $state(ROAD.you);
	const today = PLAN.days[0].items;

	/** the sideways road starts scrolled to you, once it has its width */
	function toYou(el: HTMLElement) {
		const id = requestAnimationFrame(() =>
			requestAnimationFrame(() => {
				const li = el.querySelector('.you')?.closest('li');
				if (li) el.scrollLeft = li.offsetLeft - el.clientWidth / 2;
			})
		);
		return () => cancelAnimationFrame(id);
	}
</script>

{#snippet todayList()}
	<div class="today">
		<span class="dx-label">Today · {today.length} things</span>
		<ol>
			{#each today as it, i (i)}<li>{it.title}</li>{/each}
		</ol>
	</div>
{/snippet}

{#snippet sideMeter()}
	<div class="navmeter"><span class="dx-label">Ready for the final</span><Meter v="gauge" scale={0.72} card={false} /></div>
{/snippet}

<Shell side={v === 'sidebar' ? sideMeter : undefined} navW={v === 'sidebar' ? 260 : 220} pad={v === 'hero' ? '0' : undefined}>
	{#if v === 'band-top'}
		<div class="stack">
			<Head status={false} />
			<section class="band">
				<div class="g"><Meter v="gauge" scale={0.8} card={false} /></div>
				<div class="bt">
					<p class="status">{STATUS.text}</p>
					{@render todayList()}
				</div>
			</section>
			<Road stopSize={52} labelSize={16} bind:picked />
		</div>
	{:else if v === 'band-bottom'}
		<div class="stack">
			<Head />
			<Road stopSize={56} labelSize={16} bind:picked />
			<Meter v="bar" />
		</div>
	{:else if v === 'header'}
		<div class="stack">
			<Head>
				{#snippet end()}<Meter v="chip" card={false} />{/snippet}
			</Head>
			<Road stopSize={64} labelSize={18} bind:picked />
		</div>
	{:else if v === 'hero'}
		<section class="hero">
			<header class="heroHead">
				<h1 class="dx-title">Exam prep</h1>
				<span class="dx-soft">{EXAM_LINE}</span>
				<span class="status">{STATUS.text}</span>
			</header>
			<Road stopSize={72} labelSize={19} bind:picked />
			<span class="cue dx-label"><ArrowDown />How ready you are</span>
		</section>
		<section class="below">
			<h2 class="h2">How ready you are</h2>
			<div class="belowGrid">
				<Meter v="gauge" scale={1.4} />
				<Meter v="chapters" />
			</div>
		</section>
	{:else if v === 'rail'}
		<div class="stack">
			<Head status={false} />
			<div class="railGrid">
				<Road stopSize={52} labelSize={16} bind:picked />
				<aside class="rail">
					<Meter v="gauge" scale={1.05} card={false} />
					<p class="status">{STATUS.text}</p>
					{@render todayList()}
				</aside>
			</div>
		</div>
	{:else if v === 'vertical'}
		<div class="stack">
			<Head />
			<div class="vertGrid">
				<div class="vroad"><Road per={1} stopSize={44} labelSize={18} detail={false} bind:picked /></div>
				<aside class="stick side">
					<Meter v="gauge" scale={1.1} />
					{#if picked >= 0}<Detail i={picked} docked />{/if}
				</aside>
			</div>
		</div>
	{:else if v === 'sideways'}
		<div class="stack">
			<Head>
				{#snippet end()}<span class="dx-label hint"><MoveHorizontal />Scroll sideways along the road</span>{/snippet}
			</Head>
			<Meter v="numbers" />
			<div class="scroller" {@attach toYou}>
				<div class="long"><Road per={21} stopSize={84} labelSize={18} detail={false} bind:picked /></div>
			</div>
			<Detail i={picked >= 0 ? picked : ROAD.you} docked />
		</div>
	{:else if v === 'docked'}
		<div class="stack">
			<Head>
				{#snippet end()}<Meter v="chip" card={false} />{/snippet}
			</Head>
			<div class="dockGrid">
				<Road stopSize={48} labelSize={15} detail={false} bind:picked={docked} />
				<aside class="stick"><Detail i={docked >= 0 ? docked : ROAD.you} docked /></aside>
			</div>
		</div>
	{:else if v === 'tabs'}
		<div class="stack">
			<Head>
				{#snippet end()}
					<span class="tabs" role="tablist">
						<button type="button" role="tab" class="dx-dith" class:on={tab === 'road'} aria-selected={tab === 'road'} onclick={() => (tab = 'road')}>Road</button>
						<button type="button" role="tab" class="dx-dith" class:on={tab === 'ready'} aria-selected={tab === 'ready'} onclick={() => (tab = 'ready')}>Readiness · {READY}%</button>
					</span>
				{/snippet}
			</Head>
			{#if tab === 'road'}
				<Road stopSize={72} labelSize={19} bind:picked />
			{:else}
				<div class="belowGrid">
					<Meter v="gauge" scale={1.6} />
					<Meter v="chapters" />
				</div>
			{/if}
		</div>
	{:else if v === 'districts'}
		<div class="stack">
			<Head status={false} />
			<Meter v="bar" />
			<Road per={7} stopSize={46} labelSize={15} districts bind:picked />
		</div>
	{:else if v === 'climb'}
		<div class="stack">
			<Head />
			<div class="climbGrid">
				<aside class="stick"><Meter v="altitude" /></aside>
				<div class="mountain">
					<span class="summit"><Flag />Final exam · the summit</span>
					<Road per={5} stopSize={52} labelSize={16} climb bind:picked />
				</div>
			</div>
		</div>
	{:else if v === 'dock-bottom'}
		<div class="stack">
			<Head />
			<Road stopSize={60} labelSize={17} bind:picked />
		</div>
		<footer class="foot"><Meter v="bar" card={false} /></footer>
	{:else if v === 'index'}
		<div class="stack">
			<Head />
			<div class="indexGrid">
				<aside class="stick"><Meter v="chapters" /></aside>
				<Road stopSize={52} labelSize={16} bind:picked />
			</div>
		</div>
	{:else}
		<div class="stack">
			<Head />
			<Road stopSize={60} labelSize={17} bind:picked />
		</div>
	{/if}
</Shell>

<style>
	.stack {
		display: grid;
		align-content: start;
		gap: 22px;
	}
	.status {
		margin: 0;
		font-size: 15px;
		color: var(--dx-a2);
	}
	.h2 {
		margin: 0;
		font-family: var(--dx-pixel);
		font-weight: 400;
		font-size: 22px;
	}
	.band {
		display: grid;
		grid-template-columns: 240px minmax(0, 1fr);
		gap: 36px;
		align-items: center;
		padding: 18px 22px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-sunk);
	}
	.bt {
		display: grid;
		gap: 12px;
	}
	.today {
		display: grid;
		gap: 6px;
	}
	.today ol {
		display: grid;
		gap: 3px;
		margin: 0;
		padding-inline-start: 18px;
		font-size: 13px;
		color: var(--dx-ink-2);
	}
	.band .today ol {
		grid-template-columns: 1fr 1fr;
		column-gap: 28px;
	}
	.today li {
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
	}
	.hero {
		display: flex;
		flex-direction: column;
		gap: 18px;
		min-block-size: 100%;
		padding: 18px 22px 14px;
	}
	.heroHead {
		display: flex;
		align-items: baseline;
		gap: 18px;
	}
	.heroHead .status {
		margin-inline-start: auto;
	}
	/* held to the screen's foot while the road is in view, so the meter below is never a secret */
	.cue {
		position: sticky;
		inset-block-end: 10px;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		align-self: center;
		margin-block-start: auto;
		padding: 5px 12px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane-solid);
	}
	.cue :global(svg),
	.hint :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}
	.below {
		display: grid;
		gap: 18px;
		padding: 28px 22px 40px;
		border-block-start: 1px solid var(--dx-line);
	}
	.belowGrid {
		display: grid;
		grid-template-columns: 420px minmax(0, 1fr);
		gap: 24px;
		align-items: start;
	}
	.railGrid {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 300px;
		gap: 32px;
		align-items: start;
	}
	.rail {
		position: sticky;
		inset-block-start: 0;
		display: grid;
		gap: 18px;
		padding-inline-start: 28px;
		border-inline-start: 1px solid var(--dx-line-2);
	}
	.stick {
		position: sticky;
		inset-block-start: 0;
	}
	.vertGrid {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 320px;
		gap: 32px;
		align-items: start;
	}
	.vroad {
		padding-inline-start: 60px;
	}
	.climbGrid .stick {
		block-size: 640px;
	}
	.side {
		display: grid;
		gap: 16px;
	}
	.scroller {
		overflow-x: auto;
		border-block: 1px solid var(--dx-line);
		padding-block: 8px;
	}
	.long {
		inline-size: 4200px;
	}
	.hint {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
	.dockGrid {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 360px;
		gap: 24px;
		align-items: start;
	}
	.tabs {
		display: inline-flex;
		border: 1px solid var(--dx-line-2);
	}
	.tabs button {
		padding: 7px 16px;
		border: 0;
		background: none;
		color: var(--dx-ink-2);
		font-family: var(--dx-mono);
		font-size: 12px;
		cursor: pointer;
	}
	.tabs button.on {
		color: var(--dx-ink);
	}
	.climbGrid {
		display: grid;
		grid-template-columns: 200px minmax(0, 1fr);
		gap: 32px;
		align-items: start;
	}
	.mountain {
		position: relative;
		display: grid;
		gap: 4px;
		isolation: isolate;
	}
	.mountain::before {
		content: '';
		position: absolute;
		inset: 0 -10px -10px;
		z-index: -1;
		background: var(--dx-sunk);
		clip-path: polygon(0 100%, 18% 55%, 30% 66%, 52% 0, 70% 40%, 82% 30%, 100% 100%);
	}
	.summit {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		justify-self: start;
		margin-inline-start: 20px;
		padding: 6px 12px;
		border: 1px solid var(--dx-accent);
		background: var(--dx-pane-solid);
		font-family: var(--dx-mono);
		font-size: 12px;
		color: var(--dx-accent-ink);
	}
	.summit :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}
	.foot {
		position: sticky;
		inset-block-end: -40px;
		margin: 24px -22px -40px;
		padding: 14px 22px;
		border-block-start: 1px solid var(--dx-line-2);
		background: var(--dx-pane-solid);
	}
	.indexGrid {
		display: grid;
		grid-template-columns: 300px minmax(0, 1fr);
		gap: 32px;
		align-items: start;
	}
	.navmeter {
		display: grid;
		gap: 10px;
		padding: 12px 8px;
		border-block-start: 1px solid var(--dx-line);
	}
</style>
