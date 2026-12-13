<script lang="ts">
	import { tick, untrack } from 'svelte';
	import '@fontsource/patrick-hand';
	import Markdown from '#lib/components/Markdown.svelte';

	/**
	 * What the cat has written on the whiteboard: the tutor's last few messages in marker handwriting, Markdown and
	 * KaTeX as anywhere else. The newest is written a word (or a formula) at a time as the cat says it: `shown` of
	 * its words are on the board, and `onwords` reports how many it has once it is laid out. Older ones are written
	 * whole and scroll up off the board as the newest grows.
	 */
	let {
		items,
		shown,
		thinking = false,
		onwords
	}: { items: { id: string; text: string }[]; shown: number; thinking?: boolean; onwords: (id: string, total: number) => void } = $props();

	let board = $state<HTMLElement>();
	let units: HTMLElement[] = [];
	let lit = 0;
	const current = $derived(items.at(-1));
	/** the newest message as it is now: a new one, or new words in it, lays the board out again */
	const fresh = $derived(current ? `${current.id}\u0000${current.text}` : '');

	/** Wraps every word of the newest message (and every formula, diagram or picture whole) to be written one by one. */
	function wrap(root: HTMLElement): HTMLElement[] {
		const out: HTMLElement[] = [];
		const visit = (n: Node) => {
			if (n.nodeType === Node.TEXT_NODE) {
				const t = n.textContent ?? '';
				if (!t.trim()) return;
				const frag = document.createDocumentFragment();
				for (const part of t.split(/(\s+)/)) {
					if (!part) continue;
					if (!part.trim()) {
						frag.append(part);
						continue;
					}
					const w = document.createElement('span');
					w.className = 'cw';
					w.textContent = part;
					frag.append(w);
					out.push(w);
				}
				n.parentNode?.replaceChild(frag, n);
				return;
			}
			if (!(n instanceof HTMLElement || n instanceof SVGElement)) return;
			if (n.matches('.katex-display, .katex, .mermaid, .figure, .figure-pending, pre, img, svg, hr')) {
				n.classList.add('cw');
				out.push(n as HTMLElement);
				return;
			}
			for (const c of [...n.childNodes]) visit(c);
		};
		for (const c of [...root.childNodes]) visit(c);
		return out;
	}

	/** Lights the words up to `n`, keeping the pen in view. */
	function write(n: number) {
		const el = board;
		n = Math.min(n, units.length);
		if (!el || n <= lit) return;
		for (let i = lit; i < n; i++) units[i].classList.add('on');
		lit = n;
		const r = units[n - 1].getBoundingClientRect();
		const b = el.getBoundingClientRect();
		if (r.bottom > b.bottom - 8 || r.top < b.top) el.scrollTo({ top: el.scrollTop + r.bottom - b.bottom + b.height * 0.25, behavior: 'smooth' });
	}

	// a new message on the board: lay it out, count its words, write what is due already
	$effect(() => {
		void fresh;
		const c = untrack(() => current);
		const el = board;
		if (!c || !el) return;
		void tick().then(() => {
			const box = el.querySelector<HTMLElement>(`[data-say="${CSS.escape(c.id)}"] .ink`);
			if (!box) return;
			units = wrap(box);
			lit = 0;
			onwords(c.id, units.length);
			write(untrack(() => shown));
		});
	});

	// write up to `shown`
	$effect(() => write(shown));
</script>

<div class="board" bind:this={board} aria-live="polite">
	{#each items as it (it.id)}
		<div class="say" class:done={it.id !== current?.id} data-say={it.id}>
			{#key it.text}<div class="ink"><Markdown text={it.text} /></div>{/key}
		</div>
	{/each}
	{#if thinking}<p class="thinking" aria-label="The cat is thinking">hmm<span>.</span><span>.</span><span>.</span></p>{/if}
</div>

<style>
	.board {
		/* marker on a whiteboard: blue-black for words, a red marker for what stands out */
		--dx-ink: oklch(0.3 0.08 262);
		--dx-ink-2: oklch(0.36 0.07 262);
		--dx-ink-3: oklch(0.48 0.05 262);
		--dx-accent-ink: oklch(0.5 0.17 255);
		--dx-sunk: oklch(0.96 0.005 262 / 0.6);
		--dx-line: oklch(0.3 0.08 262 / 0.25);
		--dx-line-2: oklch(0.3 0.08 262 / 0.35);
		--dx-line-3: oklch(0.3 0.08 262 / 0.5);
		--dx-pane-solid: oklch(0.985 0.004 262);
		/* code in marker colours: red keywords, green strings, blue names */
		--md-code-keyword: oklch(0.5 0.19 27);
		--md-code-type: oklch(0.5 0.13 60);
		--md-code-function: oklch(0.48 0.15 255);
		--md-code-string: oklch(0.5 0.14 150);
		--md-code-number: oklch(0.52 0.15 45);
		--md-code-meta: oklch(0.48 0.1 210);
		--md-code-deletion: oklch(0.5 0.19 27);
		/* diagrams in the cat's hand */
		--md-diagram-font: 'Patrick Hand', 'Comic Sans MS', cursive;
		block-size: 100%;
		overflow-y: auto;
		overflow-x: hidden;
		scrollbar-width: none;
		padding: 0.2em 0.5em 1em;
		font-family: 'Patrick Hand', 'Comic Sans MS', cursive;
		line-height: 1.25;
		color: var(--dx-ink);
		/* older lines fade into the frame as they scroll off */
		mask-image: linear-gradient(to bottom, transparent, #000 1.2em);
	}
	.say + .say {
		margin-block-start: 0.8em;
	}
	.say.done {
		opacity: 0.55;
	}
	.board :global(.md) {
		font-family: inherit;
		font-size: inherit;
		line-height: inherit;
		color: var(--dx-ink);
	}
	.board :global(strong),
	.board :global(h1),
	.board :global(h2),
	.board :global(h3) {
		font-family: inherit;
		color: oklch(0.5 0.18 27);
	}
	.board :global(code) {
		font-family: inherit;
		background: none;
		border: 0;
	}
	.board :global(.katex) {
		font-size: 0.95em;
	}
	/* figures in marker colours: red, green and blue markers, the rainbow's own accent for fills */
	.board :global(.fig) {
		--fig-a1: oklch(0.52 0.19 27);
		--fig-a2: oklch(0.5 0.14 150);
		--fig-a3: oklch(0.48 0.15 255);
		--fig-accent-ink: var(--dx-accent-ink);
		--fig-bg: transparent;
		border-color: transparent;
		padding-inline: 0;
		/* a figure the board can show whole, beside the cat */
		max-inline-size: min(100%, 400px);
	}
	.board :global(.fig .axes text) {
		font-family: inherit;
		font-size: 13px;
	}
	.board :global(.fig .label) {
		text-shadow: none;
	}
	/* the pen: each word drawn in from the left as the cat reaches it */
	.board :global(.cw) {
		clip-path: inset(0 100% 0 0);
		opacity: 0;
		transition:
			clip-path 260ms steps(5, end),
			opacity 80ms linear;
	}
	.board :global(span.cw) {
		display: inline-block;
	}
	.board :global(.cw.on),
	.done :global(.cw) {
		clip-path: inset(0 0 0 0);
		opacity: 1;
	}
	.thinking {
		margin: 0.4em 0 0;
		color: var(--dx-ink-3);
	}
	.thinking span {
		animation: dot 1.2s steps(2, jump-none) infinite;
	}
	.thinking span:nth-child(2) {
		animation-delay: 0.2s;
	}
	.thinking span:nth-child(3) {
		animation-delay: 0.4s;
	}
	@keyframes dot {
		50% {
			opacity: 0.2;
		}
	}
	:global([data-motion='reduce']) .board :global(.cw),
	:global([data-motion='reduce']) .thinking span {
		transition: none;
		animation: none;
	}
	@media (prefers-reduced-motion: reduce) {
		.board :global(.cw),
		.thinking span {
			transition: none;
			animation: none;
		}
	}
</style>
