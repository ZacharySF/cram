<script lang="ts" module>
	import { Marked, type Tokens } from 'marked';
	import katex from 'katex';

	const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

	const md = new Marked({
		gfm: true,
		breaks: false,
		renderer: {
			// raw HTML from an agent or a card is shown as text, never injected
			html: ({ text }: Tokens.HTML | Tokens.Tag) => esc(text),
			code({ text, lang }: Tokens.Code) {
				if (lang === 'mermaid') return `<div class="mermaid" data-src="${esc(text)}"><pre><code>${esc(text)}</code></pre></div>`;
				return `<pre><code>${esc(text)}</code></pre>`;
			},
			link({ href, text }: Tokens.Link) {
				const external = /^https?:/i.test(href);
				return `<a href="${esc(href)}"${external ? ' target="_blank" rel="noreferrer"' : ''}>${text}</a>`;
			}
		}
	});

	/**
	 * Markdown + KaTeX: math is lifted out before markdown runs (so `_` and `*` inside it stay math), rendered by
	 * KaTeX, and put back. `$$…$$` and `\[…\]` are display math; `$…$` inline.
	 */
	export function render(src: string, inline = false): string {
		const math: string[] = [];
		const hold = (tex: string, display: boolean) => {
			let html: string;
			try {
				html = katex.renderToString(tex, { displayMode: display, throwOnError: false, output: 'html' });
			} catch {
				html = esc(tex);
			}
			math.push(html);
			return `\u0000${math.length - 1}\u0000`;
		};
		let s = src
			.replace(/\$\$([\s\S]+?)\$\$/g, (_, t: string) => hold(t, true))
			.replace(/\\\[([\s\S]+?)\\\]/g, (_, t: string) => hold(t, true))
			.replace(/(^|[^\\$])\$([^\s$](?:[^$\n]*?[^\s\\$])?)\$(?!\d)/g, (_, pre: string, t: string) => pre + hold(t, false));
		s = inline ? (md.parseInline(s) as string) : (md.parse(s) as string);
		return s.replace(/\u0000(\d+)\u0000/g, (_, i: string) => math[Number(i)] ?? '');
	}
</script>

<script lang="ts">
	import { theme } from '#lib/dx/theme.svelte.ts';

	/** Rendered markdown. ```mermaid blocks load the diagram renderer on first sight only. */
	let { text, inline = false, class: klass = '' }: { text: string; inline?: boolean; class?: string } = $props();

	let box = $state<HTMLElement>();
	const html = $derived(render(text, inline));

	$effect(() => {
		void html;
		const el = box;
		// the chosen accent, not the Cat tutor's rainbow: a diagram renders once
		const accent = theme.p.accent;
		if (!el) return;
		const blocks = [...el.querySelectorAll<HTMLElement>('.mermaid[data-src]')];
		if (!blocks.length) return;
		let gone = false;
		void (async () => {
			// dynamic on purpose: mermaid is large and most messages never contain a diagram
			const { default: mermaid } = await import('mermaid');
			mermaid.initialize({
				startOnLoad: false,
				theme: 'base',
				securityLevel: 'strict',
				fontFamily: 'Geist Mono Variable, monospace',
				themeVariables: {
					darkMode: true,
					background: 'transparent',
					primaryColor: '#151922',
					primaryBorderColor: accent,
					primaryTextColor: '#e9ecf2',
					lineColor: '#7c8494',
					secondaryColor: '#11141b',
					tertiaryColor: '#0c0f14',
					fontSize: '12px'
				}
			});
			for (const b of blocks) {
				if (gone) return;
				const src = b.dataset.src ?? '';
				try {
					const { svg } = await mermaid.render(`mm-${Math.random().toString(36).slice(2)}`, src);
					if (!gone) {
						b.innerHTML = svg;
						b.removeAttribute('data-src');
					}
				} catch {
					// an unparseable diagram stays as its source text
				}
			}
		})();
		return () => (gone = true);
	});
</script>

{#if inline}
	<span class="md inline {klass}" bind:this={box}>{@html html}</span>
{:else}
	<div class="md {klass}" bind:this={box}>{@html html}</div>
{/if}

<style>
	.md {
		overflow-wrap: anywhere;
	}
	.md :global(p) {
		margin: 0 0 0.7em;
	}
	.md :global(p:last-child) {
		margin-block-end: 0;
	}
	.md :global(ul),
	.md :global(ol) {
		margin: 0 0 0.7em;
		padding-inline-start: 1.3em;
	}
	.md :global(li) {
		margin-block: 0.15em;
	}
	.md :global(strong) {
		font-weight: 650;
		color: var(--dx-ink);
	}
	.md :global(em) {
		color: var(--dx-ink);
	}
	.md :global(code) {
		font-family: var(--dx-mono);
		font-size: 0.88em;
		padding: 0 3px;
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line);
	}
	.md :global(pre) {
		margin: 0 0 0.7em;
		padding: 10px 12px;
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line);
		overflow-x: auto;
	}
	.md :global(pre code) {
		padding: 0;
		border: 0;
		background: none;
	}
	.md :global(blockquote) {
		margin: 0 0 0.7em;
		padding-inline-start: 12px;
		border-inline-start: 1px solid var(--dx-line-3);
		color: var(--dx-ink-2);
		font-style: italic;
	}
	.md :global(h1),
	.md :global(h2),
	.md :global(h3) {
		font-size: 1em;
		font-weight: 650;
		margin: 0.8em 0 0.4em;
	}
	.md :global(table) {
		border-collapse: collapse;
		margin-block-end: 0.7em;
		font-variant-numeric: tabular-nums;
	}
	.md :global(th),
	.md :global(td) {
		border: 1px solid var(--dx-line-2);
		padding: 4px 8px;
		text-align: start;
	}
	.md :global(.mermaid) {
		margin: 0 0 0.7em;
		padding: 10px;
		border: 1px solid var(--dx-line);
		background: var(--dx-sunk);
		overflow-x: auto;
	}
	.md :global(.mermaid svg) {
		max-inline-size: 100%;
		block-size: auto;
	}
</style>
