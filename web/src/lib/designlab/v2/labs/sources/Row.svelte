<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import Feather from '@lucide/svelte/icons/feather';
	import Flag from '@lucide/svelte/icons/flag';
	import MessageSquare from '@lucide/svelte/icons/message-square';
	import Trash from '@lucide/svelte/icons/trash';
	import Button from '#lib/dx/Button.svelte';
	import Kind from './Kind.svelte';
	import Thumb from './Thumb.svelte';
	import TypeChip from './TypeChip.svelte';
	import { KIND_LABEL, type Row } from './data.ts';
	import type { Look, Photos, RowStyle } from './spec.ts';
	import { getUi } from './ui.ts';

	/**
	 * One source in the list, with its actions where `style` puts them: all in a line, shown on hover, a flag and a ⋯
	 * menu, small icon buttons, or in a panel the row opens. A run of photos folded into one row (`r.items`) opens on
	 * its chevron (`photos` stack) or shows the pictures in the row (`strip`). `card`: a small card in a type's box instead;
	 * `sub`: one photo of an opened run, set in under it.
	 */
	let { r, style, look, photos, card = false, sub = false }: { r: Row; style: RowStyle; look: Look; photos: Photos; card?: boolean; sub?: boolean } = $props();
	const ui = getUi();

	const items = $derived('items' in r ? r.items : null);
	const prio = $derived(ui.prio.includes(r.id));
	const meta = $derived(items ? `${items.length} photos · ${r.size} · added ${r.added}` : `${r.size} · added ${r.added}`);
	const voice = $derived(!!r.voice);

	function flag() {
		ui.prio = prio ? ui.prio.filter((x) => x !== r.id) : [...ui.prio, r.id];
	}
	const toggle = (k: 'menu' | 'open') => (ui[k] = ui[k] === r.id ? null : r.id);
</script>

{#snippet chips()}
	<button type="button" class="dx-chip" aria-pressed={prio} onclick={flag}><Flag />{prio ? 'Priority' : 'Prioritize'}</button>
	<button type="button" class="dx-chip"><MessageSquare />Comment</button>
	{#if voice}<button type="button" class="dx-chip"><Feather />Voice</button>{:else if style === 'line'}<span></span>{/if}
{/snippet}

{#snippet menu()}
	<div class="menu" role="menu">
		<button type="button" role="menuitem" onclick={flag}><Flag />{prio ? 'Not a priority' : 'Prioritize'}<span class="k">agents use it first</span></button>
		<button type="button" role="menuitem"><MessageSquare />Comment<span class="k">a note for the agents</span></button>
		{#if voice}<button type="button" role="menuitem"><Feather />Use its voice<span class="k">tutor, notes, quizzes</span></button>{/if}
		<button type="button" role="menuitem"><ExternalLink />Open in a new tab</button>
		<hr />
		<button type="button" role="menuitem" class="warn"><Trash />Remove</button>
	</div>
{/snippet}

<li
	class="row s-{style} l-{look}"
	class:card
	class:sub
	class:prio
	class:hot={ui.hover === r.id}
	class:opened={ui.open === r.id || ui.menu === r.id}
	class:stack={!!items}
>
	{#if look !== 'quiet'}<span class="lead"><Kind src={r} {look} n={items?.length ?? 1} /></span>{/if}
	<span class="main">
		<span class="title">
			{#if items && photos === 'stack'}
				<button type="button" class="fold" aria-expanded={ui.stack} onclick={() => (ui.stack = !ui.stack)}>{#if ui.stack}<ChevronDown />{:else}<ChevronRight />{/if}</button>
			{/if}
			<span class="name">{r.name}</span>
			{#if !card && look !== 'quiet'}<ExternalLink class="raw" />{/if}
			{#if look === 'quiet' && !card}<span class="word">{KIND_LABEL[r.kind]}</span>{/if}
		</span>
		<span class="meta">{meta}</span>
	</span>
	{#if items && photos === 'strip'}
		<span class="strip">{#each items as p (p.id)}<Thumb src={p} w={40} h={30} />{/each}</span>
	{/if}

	{#if card}
		<span class="cardacts">
			<button type="button" class="dx-icon" aria-pressed={prio} title="Prioritize" onclick={flag}><Flag /></button>
			<button type="button" class="dx-icon" title="More" onclick={() => toggle('menu')}><Ellipsis /></button>
		</span>
	{:else if style === 'line'}
		{@render chips()}
		{#if look !== 'quiet'}<TypeChip kind={r.kind} {look} pick />{/if}
		<button type="button" class="dx-icon" title="Remove"><Trash /></button>
	{:else if style === 'hover'}
		<span class="acts">{@render chips()}<button type="button" class="dx-link">Remove</button></span>
		{#if look !== 'quiet'}<TypeChip kind={r.kind} {look} />{/if}
	{:else if style === 'menu'}
		{#if look !== 'quiet'}<TypeChip kind={r.kind} {look} pick />{/if}
		<button type="button" class="dx-icon flag" aria-pressed={prio} title={prio ? 'A priority: the agents use it first' : 'Prioritize'} onclick={flag}><Flag /></button>
		<button type="button" class="dx-icon" aria-pressed={ui.menu === r.id} aria-haspopup="menu" title="More" onclick={() => toggle('menu')}><Ellipsis /></button>
	{:else if style === 'icons'}
		{#if look !== 'quiet'}<TypeChip kind={r.kind} {look} pick />{/if}
		<span class="iconbar">
			<button type="button" class="dx-icon" aria-pressed={prio} onclick={flag}><Flag /><span class="tip">{prio ? 'Priority' : 'Prioritize'}</span></button>
			<button type="button" class="dx-icon"><MessageSquare /><span class="tip">Comment</span></button>
			<button type="button" class="dx-icon" class:none={!voice} class:shown={voice && ui.hover === r.id}><Feather /><span class="tip">Use its voice</span></button>
			<button type="button" class="dx-icon"><Trash /><span class="tip">Remove</span></button>
		</span>
	{:else}
		<button type="button" class="dx-icon" aria-expanded={ui.open === r.id} onclick={() => toggle('open')}>{#if ui.open === r.id}<ChevronDown />{:else}<ChevronRight />{/if}</button>
	{/if}

	{#if ui.menu === r.id}{@render menu()}{/if}

	{#if style === 'open' && ui.open === r.id && !card}
		<div class="panel">
			<div class="pacts">
				<Button variant={prio ? 'primary' : 'secondary'} onclick={flag}>{#snippet icon()}<Flag size={13} />{/snippet}{prio ? 'Priority' : 'Prioritize'}</Button>
				{#if voice}<Button>{#snippet icon()}<Feather size={13} />{/snippet}Use its voice</Button>{/if}
				<Button>{#snippet icon()}<ExternalLink size={13} />{/snippet}Open</Button>
				<span class="tl">Type</span>
				<TypeChip kind={r.kind} {look} pick />
				<button type="button" class="dx-link warn">Remove</button>
			</div>
			<textarea class="dx-textarea" rows="2" placeholder="A comment for the agents: which chapters matter, what to use it for…"></textarea>
		</div>
	{/if}
</li>

<style>
	.row {
		position: relative;
		display: flex;
		align-items: center;
		gap: 12px;
		min-block-size: 66px;
		padding: 12px 16px;
		transition: background 120ms var(--dx-ease);
	}
	.row + :global(.row) {
		border-block-start: 1px solid var(--dx-line);
	}
	.row:hover,
	.row.hot,
	.row.opened {
		background: color-mix(in oklch, var(--dx-ink) 3%, transparent);
	}
	/* a priority: the accent down its edge, as today */
	.row.prio {
		box-shadow: inset 2px 0 0 var(--dx-accent);
	}
	.lead {
		display: grid;
		place-items: center;
		flex: none;
		min-inline-size: 22px;
	}
	.main {
		flex: 1;
		min-inline-size: 0;
		display: grid;
		gap: 3px;
	}
	.title {
		display: flex;
		align-items: center;
		gap: 7px;
		min-inline-size: 0;
	}
	.name {
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
		font-size: 15.5px;
		color: var(--dx-ink);
	}
	.title :global(.raw) {
		flex: none;
		inline-size: 13px;
		block-size: 13px;
		color: var(--dx-ink-3);
	}
	.meta {
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
		font-family: var(--dx-mono);
		font-size: 12px;
		color: var(--dx-ink-3);
	}
	.fold {
		display: grid;
		place-items: center;
		margin-inline-start: -4px;
		padding: 0;
		border: 0;
		background: none;
		color: var(--dx-ink-2);
		cursor: pointer;
	}
	.fold :global(svg) {
		inline-size: 16px;
		block-size: 16px;
	}
	.row :global(.dx-chip svg) {
		inline-size: 12px;
		block-size: 12px;
	}
	.row :global(.dx-chip) {
		min-block-size: 28px;
		padding-inline: 9px;
		font-size: 12px;
	}
	.dx-icon {
		--dx-tap: 30px;
	}
	.flag:not([aria-pressed='true']) {
		color: var(--dx-ink-3);
		opacity: 0.6;
	}
	.flag[aria-pressed='true'] {
		color: var(--dx-accent-ink);
		border-color: transparent;
	}
	.warn {
		color: var(--dx-a2) !important;
	}

	/* all in a line: the same columns on every row, so the buttons line up down the list */
	.s-line {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) 96px 92px 70px 100px 30px;
		gap: 8px;
	}
	.l-quiet.s-line {
		grid-template-columns: minmax(0, 1fr) 96px 92px 70px 30px;
	}
	.s-line > :global(.dx-chip) {
		justify-content: center;
	}

	/* on hover: the buttons wait out of sight until the row is pointed at */
	.acts {
		display: flex;
		align-items: center;
		gap: 8px;
		opacity: 0;
		translate: 6px 0;
		transition:
			opacity 140ms var(--dx-ease),
			translate 140ms var(--dx-ease);
	}
	.row:hover .acts,
	.row.hot .acts {
		opacity: 1;
		translate: 0;
	}

	/* icon buttons, each with its name in a tip */
	.iconbar {
		display: flex;
		gap: 2px;
	}
	.iconbar .none {
		visibility: hidden;
	}
	.tip {
		position: absolute;
		inset-block-end: calc(100% + 6px);
		inset-inline-start: 50%;
		translate: -50% 0;
		padding: 3px 8px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane-2);
		color: var(--dx-ink);
		font: 11px/1.4 var(--dx-mono);
		white-space: nowrap;
		pointer-events: none;
		opacity: 0;
	}
	.iconbar button:hover .tip,
	.iconbar .shown .tip {
		opacity: 1;
	}
	.iconbar .shown {
		color: var(--dx-ink);
		border-color: var(--dx-line-2);
	}

	/* the ⋯ menu */
	.menu {
		position: absolute;
		z-index: 5;
		inset-block-start: calc(100% - 8px);
		inset-inline-end: 12px;
		display: grid;
		min-inline-size: 270px;
		padding: 5px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane-2);
		box-shadow: 0 18px 48px -12px oklch(0 0 0 / 0.7);
	}
	.menu button {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 7px 10px;
		border: 0;
		background: none;
		font-size: 13.5px;
		text-align: start;
		cursor: pointer;
	}
	.menu button:hover {
		background: color-mix(in oklch, var(--dx-ink) 6%, transparent);
	}
	.menu :global(svg) {
		inline-size: 14px;
		block-size: 14px;
		color: var(--dx-ink-3);
	}
	.menu .k {
		margin-inline-start: auto;
		padding-inline-start: 14px;
		font: 11px var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.menu hr {
		margin: 4px 6px;
		border: 0;
		border-block-start: 1px solid var(--dx-line);
	}

	/* a row that opens: its actions in a panel under it */
	.s-open {
		flex-wrap: wrap;
	}
	.panel {
		flex-basis: 100%;
		display: grid;
		gap: 10px;
		margin-block-start: 4px;
		padding: 14px 0 4px 34px;
		border-block-start: 1px dashed var(--dx-line-2);
	}
	.pacts {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px;
	}
	.tl {
		margin-inline-start: 12px;
		font: 11px var(--dx-mono);
		color: var(--dx-ink-3);
	}

	/* a run of photos, the pictures in the row */
	.strip {
		display: flex;
		gap: 6px;
		margin-inline-end: 8px;
	}

	/* quiet: bigger names, the type a word after it */
	.l-quiet .name {
		font-size: 17px;
	}
	.word {
		font: 12px var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.l-thumbs {
		min-block-size: 72px;
	}
	/* one photo of an opened run: set in, a size down, a guide line down its left */
	.sub {
		min-block-size: 52px;
		margin-inline-start: 26px;
		padding-block: 8px;
		border-inline-start: 1px solid var(--dx-line-2);
	}
	.sub .name {
		font-size: 14px;
	}

	/* a card in a type's box: a small row of its own */
	.card {
		gap: 10px;
		min-block-size: 0;
		padding: 10px 8px 10px 12px;
		border: 1px solid var(--dx-line);
		background: var(--dx-sunk);
	}
	.row.card + :global(.row.card) {
		border-block-start: 1px solid var(--dx-line);
	}
	.card .name {
		font-size: 14px;
	}
	.cardacts {
		display: flex;
	}
</style>
