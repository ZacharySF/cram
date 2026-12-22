<script lang="ts">
	import { untrack } from 'svelte';
	import Plus from '@lucide/svelte/icons/plus';
	import Upload from '@lucide/svelte/icons/upload';
	import X from '@lucide/svelte/icons/x';
	import Button from '#lib/dx/Button.svelte';
	import Add from './Add.svelte';
	import List from './List.svelte';
	import Rebuild from './Rebuild.svelte';
	import Shell from './Shell.svelte';
	import Term from './Term.svelte';
	import { COURSE, SOURCES } from './data.ts';
	import type { Spec } from './spec.ts';
	import { setUi, type Ui } from './ui.ts';

	/**
	 * The course's Sources page at desktop size (1400 × 900) with his MATH 151 sources, its parts as `Spec` says.
	 * `demo` names the question being asked, so a picture shows that part's hidden state (the ⋯ menu open, the row
	 * pointed at, the sheet out, the pop-over open, files dragged over). Live in Look closer: menus, rows, the run of
	 * photos, tabs, the sheet and the effort all respond.
	 */
	let s: Spec & { demo?: string } = $props();

	const init = untrack(() => ({ ...s }));
	const d = (part: string, ...values: string[]) => init.demo === part && values.includes(init[part as keyof Spec]);
	const ui: Ui = $state({
		menu: d('row', 'menu') ? 'stewart' : null,
		open: d('row', 'open') ? 'stewart' : null,
		hover: d('row', 'hover', 'icons') ? 'stewart' : null,
		stack: false,
		prio: [],
		addMenu: d('add', 'menu'),
		pop: d('rebuild', 'header', 'split'),
		sheet: d('layout', 'sheet'),
		drag: d('add', 'anywhere'),
		tab: 'list',
		addTab: 'files',
		effort: 'normal'
	});
	setUi(ui);

	const term = $derived(s.look === 'term');
	/** adding and rebuilding sit in the layout's place for them unless their style puts them elsewhere */
	const addHere = $derived(s.add !== 'menu' && s.add !== 'anywhere');
	const mapHere = $derived(s.rebuild !== 'header' && s.rebuild !== 'bar');
</script>

{#snippet list()}
	{#if s.add === 'anywhere'}<Add style="anywhere" />{/if}
	{#if term}<Term part="list" />{:else}<List group={s.group} row={s.row} photos={s.photos} look={s.look} />{/if}
{/snippet}

{#snippet add(wide: boolean)}
	{#if addHere}
		{#if term}<Term part="add" />{:else}<Add style={s.add} {wide} />{/if}
	{/if}
{/snippet}

{#snippet map()}
	{#if mapHere}
		{#if term}<Term part="map" />{:else}<Rebuild style={s.rebuild} />{/if}
	{/if}
{/snippet}

{#snippet over()}
	{#if s.layout === 'sheet' && ui.sheet}
		<button type="button" class="scrim" aria-label="Close" onclick={() => (ui.sheet = false)}></button>
		<aside class="sheet" aria-label="Add sources">
			<header class="sh"><h2>Add to {COURSE.code}</h2><button type="button" class="dx-icon" aria-label="Close" onclick={() => (ui.sheet = false)}><X /></button></header>
			{@render add(false)}
			{@render map()}
		</aside>
	{/if}
	{#if s.rebuild === 'bar'}<div class="foot"><Rebuild style="bar" /></div>{/if}
	{#if ui.drag}
		<div class="dropall">
			<span class="pill"><Upload />Drop to add to {COURSE.code}</span>
		</div>
	{/if}
{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions (a drop target; files also come by the bar's Choose files) -->
<div
	class="root"
	ondragover={(e) => {
		if (s.add !== 'anywhere') return;
		e.preventDefault();
		ui.drag = true;
	}}
	ondragleave={() => (ui.drag = false)}
	ondrop={(e) => {
		e.preventDefault();
		ui.drag = false;
	}}
>
	<Shell {over} {term}>
		<div class="page l-{s.layout}" class:term class:footed={s.rebuild === 'bar'}>
			<header class="head">
				<div class="ht">
					{#if term}
						<h1 class="tt"><span class="p">&gt;</span> sources</h1>
						<p class="tc"># what the agents read. each unit points back to where it’s taught.</p>
					{:else}
						<h1 class="dx-title">Sources</h1>
						<p class="dx-soft">What the agents read. Each unit points back to where it’s taught.</p>
					{/if}
				</div>
				<span class="end">
					{#if s.add === 'menu'}<Add style="menu" />{/if}
					{#if s.layout === 'sheet'}
						<Button variant="secondary" size="lg" aria-expanded={ui.sheet} onclick={() => (ui.sheet = !ui.sheet)}>{#snippet icon()}<Plus size={15} />{/snippet}Add sources</Button>
					{/if}
					{#if s.rebuild === 'header'}<Rebuild style="header" />{/if}
				</span>
			</header>

			{#if s.layout === 'column'}
				<section class="sec">
					<h2 class="h2">Your sources</h2>
					{@render list()}
				</section>
				{#if addHere}<section class="sec">{@render add(true)}</section>{/if}
				{#if mapHere}<section class="sec narrow">{@render map()}</section>{/if}
			{:else if s.layout === 'rail'}
				<div class="railgrid">
					<div class="col">{@render list()}</div>
					<aside class="rail">
						{@render add(false)}
						{@render map()}
					</aside>
				</div>
			{:else if s.layout === 'tabs'}
				<div class="tabs" role="tablist">
					{#each [['list', `Sources · ${SOURCES.length}`], ['add', 'Add'], ['map', 'Rebuild the map']] as const as [k, label] (k)}
						<button type="button" role="tab" class="dx-dith" aria-selected={ui.tab === k} onclick={() => (ui.tab = k)}>{label}</button>
					{/each}
				</div>
				{#if ui.tab === 'list'}<div class="col">{@render list()}</div>
				{:else if ui.tab === 'add'}<div class="narrow">{@render add(true)}</div>
				{:else}<div class="narrow">{@render map()}</div>{/if}
			{:else if s.layout === 'sheet'}
				<div class="col">{@render list()}</div>
			{:else}
				<div class="band">
					{@render add(true)}
					{@render map()}
				</div>
				<div class="col">{@render list()}</div>
			{/if}
		</div>
	</Shell>
</div>

<style>
	.root {
		block-size: 100%;
	}
	.page {
		display: grid;
		gap: 24px;
		align-content: start;
	}
	.page.footed {
		padding-block-end: 70px;
	}
	.head {
		display: flex;
		align-items: flex-start;
		gap: 20px;
	}
	.ht {
		display: grid;
		gap: 8px;
	}
	.end {
		display: flex;
		align-items: center;
		gap: 10px;
		margin-inline-start: auto;
	}
	.end:empty {
		display: none;
	}
	.h2 {
		margin: 0;
		font-family: var(--dx-pixel);
		font-weight: 400;
		font-size: 18px;
	}
	.sec {
		display: grid;
		gap: 14px;
		padding-block-start: 20px;
		border-block-start: 1px solid var(--dx-line);
	}
	.sec:first-of-type {
		padding-block-start: 0;
		border: 0;
	}
	.narrow {
		max-inline-size: 640px;
	}
	.col {
		display: grid;
		gap: 14px;
		align-content: start;
		min-inline-size: 0;
	}
	.railgrid {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 350px;
		gap: 28px;
		align-items: start;
	}
	.rail {
		position: sticky;
		inset-block-start: 0;
		display: grid;
		gap: 24px;
	}
	.tabs {
		display: flex;
		gap: 4px;
		margin-block-end: -6px;
		border-block-end: 1px solid var(--dx-line-2);
	}
	.tabs button {
		padding: 9px 16px;
		border: 0;
		background: none;
		color: var(--dx-ink-3);
		font: 13px var(--dx-mono);
		cursor: pointer;
	}
	.tabs button[aria-selected='true'] {
		color: var(--dx-ink);
	}
	.band {
		display: grid;
		grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
		gap: 24px;
		align-items: start;
		padding-block-end: 24px;
		border-block-end: 1px solid var(--dx-line);
	}

	/* the Add sheet, out from the right over a dimmed page */
	.scrim {
		position: absolute;
		inset: 0;
		z-index: 8;
		border: 0;
		background: color-mix(in oklch, var(--dx-ground) 70%, transparent);
		cursor: default;
	}
	.sheet {
		position: absolute;
		z-index: 9;
		inset-block: 0;
		inset-inline-end: 0;
		display: grid;
		gap: 24px;
		align-content: start;
		inline-size: 420px;
		padding: 22px 24px;
		overflow: auto;
		border-inline-start: 1px solid var(--dx-line-2);
		background: var(--dx-pane-2);
		box-shadow: -24px 0 60px -20px oklch(0 0 0 / 0.7);
	}
	.sh {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	.sh h2 {
		margin: 0;
		font-family: var(--dx-pixel);
		font-weight: 400;
		font-size: 20px;
	}
	.foot {
		position: absolute;
		z-index: 7;
		inset-inline: 0;
		inset-block-end: 0;
	}
	/* files dragged over: the whole page is the drop zone */
	.dropall {
		position: absolute;
		z-index: 10;
		inset: 8px;
		display: grid;
		place-items: end center;
		padding-block-end: 36px;
		border: 2px dashed var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 6%, transparent);
		pointer-events: none;
	}
	.pill {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		padding: 10px 18px;
		border: 1px solid var(--dx-accent);
		background: var(--dx-pane-2);
		font-size: 15px;
	}
	.pill :global(svg) {
		inline-size: 16px;
		block-size: 16px;
		color: var(--dx-accent-ink);
	}

	/* the terminal header */
	.tt {
		margin: 0;
		font: 400 26px var(--dx-mono);
		letter-spacing: -0.02em;
	}
	.tt .p {
		color: var(--dx-accent-ink);
	}
	.tc {
		margin: 0;
		font: 13px var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.term .railgrid {
		grid-template-columns: minmax(0, 1fr) 340px;
		gap: 36px;
	}
	.term .rail {
		gap: 30px;
		padding-block-start: 12px;
	}
</style>
