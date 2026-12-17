<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import { tick } from 'svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import { api } from '#lib/api/client.ts';
	import { message } from '#lib/api/events.svelte.ts';
	import type { SourcePage } from '#lib/api/bindings.ts';
	import { peekPieces } from './peek.ts';

	/**
	 * Page peek: a small layer under a citation with its page's text (as CRAM extracted it for the page map), the cited
	 * quote marked and scrolled into view, and a link that opens the PDF at that page. Escape, a click away, or the
	 * citation again closes it.
	 */
	let {
		anchor,
		sourceId,
		page,
		quote,
		onclose
	}: { anchor: HTMLAnchorElement; sourceId: string; page: number; quote: string; onclose: () => void } = $props();

	let got = $state<SourcePage | null>(null);
	let error = $state('');
	$effect(() => {
		const [id, n] = [sourceId, page];
		got = null;
		error = '';
		let live = true;
		api.sourcePage(id, n).then(
			(p) => live && (got = p),
			(e) => live && (error = message(e))
		);
		return () => {
			live = false;
		};
	});
	// the text layer's runs of blank lines take room and say nothing
	const cut = $derived(got ? peekPieces(got.text.replace(/\n\s*\n\s*\n/g, '\n\n').trim(), quote) : null);
	const label = $derived(got?.label ? `p. ${got.label}` : `PDF page ${page}`);

	let pop = $state<HTMLElement>();
	let text = $state<HTMLElement>();
	let place = $state({ left: 0, top: 0, width: 420, up: false });
	const M = 8;
	function reposition() {
		const el = pop;
		if (!el) return;
		const r = anchor.getBoundingClientRect();
		// inside the page's pane, clear of the chat dock beside it
		const pane = anchor.closest('main')?.getBoundingClientRect();
		const [left0, right0] = [Math.max(M, (pane?.left ?? 0) + M), Math.min(innerWidth, pane?.right ?? innerWidth) - M];
		const width = Math.min(440, right0 - left0);
		const left = Math.max(left0, Math.min(r.left, right0 - width));
		const h = el.offsetHeight;
		const up = innerHeight - r.bottom < h + M && r.top > innerHeight - r.bottom;
		place = { left, width, top: up ? Math.max(M, r.top - 6 - h) : r.bottom + 6, up };
	}

	$effect(() => {
		const el = pop;
		if (!el) return;
		try {
			el.showPopover?.();
		} catch {
			// already shown, or the popover API is missing: it is a fixed layer either way
		}
		reposition();
		const away = (e: PointerEvent) => {
			const t = e.target as Node;
			if (!el.contains(t) && !anchor.contains(t)) onclose();
		};
		const key = (e: KeyboardEvent) => {
			if (e.key === 'Escape') onclose();
		};
		const follow = (e: Event) => {
			if (!el.contains(e.target as Node)) reposition();
		};
		document.addEventListener('pointerdown', away, true);
		document.addEventListener('keydown', key);
		addEventListener('scroll', follow, true);
		addEventListener('resize', reposition);
		return () => {
			document.removeEventListener('pointerdown', away, true);
			document.removeEventListener('keydown', key);
			removeEventListener('scroll', follow, true);
			removeEventListener('resize', reposition);
		};
	});
	// once the page is in: the layer has its height, and the quote goes to the middle of the text
	$effect(() => {
		if (!cut) return;
		void tick().then(() => {
			reposition();
			const mark = text?.querySelector('mark');
			if (mark && text) text.scrollTop = mark.offsetTop - text.clientHeight / 2 + mark.offsetHeight / 2;
		});
	});
</script>

<div
	bind:this={pop}
	popover="manual"
	class="peek"
	role="dialog"
	aria-label="Page {label}"
	style:left={`${place.left}px`}
	style:top={`${place.top}px`}
	style:inline-size={`${place.width}px`}
>
	<div class="head">
		<span class="where">{got?.name ?? 'Page'} · {label}</span>
		<button type="button" class="close" aria-label="Close" onclick={onclose}><X size={14} /></button>
	</div>
	{#if error}
		<p class="dx-faint small">{error}</p>
	{:else if !cut}
		<div class="wait"><Loader kind="scan" size={16} label="Opening the page" /></div>
	{:else}
		<div class="text" bind:this={text}>
			{#each cut.pieces as p, i (i)}{#if p.keys.length}<mark>{p.text}</mark>{:else}{p.text}{/if}{/each}
		</div>
		{#if quote && !cut.found}<p class="dx-faint small">The quote isn’t in this page’s text.</p>{/if}
	{/if}
	<a class="open" href={anchor.getAttribute('href')} onclick={onclose}>Open the PDF at this page →</a>
</div>

<style>
	.peek {
		position: fixed;
		inset: auto;
		margin: 0;
		display: grid;
		gap: 8px;
		padding: 10px 12px 12px;
		border: 1px solid var(--dx-line-3);
		border-radius: var(--dx-r);
		background: var(--dx-pane-solid);
		color: var(--dx-ink);
		box-shadow: 0 12px 32px oklch(0 0 0 / 0.45);
		font-size: 13px;
		line-height: 1.5;
	}
	.head {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.where {
		flex: 1;
		min-inline-size: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font: 11.5px var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.close {
		display: inline-flex;
		padding: 2px;
		border: 0;
		background: none;
		color: var(--dx-ink-3);
		cursor: pointer;
	}
	.close:hover {
		color: var(--dx-ink);
	}
	.text {
		position: relative;
		max-block-size: 220px;
		overflow: auto;
		padding: 8px 10px;
		background: var(--dx-sunk);
		white-space: pre-wrap;
		font-size: 12.5px;
		color: var(--dx-ink-2);
		scrollbar-width: thin;
	}
	mark {
		background: color-mix(in oklch, oklch(0.85 0.15 90) 32%, transparent);
		color: var(--dx-ink);
	}
	.wait {
		display: grid;
		place-items: center;
		min-block-size: 60px;
	}
	.small {
		margin: 0;
		font-size: 12.5px;
	}
	.open {
		justify-self: start;
		font: 11.5px var(--dx-mono);
		color: var(--dx-accent-ink);
		text-decoration: none;
	}
	.open:hover {
		text-decoration: underline;
	}
</style>
