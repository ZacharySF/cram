<script lang="ts">
	import { mount, unmount, untrack } from 'svelte';
	import { theme } from '#lib/dx/theme.svelte.ts';
	import { render } from './markdown.ts';
	import Figure from './figure/Figure.svelte';

	/**
	 * Rendered markdown. ```figure blocks are drawn by Figure (kept alive while the text streams around them, so a
	 * slider keeps its place); ```mermaid blocks load the diagram renderer on first sight only, themed from the
	 * world's own colours.
	 */
	let { text, inline = false, class: klass = '' }: { text: string; inline?: boolean; class?: string } = $props();

	let box = $state<HTMLElement>();
	const html = $derived(render(text, inline));

	/** the figures drawn here, by source (and which copy of it), each in a host element moved into its slot */
	const figures = new Map<string, { host: HTMLElement; fig: ReturnType<typeof mount> }>();

	$effect(() => {
		void html;
		const el = box;
		if (!el) return;
		const seen = new Set<string>();
		const copies = new Map<string, number>();
		for (const slot of el.querySelectorAll<HTMLElement>('.figure[data-src]')) {
			const src = slot.dataset.src ?? '';
			const n = copies.get(src) ?? 0;
			copies.set(src, n + 1);
			const key = `${n}\u0000${src}`;
			seen.add(key);
			let f = figures.get(key);
			if (!f) {
				const host = document.createElement('div');
				f = { host, fig: untrack(() => mount(Figure, { target: host, props: { src } })) };
				figures.set(key, f);
			}
			slot.append(f.host);
		}
		for (const [key, f] of figures)
			if (!seen.has(key)) {
				void unmount(f.fig);
				figures.delete(key);
			}
	});
	$effect(() => () => {
		for (const f of figures.values()) void unmount(f.fig);
		figures.clear();
	});

	/** A CSS colour as mermaid can read it (hex or rgba), resolved where the diagram sits. */
	function colour(el: HTMLElement, css: string, g: CanvasRenderingContext2D): string {
		const probe = document.createElement('span');
		probe.style.color = css;
		probe.style.display = 'none';
		el.append(probe);
		const resolved = getComputedStyle(probe).color;
		probe.remove();
		g.clearRect(0, 0, 1, 1);
		g.fillStyle = resolved;
		g.fillRect(0, 0, 1, 1);
		const [r, gr, b, a] = g.getImageData(0, 0, 1, 1).data;
		return a === 255 ? `#${[r, gr, b].map((n) => n.toString(16).padStart(2, '0')).join('')}` : `rgba(${r}, ${gr}, ${b}, ${(a / 255).toFixed(3)})`;
	}

	$effect(() => {
		void html;
		const el = box;
		// the chosen accent, not the Cat tutor's rainbow: a diagram renders once per palette and accent
		const accent = theme.p.accent;
		const key = `${theme.p.name} ${accent}`;
		if (!el) return;
		const blocks = [...el.querySelectorAll<HTMLElement>('.mermaid[data-src]')].filter((b) => b.dataset.theme !== key);
		if (!blocks.length) return;
		let gone = false;
		void (async () => {
			// dynamic on purpose: mermaid is large and most messages never contain a diagram
			const { default: mermaid } = await import('mermaid');
			if (gone) return;
			const g = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
			if (!g) return;
			const c = (v: string) => colour(el, `var(${v})`, g);
			const ink = c('--dx-ink');
			const pane = c('--dx-pane-solid');
			const sunk = c('--dx-sunk');
			const line = c('--dx-line-3');
			const muted = c('--dx-ink-3');
			const edge = colour(el, accent, g);
			// Geist Mono, or the hand a surface asks for (the Cat tutor's whiteboard)
			const font = getComputedStyle(el).getPropertyValue('--md-diagram-font').trim() || 'Geist Mono Variable, Geist Mono, monospace';
			// the world's panes, hairlines and inks; the accent only on what is a node's edge
			mermaid.initialize({
				startOnLoad: false,
				theme: 'base',
				securityLevel: 'strict',
				fontFamily: font,
				flowchart: { curve: 'linear', padding: 10 },
				themeVariables: {
					// light ink means a dark ground (everywhere but the Cat tutor's whiteboard)
					darkMode: parseInt(ink.slice(1, 3), 16) > 128,
					background: 'transparent',
					fontFamily: font,
					fontSize: '12px',
					primaryColor: pane,
					primaryBorderColor: edge,
					primaryTextColor: ink,
					secondaryColor: sunk,
					secondaryBorderColor: line,
					secondaryTextColor: ink,
					tertiaryColor: sunk,
					tertiaryBorderColor: line,
					tertiaryTextColor: ink,
					mainBkg: pane,
					nodeBorder: edge,
					nodeTextColor: ink,
					lineColor: muted,
					textColor: ink,
					titleColor: ink,
					clusterBkg: sunk,
					clusterBorder: line,
					edgeLabelBackground: sunk,
					actorBkg: pane,
					actorBorder: edge,
					actorTextColor: ink,
					actorLineColor: line,
					signalColor: muted,
					signalTextColor: ink,
					labelBoxBkgColor: pane,
					labelBoxBorderColor: line,
					labelTextColor: ink,
					loopTextColor: ink,
					noteBkgColor: sunk,
					noteBorderColor: line,
					noteTextColor: ink,
					activationBkgColor: sunk,
					activationBorderColor: line,
					sequenceNumberColor: pane,
					stateBkg: pane,
					stateLabelColor: ink,
					transitionColor: muted,
					transitionLabelColor: ink,
					specialStateColor: muted
				}
			});
			for (const b of blocks) {
				if (gone) return;
				const src = b.dataset.src ?? '';
				try {
					const { svg } = await mermaid.render(`mm-${Math.random().toString(36).slice(2)}`, src);
					if (!gone) {
						b.innerHTML = svg;
						b.dataset.theme = key;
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
	/* code blocks, highlighted by highlight.js (markdown.ts): one quiet hue per kind of token; a pane that draws on
	 * a light ground (the cat's whiteboard) sets its own --md-code-* */
	.md :global(.hljs-keyword),
	.md :global(.hljs-selector-tag),
	.md :global(.hljs-doctag),
	.md :global(.hljs-section) {
		color: var(--md-code-keyword, oklch(0.76 0.13 330));
	}
	.md :global(.hljs-type),
	.md :global(.hljs-built_in),
	.md :global(.hljs-title.class_),
	.md :global(.hljs-selector-class),
	.md :global(.hljs-name) {
		color: var(--md-code-type, oklch(0.83 0.11 85));
	}
	.md :global(.hljs-title),
	.md :global(.hljs-title.function_) {
		color: var(--md-code-function, oklch(0.8 0.1 240));
	}
	.md :global(.hljs-string),
	.md :global(.hljs-char),
	.md :global(.hljs-regexp),
	.md :global(.hljs-addition) {
		color: var(--md-code-string, oklch(0.8 0.12 145));
	}
	.md :global(.hljs-number),
	.md :global(.hljs-literal),
	.md :global(.hljs-symbol),
	.md :global(.hljs-bullet) {
		color: var(--md-code-number, oklch(0.8 0.12 55));
	}
	.md :global(.hljs-meta),
	.md :global(.hljs-attr),
	.md :global(.hljs-attribute),
	.md :global(.hljs-property),
	.md :global(.hljs-variable),
	.md :global(.hljs-template-variable),
	.md :global(.hljs-selector-id) {
		color: var(--md-code-meta, oklch(0.8 0.08 200));
	}
	.md :global(.hljs-meta .hljs-string) {
		color: var(--md-code-string, oklch(0.8 0.12 145));
	}
	.md :global(.hljs-comment),
	.md :global(.hljs-quote) {
		color: var(--md-code-comment, var(--dx-ink-3));
		font-style: italic;
	}
	.md :global(.hljs-deletion) {
		color: var(--md-code-deletion, oklch(0.72 0.15 25));
	}
	.md :global(.hljs-emphasis) {
		font-style: italic;
	}
	.md :global(.hljs-strong) {
		font-weight: 650;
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
	/* mermaid in the dx look: softened corners, hairline edges */
	.md :global(.mermaid .node rect),
	.md :global(.mermaid .cluster rect),
	.md :global(.mermaid rect.actor),
	.md :global(.mermaid .note) {
		rx: var(--dx-r);
		ry: var(--dx-r);
	}
	.md :global(.mermaid .flowchart-link),
	.md :global(.mermaid .transition),
	.md :global(.mermaid .messageLine0),
	.md :global(.mermaid .messageLine1) {
		stroke-width: 1px !important;
	}
	.md :global(.figure-pending) {
		margin: 0 0 0.7em;
		padding: 10px;
		font-size: 12px;
		color: var(--dx-ink-3);
		border: 1px solid var(--dx-line);
	}
</style>
