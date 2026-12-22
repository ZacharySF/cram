<script lang="ts">
	import { flushSync, untrack, type Snippet } from 'svelte';
	import { on } from 'svelte/events';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Markdown from '#lib/components/Markdown.svelte';
	import Figure from '#lib/components/figure/Figure.svelte';
	import NotesExample from './NotesExample.svelte';
	import NotesExplain from './notes/NotesExplain.svelte';
	import NotesOrder from './notes/NotesOrder.svelte';
	import NotesPredict from './notes/NotesPredict.svelte';
	import PagePeek from './notes/PagePeek.svelte';
	import { peekTarget } from './notes/peek.ts';
	import { foldedParts, jumpOpens, keepPart, partKey } from './fold.ts';
	import { linkCitations, partAnchor, type Form, type Notes, type Part } from './notes.ts';

	/**
	 * A unit's notes in one form, part by part. Detailed and Summary read every block in full; Interactive notes make
	 * them things to do: worked examples a step at a time, figures with sliders to drag, predicting output, steps put
	 * in order, explaining back. A citation's page peeks in place (its quote marked on that page's text); a modified
	 * click opens the reader at the page. `partFoot` closes each part (Got it / Shaky). A part folds under its heading,
	 * kept on this device per unit and part; going to a folded part opens it.
	 */
	let { notes, form, courseId, unitId, partFoot }: { notes: Notes; form: Form; courseId: string; unitId: string; partFoot?: Snippet<[Part, number]> } = $props();

	const md = (s: string) => linkCitations(s, courseId);

	// ── folding a part ──
	// Every form has the same parts (Summary keeps the Detailed headings), so a fold holds across Detailed, Summary
	// and Interactive. Read again from this device for another unit or rewritten notes.
	const anchors = $derived(notes.parts.map((p, i) => partAnchor(i, p.title)));
	let folded = $derived(foldedParts(localStorage, unitId, anchors));
	function setOpen(id: string, open: boolean) {
		keepPart(localStorage, partKey(unitId, id), open);
		const next = new Set(folded);
		if (open) next.delete(id);
		else next.add(id);
		folded = next;
	}
	// Going to a folded part opens it before it is scrolled to: an `#…` link clicked anywhere on the page (the parts on
	// top or down the left, a goal, a link in the notes), seen on the way down, before the link's own handler measures
	// where to scroll; a part's anchor in the address on arriving, before the notes go there (UnitNotes); and one put in
	// the address on this page (typed, or back and forward), which lands on the part's top whether it is open or not.
	function reach(e: MouseEvent) {
		if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		const a = (e.target as Element | null)?.closest?.('a[href^="#"]');
		const id = a instanceof HTMLAnchorElement ? jumpOpens(a.hash, folded) : null;
		if (id) flushSync(() => setOpen(id, true));
	}
	function arrive() {
		const id = jumpOpens(location.hash, folded);
		if (id) setOpen(id, true);
	}
	$effect(() => untrack(arrive));

	let peek = $state<{ anchor: HTMLAnchorElement; sourceId: string; page: number; quote: string } | null>(null);
	function cite(e: MouseEvent) {
		if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		const a = (e.target as Element | null)?.closest('a[href]');
		if (!(a instanceof HTMLAnchorElement)) return;
		const t = peekTarget(a.getAttribute('href') ?? '');
		if (!t) return;
		e.preventDefault();
		peek = peek?.anchor === a ? null : { anchor: a, ...t, quote: a.title };
	}
</script>

<svelte:window onclickcapture={reach} onhashchange={arrive} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (the citations inside are links, which take Enter themselves) -->
<div class="body" onclick={cite}>
	{#if notes.lead}<div class="lead"><Markdown text={md(notes.lead)} /></div>{/if}
	{#each notes.parts as p, i (i)}
		{@const id = anchors[i]}
		{@const open = !folded.has(id)}
		<section class="part" {id} data-part={i}>
			<h3>
				<button type="button" class="toggle" data-part-toggle aria-expanded={open} aria-controls="{id}-body" onclick={() => setOpen(id, !open)}
					><ChevronRight class={open ? 'down' : ''} aria-hidden="true" /><Markdown text={p.title} inline /></button
				>
			</h3>
			<!-- folded, out of sight but still on the page: the browser's find opens it at a match, and highlights in it stay found -->
			<div class="blocks" id="{id}-body" hidden={open ? false : 'until-found'} {@attach (el) => on(el, 'beforematch', () => setOpen(id, true))}>
				{#each p.blocks as b, j (j)}
					{#if b.kind === 'text'}
						<div class="text"><Markdown text={md(b.text)} /></div>
					{:else if b.kind === 'example'}
						<NotesExample problem={b.problem} steps={b.steps} {form} {courseId} />
					{:else if b.kind === 'figure'}
						<div class="fig"><Figure src={b.src} still={form !== 'interactive'} /></div>
					{:else if b.kind === 'predict'}
						<NotesPredict lang={b.lang} code={b.code} output={b.output} why={b.why} {form} {courseId} />
					{:else if b.kind === 'order'}
						<NotesOrder title={b.title} steps={b.steps} {form} {courseId} />
					{:else if b.kind === 'explain'}
						<NotesExplain prompt={b.prompt} points={b.points} {form} {courseId} {unitId} />
					{/if}
				{/each}
				{@render partFoot?.(p, i)}
			</div>
		</section>
	{/each}
</div>
{#if peek}
	{#key peek.anchor}
		<PagePeek anchor={peek.anchor} sourceId={peek.sourceId} page={peek.page} quote={peek.quote} onclose={() => (peek = null)} />
	{/key}
{/if}

<style>
	/* one column no wider than the notes: a wide formula scrolls in its own box */
	.body,
	.part {
		grid-template-columns: minmax(0, 1fr);
	}
	.body {
		display: grid;
		gap: 26px;
		font-size: 15px;
		line-height: 1.6;
	}
	.part {
		display: grid;
		scroll-margin-block-start: 16px;
	}
	/* folded, the hidden attribute alone hides it: a display here would show it where until-found isn't known */
	.blocks:not([hidden]) {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 12px;
		margin-block-start: 12px;
	}
	h3 {
		margin: 0;
		font-size: 17px;
		font-weight: 650;
		color: var(--dx-ink);
	}
	/* the heading as it was, its chevron hanging in the margin so the title stays in line with the text under it */
	.toggle {
		display: flex;
		align-items: start;
		gap: 6px;
		margin-inline-start: -20px;
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		text-align: start;
		cursor: pointer;
	}
	.toggle :global(svg) {
		flex: none;
		inline-size: 14px;
		block-size: 14px;
		/* centred on the first line of the title */
		margin-block-start: calc((1lh - 14px) / 2);
		color: var(--dx-ink-3);
		transition: transform 0.15s;
	}
	.toggle:hover :global(svg) {
		color: var(--dx-ink);
	}
	.toggle :global(svg.down) {
		transform: rotate(90deg);
	}
	/* a phone's margin has no room to hang it in */
	@container (max-width: 600px) {
		.toggle {
			margin-inline-start: 0;
		}
	}
	.text :global(p) {
		margin: 0 0 8px;
	}
	.text :global(p:last-child) {
		margin-block-end: 0;
	}
	/* a citation: the printed page, in the accent, opening the reader there */
	.body :global(a[href*='/sources/']) {
		font: 400 11.5px/1 var(--dx-mono);
		color: var(--dx-accent-ink);
		text-decoration: none;
		white-space: nowrap;
	}
	.body :global(a[href*='/sources/']:hover) {
		text-decoration: underline;
	}
	.fig {
		max-inline-size: 560px;
	}
</style>
