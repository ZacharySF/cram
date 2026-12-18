<script lang="ts">
	import FoldHorizontal from '@lucide/svelte/icons/fold-horizontal';
	import UnfoldHorizontal from '@lucide/svelte/icons/unfold-horizontal';
	import PanelLeft from '@lucide/svelte/icons/panel-left';
	import PanelTop from '@lucide/svelte/icons/panel-top';
	import Markdown from '#lib/components/Markdown.svelte';
	import { theme } from '#lib/dx/theme.svelte.ts';
	import { SIDE_LIST } from '#lib/dx/width.ts';
	import { jump, watchPlace } from './jump.ts';

	/**
	 * Each part of a unit's notes, numbered (just Notes without parts), then Cards · N: a place goes there and flashes
	 * it, and the one in view is marked and kept in sight. Where this device keeps them (`theme.parts`, also in
	 * Settings › This device): a bar over the notes that stays on top as you scroll, its pills scrolling sideways in one
	 * row on a narrow screen; or, where the page has room for it (`fits`), a quiet list down the margin on the notes'
	 * left, its line running the whole height of the window, that stays in view, never moving the column. Beside them:
	 * the switch between the two and Narrow / Wide, the page's width on this device (`theme.width`, also in Settings).
	 */
	let {
		parts,
		cards,
		fits,
		oncards
	}: {
		parts: { id: string; title: string }[];
		/** `null` with flashcards off */
		cards: number | null;
		/** the page has room for the parts on its left (`sideFits`); without it they sit on top whatever is chosen */
		fits: boolean;
		/** the Cards place was picked: the page opens its folded cards before the jump lands */
		oncards?: () => void;
	} = $props();

	const side = $derived(theme.parts === 'left' && fits);

	let nav = $state<HTMLElement>();
	let current = $state<string | null>(null);
	$effect(() => {
		void parts;
		if (nav) return watchPlace(nav, '#notes, [data-part], #cards', (id) => (current = id));
	});
	// the marked place stays in sight in the bar's row or down the list; above the notes they show their start
	$effect(() => {
		if (!nav) return;
		const el = current && nav.querySelector<HTMLElement>(`[href="#${CSS.escape(current)}"]`);
		if (side) {
			if (!el) return nav.scrollTo({ top: 0 });
			const { offsetTop: at, offsetHeight: h } = el;
			if (at < nav.scrollTop || at + h > nav.scrollTop + nav.clientHeight) nav.scrollTo({ top: at - 24 });
		} else {
			if (!el) return nav.scrollTo({ left: 0 });
			const { offsetLeft: at, offsetWidth: w } = el;
			if (at < nav.scrollLeft || at + w > nav.scrollLeft + nav.clientWidth) nav.scrollTo({ left: at - 24 });
		}
	});

	const narrow = $derived(theme.width === 'narrow');
	function toggleWidth() {
		theme.width = narrow ? 'wide' : 'narrow';
		theme.save();
	}
	function togglePlace() {
		theme.parts = side ? 'top' : 'left';
		theme.save();
	}
</script>

{#snippet places()}
	{#if parts.length}
		{#each parts as p, i (p.id)}
			<a href="#{p.id}" class="place" class:cur={current === p.id} aria-current={current === p.id ? 'location' : undefined} onclick={jump}
				><b>{i + 1}</b><span><Markdown text={p.title} inline /></span></a
			>
		{/each}
	{:else}
		<a href="#notes" class="place" class:cur={current === 'notes'} aria-current={current === 'notes' ? 'location' : undefined} onclick={jump}>Notes</a>
	{/if}
	{#if cards !== null}<a
			href="#cards"
			class="place cards"
			class:cur={current === 'cards'}
			aria-current={current === 'cards' ? 'location' : undefined}
			onclick={(e) => {
				oncards?.();
				jump(e);
			}}>Cards · {cards}</a
		>{/if}
{/snippet}

{#snippet switches()}
	{#if side || fits}
		<button type="button" class="tool" title={side ? 'Parts on top' : 'Parts on the left'} aria-label={side ? 'Parts on top' : 'Parts on the left'} onclick={togglePlace}>
			{#if side}<PanelTop aria-hidden="true" />{:else}<PanelLeft aria-hidden="true" />{/if}
		</button>
	{/if}
	<button type="button" class="tool width" title={narrow ? 'Wide' : 'Narrow'} aria-label={narrow ? 'Wide' : 'Narrow'} onclick={toggleWidth}>
		{#if narrow}<UnfoldHorizontal aria-hidden="true" />{:else}<FoldHorizontal aria-hidden="true" />{/if}
	</button>
{/snippet}

{#if side}
	<!-- no height of its own: the list hangs in the margin on the column's left, and stays in view as the page scrolls -->
	<div class="side" style:--list-w="{SIDE_LIST.width}px" style:--list-gap="{SIDE_LIST.gap}px">
		<div class="list">
			<div class="switches">{@render switches()}</div>
			<nav class="items" aria-label="Parts of this page" bind:this={nav}>{@render places()}</nav>
		</div>
	</div>
{:else}
	<div class="bar">
		<nav class="pills" aria-label="Parts of this page" bind:this={nav}>{@render places()}</nav>
		{@render switches()}
	</div>
{/if}

<style>
	/* ── on top: a bar of pills ── */
	.bar {
		position: sticky;
		inset-block-start: 0;
		z-index: 4;
		display: flex;
		align-items: center;
		gap: 10px;
		margin-block: -12px;
		padding-block: 12px;
		background: var(--dx-pane-solid);
	}
	.pills {
		flex: 1;
		display: flex;
		gap: 8px;
		min-inline-size: 0;
		overflow-x: auto;
		scrollbar-width: none;
		/* the row fades out at its right edge when more pills sit past it */
		mask-image: linear-gradient(to left, transparent, #000 24px);
	}
	.pills .place {
		flex: none;
		display: inline-flex;
		align-items: baseline;
		gap: 7px;
		padding: 5px 12px;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		color: var(--dx-ink-2);
		font-size: 12.5px;
		line-height: 1.35;
		white-space: nowrap;
		text-decoration: none;
	}
	.pills .place:last-child {
		margin-inline-end: 24px;
	}
	.pills .place:hover {
		color: var(--dx-ink);
		border-color: var(--dx-line-3);
	}
	.pills .place.cur {
		color: var(--dx-ink);
		border-color: var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 14%, transparent);
	}
	.pills .place b {
		font: 11px var(--dx-mono);
		color: var(--dx-accent-ink);
	}
	.bar .tool {
		inline-size: 30px;
		block-size: 30px;
		border: 1px solid var(--dx-line);
	}
	.bar .tool:hover {
		border-color: var(--dx-line-2);
	}

	/* ── on the left: a quiet list in the margin, no box, so the margin still reads as empty ── */
	.side {
		position: sticky;
		inset-block-start: 0;
		z-index: 4;
		block-size: 0;
	}
	.list {
		position: absolute;
		/* level with the top of the notes, a row gap below */
		inset-block-start: 26px;
		inset-inline-end: calc(100% + var(--list-gap));
		inline-size: var(--list-w);
		display: grid;
		gap: 10px;
		/* down the whole side: the room's height (its container), less the list's offsets */
		block-size: calc(100cqb - 52px);
		grid-template-rows: auto minmax(0, 1fr);
	}
	.switches {
		display: flex;
		gap: 2px;
		margin-inline-start: 4px;
	}
	.side .tool {
		inline-size: 26px;
		block-size: 26px;
		border: 0;
	}
	.items {
		display: flex;
		flex-direction: column;
		overflow-y: auto;
		scrollbar-width: none;
	}
	/* the line the parts hang on runs on below the last of them, to the foot of the window */
	.items::after {
		content: '';
		flex: 1 0 0;
		border-inline-start: 1px solid var(--dx-line);
	}
	.items .place {
		display: flex;
		align-items: baseline;
		gap: 8px;
		padding: 7px 0 7px 11px;
		border-inline-start: 1px solid var(--dx-line);
		color: var(--dx-ink-3);
		font-size: 13px;
		line-height: 1.4;
		text-decoration: none;
		overflow-wrap: anywhere;
	}
	.items .place:hover {
		color: var(--dx-ink);
	}
	.items .place.cur {
		color: var(--dx-ink);
		border-inline-start-color: var(--dx-accent);
	}
	.items .place b {
		flex: none;
		font: 11px var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.items .place.cur b {
		color: var(--dx-accent-ink);
	}
	/* set apart by padding, not a margin, so the line runs on unbroken above it */
	.items .cards {
		padding-block-start: 15px;
	}

	/* ── the switches ── */
	.tool {
		flex: none;
		display: grid;
		place-items: center;
		border-radius: var(--dx-r);
		background: none;
		color: var(--dx-ink-3);
		cursor: pointer;
	}
	.tool:hover {
		color: var(--dx-ink);
	}
	.tool :global(svg) {
		inline-size: 15px;
		block-size: 15px;
	}
	/* too little room for a column narrower than the page: no switch */
	@container (max-width: 820px) {
		.width {
			display: none;
		}
	}
</style>
