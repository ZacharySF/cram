import { Marked, type Tokens } from 'marked';
import katex from 'katex';
import hljs from 'highlight.js/lib/common';

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const md = new Marked({
	gfm: true,
	breaks: false,
	renderer: {
		// raw HTML from an agent or a card is shown as text, never injected
		html: ({ text }: Tokens.HTML | Tokens.Tag) => esc(text),
		code({ text, lang }: Tokens.Code) {
			if (lang === 'mermaid') return `<div class="mermaid" data-src="${esc(text)}"><pre><code>${esc(text)}</code></pre></div>`;
			return highlight(text, lang);
		},
		link({ href, text }: Tokens.Link) {
			const external = /^https?:/i.test(href);
			return `<a href="${esc(href)}"${external ? ' target="_blank" rel="noreferrer"' : ''}>${text}</a>`;
		}
	}
});

/**
 * A code block, syntax highlighted: in its fence's language when highlight.js knows it, else in the language it looks
 * most like. highlight.js escapes the code itself, so markup in it still shows as text.
 */
function highlight(text: string, lang?: string): string {
	const name = lang?.trim().split(/\s+/)[0]?.toLowerCase();
	const r = name && hljs.getLanguage(name) ? hljs.highlight(text, { language: name, ignoreIllegals: true }) : hljs.highlightAuto(text);
	return `<pre><code class="hljs${r.language ? ` language-${esc(r.language)}` : ''}">${r.value}</code></pre>`;
}

/** An opening or closing code fence: its character, its length, and the info string after it. */
function fence(line: string): { c: string; n: number; info: string } | null {
	const m = /^\s*(`{3,}|~{3,})(.*)$/.exec(line);
	return m ? { c: m[1][0], n: m[1].length, info: m[2].trim() } : null;
}

/**
 * Lifts the ```figure blocks out of some markdown (before math, so the `$` in their labels stays theirs), leaving a
 * marker line for each: `\u0001<n>\u0001`. A block still being written (no closing fence yet) becomes `null`.
 * The same fence rules as the server's check (crates/cram-core/src/figure.rs `blocks`).
 */
export function liftFigures(src: string): { text: string; figures: (string | null)[] } {
	if (!src.includes('figure')) return { text: src, figures: [] };
	const lines = src.split('\n');
	const out: string[] = [];
	const figures: (string | null)[] = [];
	for (let i = 0; i < lines.length; i++) {
		const open = fence(lines[i]);
		if (!open) {
			out.push(lines[i]);
			continue;
		}
		const body: string[] = [];
		let closed = false;
		let j = i + 1;
		for (; j < lines.length; j++) {
			const close = fence(lines[j]);
			if (close && close.c === open.c && close.n >= open.n && !close.info) {
				closed = true;
				break;
			}
			body.push(lines[j]);
		}
		if (open.info === 'figure') {
			figures.push(closed ? body.join('\n') : null);
			out.push('', `\u0001${figures.length - 1}\u0001`, '');
		} else out.push(...lines.slice(i, j + 1));
		i = j;
	}
	return { text: out.join('\n'), figures };
}

/**
 * Markdown + KaTeX: math is lifted out before markdown runs (so `_` and `*` inside it stay math), rendered by KaTeX,
 * and put back. `$$…$$` and `\[…\]` are display math; `$…$` inline. A ```figure block becomes a
 * `<div class="figure" data-src>` that Markdown.svelte draws into (a quiet placeholder while it is still streaming).
 */
export function render(src: string, inline = false): string {
	const { text, figures } = liftFigures(src);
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
	let s = text
		.replace(/\$\$([\s\S]+?)\$\$/g, (_, t: string) => hold(t, true))
		.replace(/\\\[([\s\S]+?)\\\]/g, (_, t: string) => hold(t, true))
		.replace(/(^|[^\\$])\$([^\s$](?:[^$\n]*?[^\s\\$])?)\$(?!\d)/g, (_, pre: string, t: string) => pre + hold(t, false));
	s = inline ? (md.parseInline(s) as string) : (md.parse(s) as string);
	s = s.replace(/\u0000(\d+)\u0000/g, (_, i: string) => math[Number(i)] ?? '');
	if (!figures.length) return s;
	const figure = (i: string) => {
		const f = figures[Number(i)];
		return f == null ? '<div class="figure-pending dx-mono">drawing…</div>' : `<div class="figure" data-src="${esc(f)}"></div>`;
	};
	return s.replace(/<p>\u0001(\d+)\u0001<\/p>/g, (_, i: string) => figure(i)).replace(/\u0001(\d+)\u0001/g, (_, i: string) => figure(i));
}
