<script lang="ts">
	import type { Snippet } from 'svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import Figure from '#lib/components/figure/Figure.svelte';
	import NotesExample from './NotesExample.svelte';
	import NotesExplain from './notes/NotesExplain.svelte';
	import NotesOrder from './notes/NotesOrder.svelte';
	import NotesPredict from './notes/NotesPredict.svelte';
	import PagePeek from './notes/PagePeek.svelte';
	import { peekTarget } from './notes/peek.ts';
	import { linkCitations, partAnchor, type Form, type Notes, type Part } from './notes.ts';

	/**
	 * A unit's notes in one form, part by part. Detailed and Summary read every block in full; Interactive notes make
	 * them things to do: worked examples a step at a time, figures with sliders to drag, predicting output, steps put
	 * in order, explaining back. A citation's page peeks in place (its quote marked on that page's text); a modified
	 * click opens the reader at the page. `partFoot` closes each part (Got it / Shaky).
	 */
	let { notes, form, courseId, unitId, partFoot }: { notes: Notes; form: Form; courseId: string; unitId: string; partFoot?: Snippet<[Part, number]> } = $props();

	const md = (s: string) => linkCitations(s, courseId);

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

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (the citations inside are links, which take Enter themselves) -->
<div class="body" onclick={cite}>
	{#if notes.lead}<div class="lead"><Markdown text={md(notes.lead)} /></div>{/if}
	{#each notes.parts as p, i (i)}
		<section class="part" id={partAnchor(i, p.title)} data-part={i}>
			<h3><Markdown text={p.title} inline /></h3>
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
		gap: 12px;
		scroll-margin-block-start: 16px;
	}
	h3 {
		margin: 0;
		font-size: 17px;
		font-weight: 650;
		color: var(--dx-ink);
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
