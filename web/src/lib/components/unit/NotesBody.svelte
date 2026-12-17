<script lang="ts">
	import type { Snippet } from 'svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import Figure from '#lib/components/figure/Figure.svelte';
	import NotesExample from './NotesExample.svelte';
	import { linkCitations, partAnchor, type Form, type Notes, type Part } from './notes.ts';

	/**
	 * A unit's notes in one form, part by part. Every block reads in full; in Interactive notes worked examples reveal a
	 * step at a time. Citations open the reader at their page, their quote as the link's tip. `partFoot` closes each
	 * part (Got it / Shaky).
	 */
	let { notes, form, courseId, partFoot }: { notes: Notes; form: Form; courseId: string; partFoot?: Snippet<[Part, number]> } = $props();

	const md = (s: string) => linkCitations(s, courseId);
	const fenced = (lang: string, code: string) => `\`\`\`${lang}\n${code}\n\`\`\``;
</script>

<div class="body">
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
					<div class="fig"><Figure src={b.src} /></div>
				{:else if b.kind === 'predict'}
					<div class="box">
						<span class="dx-label">Predict the output</span>
						<Markdown text={fenced(b.lang, b.code)} />
						<span class="dx-label">Output</span>
						<pre class="out">{b.output}</pre>
						{#if b.why}<div class="why"><Markdown text={md(b.why)} /></div>{/if}
					</div>
				{:else if b.kind === 'order'}
					<div class="box">
						<span class="dx-label">Steps in order</span>
						{#if b.title}<b><Markdown text={b.title} inline /></b>{/if}
						<ol>
							{#each b.steps as s, k (k)}<li><Markdown text={md(s)} inline /></li>{/each}
						</ol>
					</div>
				{:else if b.kind === 'explain'}
					<div class="box">
						<span class="dx-label">Explain it back</span>
						<div class="prompt"><Markdown text={md(b.prompt)} /></div>
						<span class="dx-label">Key points</span>
						<ul>
							{#each b.points as s, k (k)}<li><Markdown text={md(s)} inline /></li>{/each}
						</ul>
					</div>
				{/if}
			{/each}
			{@render partFoot?.(p, i)}
		</section>
	{/each}
</div>

<style>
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
	.text :global(p),
	.prompt :global(p),
	.why :global(p) {
		margin: 0 0 8px;
	}
	.text :global(p:last-child),
	.prompt :global(p:last-child),
	.why :global(p:last-child) {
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
	.box {
		display: grid;
		gap: 8px;
		padding: 14px 16px;
		border: 1px solid var(--dx-line-2);
	}
	.box ol,
	.box ul {
		display: grid;
		gap: 4px;
		margin: 0;
		padding-inline-start: 22px;
	}
	.out {
		margin: 0;
		padding: 8px 12px;
		background: var(--dx-sunk);
		font: 13px var(--dx-mono);
		white-space: pre-wrap;
	}
	.why {
		font-size: 14px;
		color: var(--dx-ink-2);
	}
	.fig {
		max-inline-size: 560px;
	}
</style>
