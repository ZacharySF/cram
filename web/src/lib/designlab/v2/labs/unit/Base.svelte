<script lang="ts" module>
	/** Where the steps go: in the head (`Acts`), small in the top bar, in a bar stuck to the bottom, or as today with Study and Edit in one menu. */
	export type BaseActs = import('./Acts.svelte').ActsV | 'bar' | 'bottom' | 'merged';
	export type BaseLevel = 'today' | 'chip' | 'slim' | 'rail' | 'end';
	export type BaseParts = 'rail' | 'jump' | 'pills' | 'right' | 'fold';
	export type BaseSummary = 'today' | 'clamp' | 'notes' | 'gone' | 'hover';
	export type BaseGoals = 'today' | import('./GoalList.svelte').GoalsV;
</script>

<script lang="ts">
	import BadgeCheck from '@lucide/svelte/icons/badge-check';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import GraduationCap from '@lucide/svelte/icons/graduation-cap';
	import Info from '@lucide/svelte/icons/info';
	import Layers from '@lucide/svelte/icons/layers';
	import Button from '#lib/dx/Button.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import Staircase from '#lib/components/levels/Staircase.svelte';
	import Cards from './Cards.svelte';
	import UnitMenu from '#lib/components/unit/UnitMenu.svelte';
	import UnitOutline from '#lib/components/unit/UnitOutline.svelte';
	import { partAnchor } from '#lib/components/unit/notes.ts';
	import GoalList, { type GoalsV } from './GoalList.svelte';
	import Head from './Head.svelte';
	import InfoBlock from './Info.svelte';
	import LevelStrip from './LevelStrip.svelte';
	import NotesPart from './NotesPart.svelte';
	import Shell from './Shell.svelte';
	import { CARDS, NOTES, PARSED, STATE, STORE, UNIT } from './data.ts';
	import { EDIT, STUDY } from './menus.ts';

	/**
	 * The unit page as it is today (head, staircase, the outline beside the summary, notes and cards, then the side
	 * facts), with one thing changed at a time: the steps (`acts`), the level, the parts list, the summary or the goals.
	 * `start` opens it scrolled to an element.
	 */
	let {
		acts = 'today',
		level = 'today',
		parts = 'rail',
		summary = 'today',
		goals = 'today',
		goalsFirst = false,
		start
	}: { acts?: BaseActs; level?: BaseLevel; parts?: BaseParts; summary?: BaseSummary; goals?: BaseGoals; goalsFirst?: boolean; start?: string } = $props();
	const railGoals = $derived(goals !== 'today' && goals !== 'top');

	const PARTS = PARSED.parts.map((p, i) => ({ title: p.title, id: partAnchor(i, p.title) }));
	const headActs = $derived(acts === 'bar' || acts === 'bottom' ? null : acts === 'merged' ? 'today' : acts);
	// the head's step brings its own More (Study and Edit with the steps); `bar` and `merged` draw their own top bar
	const oneMenu = $derived(acts === 'one' || acts === 'split' || acts === 'next');
	const BOTH = [...STUDY, ...EDIT.map((e, i) => (i === 0 ? { ...e, rule: true } : e))];
	const rail = $derived(parts === 'rail');
	let more = $state(false);
	let about = $state(false);
	let jumpOpen = $state(false);

	/** `fold`: a part's heading opens and closes it; the first one starts open */
	function folding(el: HTMLElement) {
		el.querySelector('.part')?.classList.add('open');
		const click = (e: MouseEvent) => (e.target as Element).closest('.part h3')?.parentElement?.classList.toggle('open');
		el.addEventListener('click', click);
		return () => el.removeEventListener('click', click);
	}
</script>

{#snippet sum()}
	{#if summary === 'today'}
		<div class="summary"><Markdown text={UNIT.summary} /></div>
	{:else if summary === 'clamp'}
		<div class="summary clamp" class:more>
			<Markdown text={UNIT.summary} />
		</div>
		<button type="button" class="dx-link morebtn" onclick={() => (more = !more)}>{more ? 'Less' : 'More'}</button>
	{/if}
{/snippet}

{#snippet topBar()}
	{#if acts === 'bar'}
		<Button variant="quiet">{#snippet icon()}<Layers />{/snippet}Review · {STATE.cardsDue}</Button>
		<Button variant="quiet">{#snippet icon()}<BadgeCheck />{/snippet}Prove it</Button>
		<Button variant="quiet">{#snippet icon()}<GraduationCap />{/snippet}Learn</Button>
	{/if}
	<UnitMenu label={acts === 'bar' ? '' : 'More'} icon={Ellipsis} items={BOTH} />
{/snippet}

{#snippet outline()}
	<UnitOutline notes={PARSED} goals={goals === 'today' ? UNIT.objectives : []} covered={NOTES.check?.covered ?? null} cards={CARDS.length} read={NOTES.check?.read ?? []} />
{/snippet}

<Shell {start}>
	<div class="screen-in">
		<Head acts={headActs} menus={!oneMenu} top={acts === 'bar' || acts === 'merged' ? topBar : undefined}>
			{#snippet chip()}
				{#if level === 'chip'}<LevelStrip v="chip" />{/if}
				{#if summary === 'hover'}
					<span class="aboutbox">
						<button type="button" class="aboutbtn" aria-expanded={about} onclick={() => (about = !about)}><Info />About this unit</button>
						{#if about}<div class="aboutpop dx-pane dx-raised"><Markdown text={UNIT.summary} /></div>{/if}
					</span>
				{/if}
			{/snippet}
		</Head>

		{#if level === 'today'}<Staircase store={STORE} unitId={UNIT.id} />{:else if level === 'slim'}<LevelStrip v="slim" />{/if}

		{#if goals === 'top'}<div class="goaltop"><GoalList v="top" /></div>{/if}

		<div class="cols" class:norail={!rail} class:right={parts === 'right'} id="cols">
			{#if rail}
				<div class="railbox">
					{#if level === 'rail'}<LevelStrip v="mini" />{/if}
					{#if railGoals && goalsFirst}<GoalList v={goals as GoalsV} />{/if}
					{@render outline()}
					{#if railGoals && !goalsFirst}<GoalList v={goals as GoalsV} />{/if}
				</div>
			{/if}
			<div class="main">
				{#if summary !== 'notes'}{@render sum()}{/if}
				{#if !rail && parts !== 'right'}<GoalList v="tucked" />{/if}
				{#if parts === 'jump'}
					<div class="sticky">
						<span class="jumpbox">
							<button type="button" class="jumpbtn dx-dith" aria-expanded={jumpOpen} onclick={() => (jumpOpen = !jumpOpen)}>Jump to<ChevronDown /></button>
							{#if jumpOpen}
								<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (closes after a link inside is followed) -->
								<div class="jumplist dx-pane dx-raised" onclick={() => (jumpOpen = false)}>
									{#each PARTS as p (p.id)}<a href="#{p.id}"><Markdown text={p.title} inline /></a>{/each}
									<a href="#cards">Cards · {CARDS.length}</a>
								</div>
							{/if}
						</span>
					</div>
				{:else if parts === 'pills'}
					<nav class="sticky pills" aria-label="Parts">
						{#each PARTS as p, i (p.id)}<a href="#{p.id}" class="pill"><b>{i + 1}</b><Markdown text={p.title} inline /></a>{/each}
						<a href="#cards" class="pill">Cards · {CARDS.length}</a>
					</nav>
				{/if}
				{#if summary === 'notes'}
					<div class="summary lead"><Markdown text={UNIT.summary} /></div>
				{/if}
				{#if parts === 'fold'}
					<div class="fold" {@attach folding}><NotesPart /></div>
				{:else}
					<NotesPart />
				{/if}
				<Cards />
				{#if level === 'end'}<div id="level"><Staircase store={STORE} unitId={UNIT.id} /></div>{/if}
				<InfoBlock row />
			</div>
			{#if parts === 'right'}<div class="railbox">{@render outline()}</div>{/if}
		</div>
	</div>
	{#if acts === 'bottom'}
		<div class="dock">
			<span class="dx-soft">{UNIT.title}</span>
			<span class="dockacts">
				<Button>{#snippet icon()}<Layers />{/snippet}Review · ready</Button>
				<Button variant="primary">{#snippet icon()}<BadgeCheck />{/snippet}Prove it</Button>
				<Button>{#snippet icon()}<GraduationCap />{/snippet}Learn</Button>
			</span>
		</div>
	{/if}
</Shell>

<style>
	.screen-in {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 18px;
	}
	.cols {
		display: grid;
		grid-template-columns: 200px minmax(0, 1fr);
		align-items: start;
		gap: 40px;
		padding-block-start: 6px;
	}
	.cols.norail {
		grid-template-columns: minmax(0, 1fr);
	}
	.cols.right {
		grid-template-columns: minmax(0, 1fr) 220px;
	}
	.railbox {
		position: sticky;
		inset-block-start: 0;
		display: grid;
		gap: 18px;
		align-content: start;
		min-inline-size: 0;
	}
	.main {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 28px;
		min-inline-size: 0;
	}
	.summary {
		font-size: 15.5px;
		line-height: 1.6;
	}
	.summary :global(p) {
		margin: 0;
	}
	.clamp:not(.more) {
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.morebtn {
		justify-self: start;
		margin-block-start: -22px;
		font-size: 12px;
	}
	.lead {
		font-size: 14.5px;
		color: var(--dx-ink-2);
		padding-inline-start: 14px;
		border-inline-start: 2px solid var(--dx-line-2);
	}
	.goaltop {
		padding: 14px 16px;
		border: 1px solid var(--dx-line);
		background: var(--dx-sunk);
	}
	.sticky {
		position: sticky;
		inset-block-start: 0;
		z-index: 4;
		margin-block: -8px;
		padding-block: 8px;
		background: var(--dx-pane-solid);
	}
	.jumpbox {
		position: relative;
		display: inline-block;
	}
	.jumpbtn {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 7px 10px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: none;
		color: var(--dx-ink);
		font: 12px var(--dx-mono);
		cursor: pointer;
	}
	.jumpbtn :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}
	.jumplist {
		position: absolute;
		z-index: 5;
		inset-block-start: calc(100% + 4px);
		display: grid;
		min-inline-size: 300px;
		padding: 6px;
	}
	.jumplist a {
		padding: 6px 8px;
		color: var(--dx-ink-2);
		text-decoration: none;
		font-size: 13px;
	}
	.jumplist a:hover {
		background: var(--dx-sunk);
		color: var(--dx-ink);
	}
	.pills {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.pill {
		display: inline-flex;
		align-items: baseline;
		gap: 6px;
		padding: 4px 10px;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		color: var(--dx-ink-2);
		font-size: 12.5px;
		text-decoration: none;
	}
	.pill:hover {
		color: var(--dx-ink);
		border-color: var(--dx-line-3);
	}
	.pill b {
		font: 11px var(--dx-mono);
		color: var(--dx-accent-ink);
	}
	/* fold: a part shows only its heading until it is opened */
	.fold :global(.part:not(.open) > :not(h3)) {
		display: none;
	}
	.fold :global(.part h3) {
		cursor: pointer;
		padding-block-end: 10px;
		border-block-end: 1px solid var(--dx-line);
	}
	.fold :global(.part h3::before) {
		content: '▸ ';
		color: var(--dx-ink-3);
	}
	.fold :global(.part.open h3::before) {
		content: '▾ ';
	}
	.aboutbox {
		position: relative;
	}
	.aboutbtn {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 2px 6px;
		border: 1px solid var(--dx-line);
		border-radius: var(--dx-r);
		background: none;
		color: var(--dx-ink-2);
		font: 11px var(--dx-mono);
		cursor: pointer;
	}
	.aboutbtn :global(svg) {
		inline-size: 12px;
		block-size: 12px;
	}
	.aboutpop {
		position: absolute;
		z-index: 6;
		inset-block-start: calc(100% + 6px);
		inline-size: 560px;
		padding: 14px 16px;
		font-size: 14px;
		line-height: 1.55;
	}
	.aboutpop :global(p) {
		margin: 0;
	}
	.dock {
		position: sticky;
		inset-block-end: 0;
		z-index: 6;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		margin: 24px -40px -40px;
		padding: 12px 40px;
		border-block-start: 1px solid var(--dx-line-2);
		background: var(--dx-pane-solid);
	}
	.dockacts {
		display: flex;
		gap: 10px;
	}
</style>
