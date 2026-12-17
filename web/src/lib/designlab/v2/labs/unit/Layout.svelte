<script lang="ts" module>
	export type LayoutV = 'tabs' | 'one' | 'compact' | 'sticky' | 'railnav' | 'split' | 'cardsaway' | 'next' | 'outline' | 'reader' | 'tiles' | 'panel' | 'folds';
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import Layers from '@lucide/svelte/icons/layers';
	import PanelRight from '@lucide/svelte/icons/panel-right';
	import Button from '#lib/dx/Button.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import Staircase from '#lib/components/levels/Staircase.svelte';
	import Cards from './Cards.svelte';
	import UnitMenu from '#lib/components/unit/UnitMenu.svelte';
	import UnitOutline from '#lib/components/unit/UnitOutline.svelte';
	import { partAnchor } from '#lib/components/unit/notes.ts';
	import { BAND_LABEL, bandMask } from '#lib/components/exam/band.ts';
	import Acts from './Acts.svelte';
	import GoalList from './GoalList.svelte';
	import Head from './Head.svelte';
	import Info from './Info.svelte';
	import LevelStrip from './LevelStrip.svelte';
	import NotesPart from './NotesPart.svelte';
	import Shell from './Shell.svelte';
	import { ABOUT, CARDS, GOALS, LEVEL, LEVEL_SHORT, NEXT, NOTES, PARSED, STATE, STORE, UNIT } from './data.ts';
	import { ALL } from './menus.ts';

	/**
	 * Question 1: the whole unit page for "Computing limits" at desktop size (1400 × 900), laid out as `v`. The notes,
	 * the outline, the staircase and the cards are the real ones on his notes and cards; tabs, folds and the drawer work
	 * in Look closer, and every link jumps inside the mock.
	 */
	let { v }: { v: LayoutV } = $props();

	type Tab = 'notes' | 'cards' | 'goals' | 'level' | 'about';
	let tab = $state<Tab>('notes');
	let drawer = $state(false);
	let view = $state<'home' | 'notes'>('home');
	let opened = $state<string[]>([]);
	const fold = (k: string) => (opened = opened.includes(k) ? opened.filter((x) => x !== k) : [...opened, k]);

	const PARTS = PARSED.parts.map((p, i) => ({ title: p.title, goals: p.goals, id: partAnchor(i, p.title) }));
	const covered = NOTES.check?.covered ?? null;
	const read = NOTES.check?.read ?? [];
</script>

{#snippet rail(goals: boolean, cards = true)}
	<UnitOutline notes={PARSED} goals={goals ? UNIT.objectives : []} {covered} cards={cards ? CARDS.length : null} {read} />
{/snippet}

{#snippet notesRail(goals: boolean, cards = true)}
	<div class="twocol">
		{@render rail(goals, cards)}
		<div class="col"><NotesPart />{#if cards}<Cards />{/if}</div>
	</div>
{/snippet}

{#snippet band(b: (typeof GOALS)[number]['band'])}
	<i class="band" class:none={b === 'notStarted'} style:mask={bandMask(b)} title={BAND_LABEL[b]}></i>
{/snippet}

{#snippet tabBar(tabs: [Tab, string][])}
	<div class="tabs" role="tablist">
		{#each tabs as [k, label] (k)}
			<button type="button" role="tab" class="dx-dith" class:on={tab === k} aria-selected={tab === k} onclick={() => (tab = k)}>{label}</button>
		{/each}
	</div>
{/snippet}

{#snippet section(k: string, label: string, sub: string, body: Snippet)}
	<section class="foldsec">
		<button type="button" class="foldhead dx-dith" aria-expanded={opened.includes(k)} onclick={() => fold(k)}>
			<ChevronRight class={opened.includes(k) ? 'down' : ''} /><span class="fl">{label}</span><span class="dx-faint fs">{sub}</span>
		</button>
		{#if opened.includes(k)}<div class="foldbody">{@render body()}</div>{/if}
	</section>
{/snippet}

{#snippet cardsBody()}<Cards />{/snippet}
{#snippet goalsBody()}<GoalList v="strength" label={false} />{/snippet}
{#snippet levelBody()}<Staircase store={STORE} unitId={UNIT.id} />{/snippet}
{#snippet aboutBody()}<Info row />{/snippet}
{#snippet notesBody()}{@render notesRail(false, false)}{/snippet}

{#if v === 'tabs'}
	<Shell>
		<div class="stack">
			<Head acts="one" menus={false} compact rule={false}>
				{#snippet chip()}<LevelStrip v="chip" />{/snippet}
			</Head>
			{@render tabBar([
				['notes', `Notes`],
				['cards', `Cards · ${CARDS.length}`],
				['goals', `Goals · ${GOALS.length}`],
				['level', `Level ${LEVEL.level}`],
				['about', 'About']
			])}
			{#if tab === 'notes'}{@render notesRail(false, false)}
			{:else if tab === 'cards'}<Cards />
			{:else if tab === 'goals'}<div class="narrow"><GoalList v="strength" /></div>
			{:else if tab === 'level'}<Staircase store={STORE} unitId={UNIT.id} />
			{:else}<div class="summary"><Markdown text={UNIT.summary} /></div><Info row />{/if}
		</div>
	</Shell>
{:else if v === 'one'}
	<Shell>
		<div class="stack">
			<Head acts="one" menus={false} />
			<LevelStrip v="slim" />
			{@render notesRail(true)}
		</div>
	</Shell>
{:else if v === 'compact'}
	<Shell>
		<div class="stack">
			<Head acts="split" menus={false} compact>
				{#snippet chip()}<LevelStrip v="chip" /><span class="dx-chip" style:--tone="var(--dx-accent-ink)">knew it</span>{/snippet}
			</Head>
			{@render notesRail(true)}
		</div>
	</Shell>
{:else if v === 'sticky'}
	<Shell>
		<div class="stack">
			<Head acts={null} menus={false} rule={false} />
			<nav class="secbar" aria-label="On this page">
				<a href="#notes">Notes</a><a href="#cards">Cards · {CARDS.length}</a><a href="#goals">Goals · {GOALS.length}</a><a href="#level">Level {LEVEL.level}</a><a href="#about">About</a>
				<span class="grow"></span><Acts v="one" size="md" />
			</nav>
			<NotesPart />
			<Cards />
			<div id="goals" class="narrow"><GoalList v="strength" /></div>
			<div id="level"><Staircase store={STORE} unitId={UNIT.id} /></div>
			<div id="about"><Info row /></div>
		</div>
	</Shell>
{:else if v === 'railnav'}
	<Shell pad="0" scroll={false}>
		<div class="railnav">
			<aside class="navrail">
				<a class="back dx-soft" href="#map"><ArrowLeft />Map</a>
				<Button variant="primary" wide>{#snippet icon()}<Layers />{/snippet}{NEXT.label}</Button>
				<LevelStrip v="mini" />
				{@render rail(false)}
				<GoalList v="jump" />
				<UnitMenu label="More" icon={Ellipsis} items={ALL} align="start" />
			</aside>
			<div class="navmain">
				<h1 class="dx-title name">{UNIT.title}</h1>
				<span class="dx-faint">{ABOUT}</span>
				<NotesPart />
				<Cards />
			</div>
		</div>
	</Shell>
{:else if v === 'split'}
	<Shell pad="0" scroll={false}>
		<div class="split">
			<div class="study">
				<Head acts={null} menus={false} compact rule={false} />
				<NotesPart />
			</div>
			<aside class="ref">
				<Acts v="one" />
				<LevelStrip v="mini" />
				<GoalList v="strength" />
				<Cards />
			</aside>
		</div>
	</Shell>
{:else if v === 'cardsaway'}
	<Shell>
		<div class="stack">
			<Head acts="one" menus={false} compact>
				{#snippet chip()}<LevelStrip v="chip" /><a class="cardslink" href="#cards">Cards · {CARDS.length} <ArrowRight /></a>{/snippet}
			</Head>
			{@render notesRail(false, false)}
			<a class="cardsrow dx-dith" href="#cards" id="cards"><Layers />Cards · {CARDS.length}, {STATE.cardsDue} ready<span class="dx-faint">on their own page</span><ArrowRight /></a>
		</div>
	</Shell>
{:else if v === 'next'}
	<Shell>
		<div class="stack">
			<Head acts={null} menus={false} rule={false} />
			<Acts v="next" />
			<div class="tiles3">
				<a class="tile dx-dith" href="#notes"><span class="dx-label">Notes</span><b>{PARTS.length} parts</b><span class="dx-faint">Covers {covered?.length ?? 0}/{GOALS.length} goals</span></a>
				<a class="tile dx-dith" href="#cards"><span class="dx-label">Cards</span><b>{CARDS.length}</b><span class="dx-faint">{STATE.cardsDue} ready to review</span></a>
				<a class="tile dx-dith" href="#level"><span class="dx-label">Level</span><b>{LEVEL.level} of 5</b><span class="dx-faint">{LEVEL_SHORT}</span></a>
			</div>
			{@render notesRail(true)}
			<div id="level"><Staircase store={STORE} unitId={UNIT.id} /></div>
		</div>
	</Shell>
{:else if v === 'outline'}
	<Shell>
		<div class="stack">
			<Head acts="one" menus={false} rule={false} />
			<ol class="toc">
				{#each PARTS as p, i (p.id)}
					<li>
						<a class="tocrow dx-dith" href="#{p.id}">
							<span class="tn">{i + 1}</span>
							<span class="tt"><Markdown text={p.title} inline /></span>
							<span class="tg">{#each p.goals as g (g)}{@render band(GOALS[g - 1].band)}{/each}</span>
						</a>
					</li>
				{/each}
				<li><a class="tocrow dx-dith" href="#cards"><span class="tn">·</span><span class="tt">Cards · {CARDS.length}</span><span class="tg dx-faint">{STATE.cardsDue} ready</span></a></li>
				<li><a class="tocrow dx-dith" href="#level"><span class="tn">·</span><span class="tt">Level {LEVEL.level}</span><span class="tg dx-faint">{LEVEL_SHORT}</span></a></li>
			</ol>
			<NotesPart />
			<Cards />
			<div id="level"><Staircase store={STORE} unitId={UNIT.id} /></div>
		</div>
	</Shell>
{:else if v === 'reader'}
	<Shell pad="0" scroll={false}>
		<div class="readgrid">
			<div class="readbar">
				<a class="back dx-soft" href="#map"><ArrowLeft />Map</a>
				<span class="rbt">{UNIT.title}</span>
				<LevelStrip v="chip" />
				<Button variant="primary">{#snippet icon()}<Layers />{/snippet}{NEXT.label}</Button>
				<button type="button" class="drawbtn dx-dith" aria-expanded={drawer} onclick={() => (drawer = !drawer)}><PanelRight />Unit</button>
			</div>
			<div class="readscroll">
				<div class="reader">
					<NotesPart />
					<Cards />
				</div>
			</div>
			{#if drawer}
				<aside class="drawer dx-pane dx-raised">
					{@render rail(false)}
					<GoalList v="strength" />
					<Info />
				</aside>
			{/if}
		</div>
	</Shell>
{:else if v === 'tiles'}
	<Shell>
		{#if view === 'home'}
			<div class="stack">
				<Head acts="one" menus={false} rule={false} />
				<div class="tilegrid">
					<section class="box notesbox">
						<div class="boxhead"><span class="dx-label">Notes · {PARTS.length} parts</span><Button variant="quiet" onclick={() => (view = 'notes')}>Read</Button></div>
						<ol class="plist">
							{#each PARTS as p, i (p.id)}<li><button type="button" class="prow dx-dith" onclick={() => (view = 'notes')}><b>{i + 1}</b><Markdown text={p.title} inline /></button></li>{/each}
						</ol>
					</section>
					<section class="box"><div class="boxhead"><span class="dx-label">Goals</span></div><GoalList v="strength" label={false} /></section>
					<section class="box wide"><Staircase store={STORE} unitId={UNIT.id} compact /></section>
					<section class="box"><div class="boxhead"><span class="dx-label">Cards · {CARDS.length}</span><Button variant="quiet">{#snippet icon()}<Layers />{/snippet}Review {STATE.cardsDue} ready</Button></div></section>
				</div>
			</div>
		{:else}
			<div class="stack">
				<button type="button" class="back dx-soft plain" onclick={() => (view = 'home')}><ArrowLeft />{UNIT.title}</button>
				{@render notesRail(false, false)}
			</div>
		{/if}
	</Shell>
{:else if v === 'panel'}
	<Shell>
		<div class="stack">
			<Head acts={null} menus={false} compact />
			<div class="panelgrid">
				{@render rail(false)}
				<div class="col"><NotesPart /><Cards /></div>
				<aside class="progress">
					<Acts v="one" />
					<LevelStrip v="mini" />
					<GoalList v="strength" />
				</aside>
			</div>
		</div>
	</Shell>
{:else}
	<Shell>
		<div class="stack">
			<Head acts="one" menus={false} rule={false} />
			{@render section('notes', 'Notes', `${PARTS.length} parts · covers ${covered?.length ?? 0}/${GOALS.length} goals`, notesBody)}
			{@render section('cards', `Cards · ${CARDS.length}`, `${STATE.cardsDue} ready to review`, cardsBody)}
			{@render section('goals', `Goals · ${GOALS.length}`, 'how well you know each', goalsBody)}
			{@render section('level', `Level ${LEVEL.level}`, LEVEL_SHORT, levelBody)}
			{@render section('about', 'About', 'recall, sources, the map', aboutBody)}
		</div>
	</Shell>
{/if}

<style>
	.stack {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 20px;
	}
	.twocol {
		display: grid;
		grid-template-columns: 200px minmax(0, 1fr);
		align-items: start;
		gap: 40px;
	}
	.col {
		display: grid;
		gap: 28px;
		min-inline-size: 0;
	}
	.narrow {
		max-inline-size: 620px;
	}
	.summary {
		font-size: 15px;
		line-height: 1.6;
	}
	.summary :global(p) {
		margin: 0;
	}
	.tabs {
		display: flex;
		gap: 2px;
		border-block-end: 1px solid var(--dx-line);
	}
	.tabs button {
		padding: 9px 16px;
		border: 0;
		border-block-end: 2px solid transparent;
		margin-block-end: -1px;
		background: none;
		color: var(--dx-ink-3);
		font: 12px var(--dx-mono);
		cursor: pointer;
	}
	.tabs button.on {
		color: var(--dx-ink);
		border-color: var(--dx-accent);
	}
	.secbar {
		position: sticky;
		inset-block-start: 0;
		z-index: 4;
		display: flex;
		align-items: center;
		gap: 4px;
		margin-inline: -40px;
		padding: 8px 40px;
		border-block: 1px solid var(--dx-line);
		background: var(--dx-pane-solid);
	}
	.secbar a {
		padding: 6px 12px;
		color: var(--dx-ink-2);
		font: 12px var(--dx-mono);
		text-decoration: none;
	}
	.secbar a:hover {
		color: var(--dx-ink);
	}
	.grow {
		flex: 1;
	}
	.railnav {
		display: grid;
		grid-template-columns: 280px minmax(0, 1fr);
		block-size: 100%;
	}
	.navrail {
		display: grid;
		grid-auto-rows: max-content;
		align-content: start;
		gap: 16px;
		padding: 20px 20px 30px;
		border-inline-end: 1px solid var(--dx-line);
		overflow: auto;
		background: var(--dx-pane);
	}
	.navrail :global(.rail) {
		position: static;
		max-block-size: none;
	}
	.navmain {
		display: grid;
		grid-auto-rows: max-content;
		align-content: start;
		gap: 14px;
		padding: 26px 44px 40px;
		overflow: auto;
	}
	.navmain .name {
		margin: 0;
		font-size: 30px;
	}
	.back {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		font-size: 14px;
		text-decoration: none;
	}
	.back :global(svg) {
		inline-size: 16px;
		block-size: 16px;
	}
	.plain {
		justify-self: start;
		border: 0;
		background: none;
		padding: 0;
		cursor: pointer;
		font: inherit;
	}
	.split {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 380px;
		block-size: 100%;
	}
	.study {
		display: grid;
		grid-auto-rows: max-content;
		align-content: start;
		gap: 18px;
		padding: 22px 36px 40px;
		overflow: auto;
	}
	.ref {
		display: grid;
		grid-auto-rows: max-content;
		align-content: start;
		gap: 22px;
		padding: 22px 24px 40px;
		border-inline-start: 1px solid var(--dx-line);
		background: var(--dx-pane);
		overflow: auto;
	}
	.cardslink {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: 2px 8px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		color: var(--dx-ink-2);
		font: 11px var(--dx-mono);
		text-decoration: none;
	}
	.cardslink :global(svg),
	.cardsrow :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}
	.cardsrow {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 16px 18px;
		border: 1px solid var(--dx-line-2);
		color: var(--dx-ink);
		text-decoration: none;
	}
	.cardsrow .dx-faint {
		margin-inline-start: auto;
	}
	.tiles3 {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 12px;
	}
	.tile {
		display: grid;
		gap: 4px;
		padding: 14px 16px;
		border: 1px solid var(--dx-line);
		color: var(--dx-ink);
		text-decoration: none;
	}
	.tile b {
		font-size: 22px;
		font-weight: 600;
	}
	.toc {
		list-style: none;
		margin: 0;
		padding: 0;
		border-block-start: 1px solid var(--dx-line);
	}
	.tocrow {
		display: grid;
		grid-template-columns: 32px minmax(0, 1fr) auto;
		align-items: center;
		gap: 12px;
		padding: 10px 6px;
		border-block-end: 1px solid var(--dx-line);
		color: var(--dx-ink);
		font-size: 15px;
		text-decoration: none;
	}
	.tn {
		font: 12px var(--dx-mono);
		color: var(--dx-accent-ink);
	}
	.tg {
		display: flex;
		gap: 4px;
		font-size: 12px;
	}
	.band {
		display: inline-block;
		inline-size: 11px;
		block-size: 11px;
		background: var(--dx-accent);
	}
	.band.none {
		background: none;
		border: 1px solid var(--dx-line-3);
	}
	.readgrid {
		position: relative;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		block-size: 100%;
	}
	.readscroll {
		overflow: auto;
	}
	.readbar {
		position: relative;
		z-index: 5;
		display: flex;
		align-items: center;
		gap: 16px;
		padding: 10px 28px;
		border-block-end: 1px solid var(--dx-line);
		background: var(--dx-pane-solid);
	}
	.rbt {
		flex: 1;
		min-inline-size: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-weight: 600;
	}
	.drawbtn {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 8px 10px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: none;
		color: var(--dx-ink-2);
		font: 12px var(--dx-mono);
		cursor: pointer;
	}
	.drawbtn :global(svg) {
		inline-size: 15px;
		block-size: 15px;
	}
	.reader {
		display: grid;
		gap: 28px;
		max-inline-size: 760px;
		margin-inline: auto;
		padding: 28px 0 40px;
	}
	.drawer {
		position: absolute;
		z-index: 6;
		inset-block: 58px 0;
		inset-inline-end: 0;
		display: grid;
		grid-auto-rows: max-content;
		align-content: start;
		gap: 22px;
		inline-size: 340px;
		padding: 18px 20px;
		overflow: auto;
	}
	.drawer :global(.rail) {
		position: static;
	}
	.tilegrid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 14px;
	}
	.box {
		display: grid;
		align-content: start;
		gap: 12px;
		padding: 16px 18px;
		border: 1px solid var(--dx-line);
	}
	.box.wide {
		grid-column: 1 / -1;
		padding: 0;
		border: 0;
	}
	.boxhead {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 10px;
	}
	.plist {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 4px;
		font-size: 14px;
	}
	.prow {
		display: flex;
		gap: 10px;
		inline-size: 100%;
		padding: 5px 6px;
		border: 0;
		background: none;
		color: var(--dx-ink-2);
		font: inherit;
		text-align: start;
		cursor: pointer;
	}
	.prow:hover {
		color: var(--dx-ink);
	}
	.prow b {
		font: 12px var(--dx-mono);
		color: var(--dx-accent-ink);
	}
	.panelgrid {
		display: grid;
		grid-template-columns: 180px minmax(0, 1fr) 260px;
		align-items: start;
		gap: 32px;
	}
	.progress {
		position: sticky;
		inset-block-start: 0;
		display: grid;
		gap: 20px;
		align-content: start;
		min-inline-size: 0;
	}
	.foldsec {
		border-block-end: 1px solid var(--dx-line);
	}
	.foldhead {
		display: flex;
		align-items: center;
		gap: 10px;
		inline-size: 100%;
		padding: 14px 4px;
		border: 0;
		background: none;
		color: var(--dx-ink);
		font: inherit;
		text-align: start;
		cursor: pointer;
	}
	.foldhead :global(svg) {
		inline-size: 16px;
		block-size: 16px;
		color: var(--dx-ink-3);
		transition: transform 0.15s;
	}
	.foldhead :global(svg.down) {
		transform: rotate(90deg);
	}
	.fl {
		font-size: 16px;
		font-weight: 600;
	}
	.fs {
		font-size: 13px;
	}
	.foldbody {
		padding: 6px 0 24px;
	}
</style>
