<script lang="ts">
	import FoldHorizontal from '@lucide/svelte/icons/fold-horizontal';
	import UnfoldHorizontal from '@lucide/svelte/icons/unfold-horizontal';
	import Markdown from '#lib/components/Markdown.svelte';
	import { theme } from '#lib/dx/theme.svelte.ts';
	import { jump, watchPlace } from './jump.ts';

	/**
	 * The bar over a unit's notes that stays on top as you scroll: each part of the notes as a numbered pill (just Notes
	 * without parts), then Cards · N. A pill goes to its place and flashes it; the pill of the place in view is marked
	 * and kept in sight, since on a narrow screen the pills scroll sideways in one row. At the end, Narrow / Wide: the
	 * page's width on this device (`theme.width`, also in Settings › This device).
	 */
	let {
		parts,
		cards,
		oncards
	}: {
		parts: { id: string; title: string }[];
		/** `null` with flashcards off */
		cards: number | null;
		/** the Cards pill was picked: the page opens its folded cards before the jump lands */
		oncards?: () => void;
	} = $props();

	let pills = $state<HTMLElement>();
	let current = $state<string | null>(null);
	$effect(() => {
		void parts;
		if (pills) return watchPlace(pills, '#notes, [data-part], #cards', (id) => (current = id));
	});
	// the marked pill stays in sight in the row; above the notes the row starts at its start
	$effect(() => {
		if (!pills) return;
		const el = current && pills.querySelector<HTMLElement>(`[href="#${CSS.escape(current)}"]`);
		if (!el) return pills.scrollTo({ left: 0 });
		const { offsetLeft: at, offsetWidth: w } = el;
		if (at < pills.scrollLeft || at + w > pills.scrollLeft + pills.clientWidth) pills.scrollTo({ left: at - 24 });
	});

	const narrow = $derived(theme.width === 'narrow');
	function toggle() {
		theme.width = narrow ? 'wide' : 'narrow';
		theme.save();
	}
</script>

<div class="bar">
	<nav class="pills" aria-label="Parts of this page" bind:this={pills}>
		{#if parts.length}
			{#each parts as p, i (p.id)}
				<a href="#{p.id}" class="pill" class:cur={current === p.id} aria-current={current === p.id ? 'location' : undefined} onclick={jump}
					><b>{i + 1}</b><Markdown text={p.title} inline /></a
				>
			{/each}
		{:else}
			<a href="#notes" class="pill" class:cur={current === 'notes'} aria-current={current === 'notes' ? 'location' : undefined} onclick={jump}>Notes</a>
		{/if}
		{#if cards !== null}<a
				href="#cards"
				class="pill"
				class:cur={current === 'cards'}
				aria-current={current === 'cards' ? 'location' : undefined}
				onclick={(e) => {
					oncards?.();
					jump(e);
				}}>Cards · {cards}</a
			>{/if}
	</nav>
	<button type="button" class="width" title={narrow ? 'Wide' : 'Narrow'} aria-label={narrow ? 'Wide' : 'Narrow'} onclick={toggle}>
		{#if narrow}<UnfoldHorizontal aria-hidden="true" />{:else}<FoldHorizontal aria-hidden="true" />{/if}
	</button>
</div>

<style>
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
	.pill {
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
	.pill:last-child {
		margin-inline-end: 24px;
	}
	.pill:hover {
		color: var(--dx-ink);
		border-color: var(--dx-line-3);
	}
	.pill.cur {
		color: var(--dx-ink);
		border-color: var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 14%, transparent);
	}
	.pill b {
		font: 11px var(--dx-mono);
		color: var(--dx-accent-ink);
	}
	.width {
		flex: none;
		display: grid;
		place-items: center;
		inline-size: 30px;
		block-size: 30px;
		border: 1px solid var(--dx-line);
		border-radius: var(--dx-r);
		background: none;
		color: var(--dx-ink-3);
		cursor: pointer;
	}
	.width:hover {
		color: var(--dx-ink);
		border-color: var(--dx-line-2);
	}
	.width :global(svg) {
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
