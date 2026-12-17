<script lang="ts">
	import Markdown from '#lib/components/Markdown.svelte';
	import Figure from '#lib/components/figure/Figure.svelte';
	import { linkCitations, type Notes } from './notes.ts';
	import { printSheet } from './study.ts';

	/**
	 * The Detailed notes on paper, answers hidden: worked-example steps after the first, outputs to predict, the order
	 * of steps in order and key points become numbered blanks, answered on the last page. Moved to the end of the page
	 * while it prints; the print stylesheet shows only it, black on white (no sky, sidebar or dock).
	 */
	let { notes, title, courseId }: { notes: Notes; title: string; courseId: string } = $props();

	const sheet = $derived(printSheet(notes));
	const md = (s: string) => linkCitations(s, courseId);
	const fenced = (lang: string, code: string) => `\`\`\`${lang}\n${code}\n\`\`\``;

	/** Out of the app's layout, straight under `<body>`, so the print stylesheet can hide everything else. */
	function toBody(node: HTMLElement) {
		document.body.append(node);
		return { destroy: () => node.remove() };
	}
</script>

{#snippet line(n: number)}<span class="blank"><span class="n">{n}</span></span>{/snippet}

<div class="notes-print dx" use:toBody>
	<header>
		<h1>{title}</h1>
		<p>Notes with blanks{sheet.answers.length ? ` · ${sheet.answers.length} answers on the last page` : ''}</p>
	</header>
	{#if sheet.lead}<Markdown text={md(sheet.lead)} />{/if}
	{#each sheet.parts as p, i (i)}
		<section>
			<h2><Markdown text={p.title} inline /></h2>
			{#each p.blocks as b, j (j)}
				{#if b.kind === 'text'}
					<Markdown text={md(b.text)} />
				{:else if b.kind === 'figure'}
					<div class="fig"><Figure src={b.src} /></div>
				{:else if b.kind === 'example'}
					<div class="box">
						<b class="label">Example</b>
						<Markdown text={md(b.problem)} />
						<ol>
							{#if b.first}<li><Markdown text={md(b.first.work)} />{#if b.first.why}<span class="why"><Markdown text={md(b.first.why)} inline /></span>{/if}</li>{/if}
							{#each b.blanks as s (s.n)}<li>{@render line(s.n)}{#if s.why}<span class="why"><Markdown text={md(s.why)} inline /></span>{/if}</li>{/each}
						</ol>
					</div>
				{:else if b.kind === 'predict'}
					<div class="box">
						<b class="label">What does it print?</b>
						<Markdown text={fenced(b.lang, b.code)} />
						{@render line(b.n)}
					</div>
				{:else if b.kind === 'order'}
					<div class="box">
						<b class="label">Put in order{#if b.title}: <Markdown text={b.title} inline />{/if}</b>
						<ul class="mixed">
							{#each b.mixed as s (s.letter)}<li><span class="letter">{s.letter}</span><Markdown text={md(s.text)} inline /></li>{/each}
						</ul>
						{@render line(b.n)}
					</div>
				{:else if b.kind === 'explain'}
					<div class="box">
						<b class="label">Explain it back</b>
						<Markdown text={md(b.prompt)} />
						{#each b.blanks as n (n)}<div>{@render line(n)}</div>{/each}
					</div>
				{/if}
			{/each}
		</section>
	{/each}
	{#if sheet.answers.length}
		<section class="answers">
			<h2>Answers</h2>
			<ol>
				{#each sheet.answers as a (a.n)}
					<li value={a.n}>{#if a.code}<pre>{a.text}</pre>{:else}<Markdown text={md(a.text)} inline />{/if}</li>
				{/each}
			</ol>
		</section>
	{/if}
</div>

<style>
	.notes-print {
		display: none;
	}
	@media print {
		@page {
			margin: 16mm;
		}
		/* only the sheet: the app (sky, sidebar, dock) stays off the paper */
		:global(body > *:not(.notes-print)) {
			display: none !important;
		}
		:global(html),
		:global(body) {
			color-scheme: light;
			background: #fff !important;
			color: #000 !important;
		}
		.notes-print {
			display: grid;
			gap: 10pt;
			color: #000;
			font-size: 10.5pt;
			line-height: 1.45;
			--dx-ink: #000;
			--dx-ink-2: #222;
			--dx-ink-3: #555;
			--dx-line: #bbb;
			--dx-line-2: #999;
			--dx-line-3: #777;
			--dx-accent: #000;
			--dx-accent-ink: #000;
			--dx-sunk: #f2f2f2;
			--dx-a1: #333;
			--dx-a2: #555;
			--dx-a3: #777;
		}
		header h1 {
			margin: 0;
			font-size: 16pt;
		}
		header p {
			margin: 2pt 0 0;
			font-size: 9pt;
			color: #555;
		}
		section {
			display: grid;
			gap: 6pt;
		}
		h2 {
			margin: 6pt 0 0;
			font-size: 12.5pt;
			break-after: avoid;
		}
		.notes-print :global(p) {
			margin: 0 0 4pt;
		}
		.notes-print :global(a) {
			color: #000;
			text-decoration: none;
			font-size: 8.5pt;
		}
		.notes-print :global(pre),
		pre {
			margin: 0;
			padding: 4pt 6pt;
			border: 0.5pt solid #999;
			background: none;
			color: #000;
			font: 9pt var(--dx-mono);
			white-space: pre-wrap;
		}
		.box {
			display: grid;
			gap: 4pt;
			padding: 6pt 8pt;
			border: 0.5pt solid #999;
			break-inside: avoid;
		}
		.label {
			font-size: 9pt;
		}
		ol,
		ul {
			display: grid;
			gap: 3pt;
			margin: 0;
			padding-inline-start: 16pt;
		}
		.mixed {
			list-style: none;
			padding: 0;
		}
		.letter {
			display: inline-block;
			inline-size: 14pt;
			font-weight: 700;
		}
		.why {
			display: block;
			font-size: 9pt;
			font-style: italic;
			color: #444;
		}
		/* a numbered line to write on */
		.blank {
			display: inline-block;
			inline-size: 60%;
			min-inline-size: 140pt;
			block-size: 16pt;
			border-block-end: 0.75pt solid #000;
			vertical-align: bottom;
		}
		.n {
			font: 700 8pt var(--dx-mono);
		}
		.n::before {
			content: '(';
		}
		.n::after {
			content: ')';
		}
		.fig {
			max-inline-size: 320pt;
			break-inside: avoid;
		}
		.answers {
			break-before: page;
		}
		.answers ol {
			gap: 4pt;
		}
	}
</style>
