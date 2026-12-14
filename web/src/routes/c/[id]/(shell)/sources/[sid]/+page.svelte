<script lang="ts">
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import Globe from '@lucide/svelte/icons/globe';
	import FileText from '@lucide/svelte/icons/file-text';
	import { SvelteMap, SvelteSet } from 'svelte/reactivity';
	import { untrack } from 'svelte';
	import { goto, replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import Select from '#lib/dx/Select.svelte';
	import { api } from '#lib/api/client.ts';
	import { live } from '#lib/api/events.svelte.ts';
	import type { Card } from '#lib/api/bindings.ts';
	import PdfPages from '#lib/components/sources/PdfPages.svelte';
	import TextPage from '#lib/components/sources/TextPage.svelte';
	import Feeds from '#lib/components/sources/Feeds.svelte';
	import { feeds, viewOf, type Mark } from '#lib/components/sources/view.ts';

	/**
	 * A source open as a reader: its pages on the left with the passages cards came from highlighted in their unit's
	 * colour, the units the page in view feeds on the right with those cards (pick one to go to its passage). Cards
	 * from before passages were kept, and cards made by hand, are listed under the units that cite the source.
	 * `?page=` opens a PDF at a page, `?card=` at a card's passage.
	 */
	const id = $derived(page.params.id ?? '');
	const sid = $derived(page.params.sid ?? '');
	const store = $derived(live.course(id));
	const g = $derived(store.graph.value!);
	const source = $derived(g.sources.find((s) => s.id === sid));
	const view = $derived(source ? viewOf(source) : null);
	const url = $derived(api.sourceUrl(sid));
	// two steps: state made inside a derived isn't tracked by that same derived, so the resource's value is read apart
	const allCards = $derived(store.cardsOf(''));
	const cards = $derived(allCards.value ?? []);

	const TONES = ['var(--dx-accent)', 'var(--dx-a3)', 'var(--dx-a2)', 'var(--dx-a1)'];
	// each unit with passages here keeps one colour on every page, in map order
	const tones = $derived.by(() => {
		const from = new Set(cards.filter((c) => c.provenance?.sourceId === sid).map((c) => c.unitId));
		return new Map(g.units.filter((u) => from.has(u.id)).map((u, i) => [u.id, TONES[i % TONES.length]]));
	});
	const marks = $derived<Mark[]>(
		cards.flatMap((c) =>
			c.provenance?.sourceId === sid && c.provenance.quote.trim()
				? [{ key: c.id, quote: c.provenance.quote, page: c.provenance.page ?? null, tone: tones.get(c.unitId) ?? TONES[0] }]
				: []
		)
	);

	let current = $state(Number(page.url.searchParams.get('page')) || 1);
	let pages = $state(0);
	let active = $state<string | null>(page.url.searchParams.get('card'));
	// where page-less quotes turned up, and quotes not found where they should be
	const found = new SvelteMap<string, number>();
	const missed = new SvelteSet<string>();
	let pdf = $state<PdfPages>();
	let text = $state<TextPage>();

	// the card asked for in the address: go to its passage once the cards and the page are in
	let opened = false;

	// a new source starts clean, at the page and card its address asks for
	$effect(() => {
		void sid;
		untrack(() => {
			found.clear();
			missed.clear();
			pages = 0;
			current = Number(page.url.searchParams.get('page')) || 1;
			active = page.url.searchParams.get('card');
			opened = false;
		});
	});

	function onmatch(key: string, at: number | null) {
		if (at === null) {
			missed.add(key);
			return;
		}
		missed.delete(key);
		if (found.get(key) !== at) found.set(key, at);
	}

	const paged = $derived(view === 'pdf');
	const list = $derived(feeds(g.units, cards, sid, paged ? current : null, found));

	function pick(c: Card) {
		active = c.id;
		if (paged) pdf?.scrollToMark(c.id, c.provenance?.page ?? found.get(c.id) ?? null);
		else text?.scrollToMark(c.id);
	}

	$effect(() => {
		if (opened || !active) return;
		const c = cards.find((x) => x.id === active);
		if (!c?.provenance || (paged ? !(pdf && pages) : !text)) return;
		opened = true;
		untrack(() => pick(c));
	});

	// the page in view stays in the address, so a reload opens there
	$effect(() => {
		const n = current;
		if (!paged || !pages) return;
		untrack(() => {
			const u = new URL(page.url.href);
			if (u.searchParams.get('page') === String(n)) return;
			u.searchParams.set('page', String(n));
			replaceState(u, page.state);
		});
	});

	const options = $derived(
		[...g.sources].sort((a, b) => Number(b.priority ?? false) - Number(a.priority ?? false)).map((s) => ({ value: s.id, label: s.name }))
	);
	const host = $derived(source?.kind === 'link' ? source.path.replace(/^https?:\/\//, '').split('/')[0] : '');
</script>

<section class="screen dx-pane">
	<div class="reader">
		<header class="bar">
			<a class="back" href="/c/{id}/sources"><ArrowLeft size={16} aria-hidden="true" />Sources</a>
			<span class="pick"><Select {options} value={sid} label="Source" onchange={(v) => goto(`/c/${id}/sources/${v}`)} /></span>
			<span class="grow"></span>
			{#if paged && pages}
				<span class="pager">
					<button type="button" class="step" aria-label="Previous page" disabled={current <= 1} onclick={() => pdf?.scrollToPage(current - 1)}><ChevronLeft size={16} /></button>
					<span class="dx-mono">Page {current} <span class="dx-faint">of {pages}</span></span>
					<button type="button" class="step" aria-label="Next page" disabled={current >= pages} onclick={() => pdf?.scrollToPage(current + 1)}><ChevronRight size={16} /></button>
				</span>
			{/if}
			{#if source && source.kind !== 'link'}
				<a class="open dx-label" href={url} target="_blank" rel="noreferrer" title="Open the file in a new tab">Open the file <ExternalLink size={11} aria-hidden="true" /></a>
			{/if}
		</header>

		{#if !source}
			<div class="body pad"><p class="dx-hint">This source isn’t in the course any more. <a href="/c/{id}/sources">Back to Sources</a></p></div>
		{:else if view === 'pdf'}
			{#key sid}
				<PdfPages bind:this={pdf} {url} {marks} {active} start={current} bind:page={current} bind:pages {onmatch} />
			{/key}
		{:else if view === 'text'}
			<div class="body pad scroll">
				{#key sid}<TextPage bind:this={text} {url} {marks} {active} {onmatch} />{/key}
			</div>
		{:else if view === 'image'}
			<div class="body pad scroll"><img class="picture" src={url} alt={source.name} /></div>
		{:else}
			<div class="body pad">
				<div class="away">
					{#if view === 'link'}<Globe size={20} aria-hidden="true" />{:else}<FileText size={20} aria-hidden="true" />{/if}
					<h2 class="h2">{source.name}</h2>
					<p class="dx-hint">
						{view === 'link' ? `A web page on ${host}. It opens in a new tab, so the passages can’t be marked here.` : 'This kind of file can’t be shown here. It opens in a new tab.'}
					</p>
					<a class="go" href={url} target="_blank" rel="noreferrer">{view === 'link' ? 'Open the page' : 'Open the file'} <ExternalLink size={13} aria-hidden="true" /></a>
				</div>
			</div>
		{/if}
	</div>

	<Feeds courseId={id} {paged} here={list.here} cited={list.cited} pages={list.pages} {tones} {active} {missed} onpick={pick} ongo={(n) => pdf?.scrollToPage(n)} />
</section>

<style>
	.screen {
		position: absolute;
		inset: 0;
		overflow: hidden;
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(300px, 400px);
	}
	.reader {
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		min-inline-size: 0;
		min-block-size: 0;
		border-inline-end: 1px solid var(--dx-line);
	}
	.reader > :global(.scroll) {
		min-block-size: 0;
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 14px;
		min-block-size: 56px;
		padding: 0 16px 0 20px;
		border-block-end: 1px solid var(--dx-line);
		min-inline-size: 0;
	}
	.back {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		color: var(--dx-ink-2);
		text-decoration: none;
		white-space: nowrap;
	}
	.back:hover {
		color: var(--dx-ink);
	}
	.pick {
		display: flex;
		flex: 0 1 360px;
		min-inline-size: 140px;
	}
	.grow {
		flex: 1;
	}
	.pager {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		white-space: nowrap;
	}
	.step {
		display: inline-grid;
		place-items: center;
		inline-size: var(--dx-tap);
		block-size: var(--dx-tap);
		border: 1px solid transparent;
		border-radius: var(--dx-r);
		background: none;
		color: var(--dx-ink-2);
		cursor: pointer;
	}
	.step:hover:not(:disabled) {
		border-color: var(--dx-line-2);
		color: var(--dx-ink);
	}
	.step:disabled {
		opacity: 0.4;
		cursor: default;
	}
	.open {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		white-space: nowrap;
		text-decoration: none;
	}
	.open:hover {
		color: var(--dx-ink);
	}
	.body {
		min-block-size: 0;
		background: var(--dx-sunk);
	}
	.pad {
		padding: 28px;
	}
	.scroll {
		overflow: auto;
	}
	.picture {
		display: block;
		max-inline-size: 100%;
		margin-inline: auto;
		border: 1px solid var(--dx-line);
	}
	.away {
		display: grid;
		justify-items: start;
		gap: 10px;
		max-inline-size: 520px;
		margin: 40px auto;
		padding: 28px;
		border: 1px solid var(--dx-line);
		background: var(--dx-pane-solid);
		color: var(--dx-ink-3);
	}
	.away p {
		margin: 0;
	}
	.h2 {
		margin: 0;
		font-size: 18px;
		font-weight: 600;
		color: var(--dx-ink);
		overflow-wrap: anywhere;
	}
	.go {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		margin-block-start: 6px;
		padding: 7px 12px;
		border: 1px solid var(--dx-line-3);
		border-radius: var(--dx-r);
		color: var(--dx-ink);
		text-decoration: none;
		font-family: var(--dx-mono);
		font-size: 12px;
	}
	.go:hover {
		border-color: var(--dx-ink-3);
	}
	@media (max-width: 900px) {
		.screen {
			grid-template-columns: minmax(0, 1fr);
			grid-template-rows: minmax(0, 1fr) auto;
			overflow: auto;
		}
		.reader {
			border-inline-end: 0;
			border-block-end: 1px solid var(--dx-line);
			min-block-size: 70vh;
		}
	}
</style>
