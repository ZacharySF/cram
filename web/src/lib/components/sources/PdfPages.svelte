<script lang="ts" module>
	type PdfJs = typeof import('pdfjs-dist');
	let lib: Promise<PdfJs> | undefined;
	/** pdf.js and its worker, loaded the first time a PDF is opened. */
	function pdfjs(): Promise<PdfJs> {
		lib ??= Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]).then(([m, worker]) => {
			m.GlobalWorkerOptions.workerSrc = worker.default;
			return m;
		});
		return lib;
	}
</script>

<script lang="ts">
	import type { PDFDocumentProxy, RenderTask, TextLayer } from 'pdfjs-dist';
	import { tick, untrack } from 'svelte';
	import { message } from '#lib/api/events.svelte.ts';
	import { findQuote, splitMarks } from './quote.ts';
	import type { Mark } from './view.ts';

	/**
	 * A PDF as a column of pages, drawn by pdf.js only while near the view (a textbook has hundreds), each with its
	 * text layer so the passages cards came from can be marked over the page in their unit's tone. Pages are drawn as
	 * dark paper (inverted, hues turned back) to sit in the dark panes; the marks stay true to their colour.
	 */
	let {
		url,
		marks,
		active,
		start = 1,
		page = $bindable(1),
		pages = $bindable(0),
		onmatch
	}: {
		url: string;
		marks: readonly Mark[];
		active: string | null;
		/** The page to open at. */
		start?: number;
		/** The page in view (out). */
		page?: number;
		/** How many pages there are, once open (out). */
		pages?: number;
		/** A mark's quote was looked for on a page: the page it was found on, or null when its page didn't have it. */
		onmatch: (key: string, page: number | null) => void;
	} = $props();

	const PAD = 28;
	const GAP = 16;

	let scroller = $state<HTMLDivElement>();
	let doc = $state.raw<PDFDocumentProxy | null>(null);
	let error = $state<string | null>(null);
	/** Page 1's size at scale 1: every page's until it is drawn. */
	let base = $state({ w: 612, h: 792 });
	/** Pages whose size differs from page 1's, at scale 1. */
	let sizes = $state<Record<number, { w: number; h: number }>>({});
	let width = $state(0);
	const scale = $derived(width > 0 ? Math.min(width - 2 * PAD, 900) / base.w : 1);

	type Drawn = { task: RenderTask; text: TextLayer; items?: string[]; divs?: HTMLElement[]; marked: number[] };
	/** Pages drawn now; a fresh draw replaces its entry, so an older one knows to stop. */
	const drawn = new Map<number, Drawn>();
	/** Pages near the view. */
	const near = new Set<number>();
	/** Where page-less quotes turned up. */
	const foundOn = new Map<string, number>();
	/** A card to bring into view once its page is drawn. */
	let pending: string | null = null;

	$effect(() => {
		const from = url;
		let gone = false;
		let task: ReturnType<PdfJs['getDocument']> | undefined;
		doc = null;
		pages = 0;
		error = null;
		sizes = {};
		foundOn.clear();
		void (async () => {
			const lib = await pdfjs();
			task = lib.getDocument({ url: from });
			const d = await task.promise;
			if (gone) return;
			const first = (await d.getPage(1)).getViewport({ scale: 1 });
			base = { w: first.width, h: first.height };
			doc = d;
			pages = d.numPages;
		})().catch((e) => {
			if (!gone) error = message(e);
		});
		return () => {
			gone = true;
			for (const n of [...drawn.keys()]) undraw(n);
			near.clear();
			void task?.destroy();
		};
	});

	function slot(n: number): HTMLElement | null {
		return scroller?.querySelector<HTMLElement>(`[data-page="${n}"]`) ?? null;
	}

	function undraw(n: number) {
		const d = drawn.get(n);
		if (!d) return;
		drawn.delete(n);
		d.task.cancel();
		d.text.cancel();
		slot(n)?.replaceChildren();
	}

	async function draw(n: number) {
		const d = doc;
		const el = slot(n);
		if (!d || !el) return;
		undraw(n);
		const lib = await pdfjs();
		const pg = await d.getPage(n);
		if (doc !== d || !near.has(n) || drawn.has(n)) return;
		const natural = pg.getViewport({ scale: 1 });
		if (Math.abs(natural.width - base.w) > 0.5 || Math.abs(natural.height - base.h) > 0.5) sizes[n] = { w: natural.width, h: natural.height };
		const viewport = pg.getViewport({ scale });
		const dpr = window.devicePixelRatio || 1;
		const canvas = document.createElement('canvas');
		canvas.width = Math.floor(viewport.width * dpr);
		canvas.height = Math.floor(viewport.height * dpr);
		const layer = document.createElement('div');
		layer.className = 'textLayer';
		layer.style.setProperty('--total-scale-factor', String(scale));
		layer.style.setProperty('--scale-factor', String(scale));
		el.replaceChildren(canvas, layer);
		const job: Drawn = {
			task: pg.render({ canvas, viewport, transform: dpr === 1 ? undefined : [dpr, 0, 0, dpr, 0, 0] }),
			text: new lib.TextLayer({ textContentSource: pg.streamTextContent(), container: layer, viewport }),
			marked: []
		};
		drawn.set(n, job);
		try {
			await Promise.all([job.task.promise, job.text.render()]);
		} catch {
			// cancelled by a newer draw or by leaving the view; a page that fails to draw stays blank
			return;
		}
		if (drawn.get(n) !== job) return;
		job.items = job.text.textContentItemsStr;
		job.divs = job.text.textDivs;
		paint(n, job);
	}

	/** Marks this page's passages in its text layer (plain text first, so a repaint starts clean). */
	function paint(n: number, job: Drawn) {
		const { items, divs } = job;
		if (!items || !divs) return;
		for (const i of job.marked) divs[i].textContent = items[i];
		const ranges = new Map<number, { start: number; end: number; key: string }[]>();
		const tones = new Map<string, string>();
		for (const m of marks) {
			const elsewhere = foundOn.get(m.key);
			if (m.page !== null ? m.page !== n : elsewhere !== undefined && elsewhere !== n) continue;
			const spans = findQuote(items, m.quote);
			if (m.page !== null || spans) onmatch(m.key, spans ? n : null);
			if (!spans) continue;
			if (m.page === null) foundOn.set(m.key, n);
			tones.set(m.key, m.tone);
			for (const s of spans) ranges.set(s.item, [...(ranges.get(s.item) ?? []), { start: s.start, end: s.end, key: m.key }]);
		}
		for (const [i, marked] of ranges) {
			divs[i].replaceChildren(
				...splitMarks(items[i], marked).map((p) => {
					if (!p.keys.length) return document.createTextNode(p.text);
					const mark = document.createElement('mark');
					mark.textContent = p.text;
					mark.dataset.keys = p.keys.join(' ');
					mark.style.setProperty('--tone', tones.get(p.keys[0]) ?? 'var(--dx-accent)');
					mark.classList.toggle('on', !!active && p.keys.includes(active));
					return mark;
				})
			);
		}
		job.marked = [...ranges.keys()];
		if (pending && reveal(pending)) pending = null;
	}

	function reveal(key: string): boolean {
		const el = scroller?.querySelector(`mark[data-keys~="${CSS.escape(key)}"]`);
		el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
		return !!el;
	}

	/** Brings a page to the top of the view. */
	export function scrollToPage(n: number) {
		slot(Math.min(Math.max(n, 1), pages))?.scrollIntoView({ block: 'start' });
	}

	/** Brings a card's passage into view, going to its page first when it isn't drawn yet. */
	export function scrollToMark(key: string, onPage: number | null) {
		if (reveal(key)) return;
		pending = key;
		const n = onPage ?? foundOn.get(key);
		if (n) scrollToPage(n);
	}

	// draw what comes near the view, let go of what leaves it
	$effect(() => {
		const root = scroller;
		if (!root || !doc || !pages) return;
		const io = new IntersectionObserver(
			(entries) => {
				for (const e of entries) {
					const n = Number((e.target as HTMLElement).dataset.page);
					if (e.isIntersecting) {
						near.add(n);
						if (!drawn.has(n)) void draw(n);
					} else {
						near.delete(n);
						undraw(n);
					}
				}
			},
			{ root, rootMargin: '1200px 0px' }
		);
		for (const el of root.querySelectorAll('[data-page]')) io.observe(el);
		untrack(() => {
			if (start > 1) scrollToPage(start);
		});
		return () => io.disconnect();
	});

	// a new width redraws what is drawn
	$effect(() => {
		void scale;
		untrack(() => {
			for (const n of [...drawn.keys()]) void draw(n);
		});
	});

	// a new width keeps the page that was in view in view
	let lastWidth = 0;
	$effect(() => {
		const w = width;
		untrack(() => {
			const was = lastWidth;
			lastWidth = w;
			if (!was || was === w || !doc) return;
			const keep = page;
			void tick().then(() => scrollToPage(keep));
		});
	});

	// the cards changed: mark again
	$effect(() => {
		void marks;
		untrack(() => {
			for (const [n, job] of drawn) paint(n, job);
		});
	});

	$effect(() => {
		const key = active;
		for (const el of scroller?.querySelectorAll<HTMLElement>('mark[data-keys]') ?? []) el.classList.toggle('on', !!key && (el.dataset.keys ?? '').split(' ').includes(key));
	});

	/** The page under the top third of the view. */
	function track() {
		const root = scroller;
		if (!root || !pages) return;
		const line = root.scrollTop + root.clientHeight / 3;
		let lo = 1;
		let hi = pages;
		while (lo < hi) {
			const mid = (lo + hi) >> 1;
			const el = slot(mid);
			if (el && el.offsetTop + el.offsetHeight + GAP / 2 < line) lo = mid + 1;
			else hi = mid;
		}
		if (page !== lo) page = lo;
	}
</script>

<div class="scroll" bind:this={scroller} bind:clientWidth={width} onscroll={track}>
	{#if error}
		<p class="dx-error" role="alert"><span>This PDF didn’t open: {error}</span></p>
	{:else if !doc}
		<p class="dx-hint wait">Opening…</p>
	{:else}
		{#each { length: pages }, i (i)}
			{@const size = sizes[i + 1] ?? base}
			<div class="pg" data-page={i + 1} style:inline-size="{size.w * scale}px" style:block-size="{size.h * scale}px" aria-label="Page {i + 1}"></div>
		{/each}
	{/if}
</div>

<style>
	.scroll {
		position: relative;
		overflow: auto;
		/* the page in view is kept by hand when the width changes */
		overflow-anchor: none;
		display: grid;
		justify-content: center;
		align-content: start;
		gap: 16px;
		padding: 28px;
		background: var(--dx-sunk);
	}
	.wait {
		padding: 20px;
	}
	.pg {
		position: relative;
		background: oklch(0.16 0.01 255);
		border: 1px solid var(--dx-line);
		box-shadow: 0 18px 40px -18px oklch(0 0 0 / 0.7);
		overflow: hidden;
	}
	.pg :global(canvas) {
		position: absolute;
		inset: 0;
		inline-size: 100%;
		block-size: 100%;
		/* dark paper: the page inverted, its hues turned back */
		filter: invert(0.88) hue-rotate(180deg);
	}
	/* pdf.js's text layer, the parts it needs: transparent runs placed over the drawn text */
	.pg :global(.textLayer) {
		position: absolute;
		inset: 0;
		overflow: clip;
		line-height: 1;
		text-align: initial;
		transform-origin: 0 0;
		z-index: 0;
		--min-font-size: 1;
		--text-scale-factor: calc(var(--total-scale-factor) * var(--min-font-size));
		--min-font-size-inv: calc(1 / var(--min-font-size));
	}
	.pg :global(.textLayer :is(span, br)) {
		color: transparent;
		position: absolute;
		white-space: pre;
		cursor: text;
		transform-origin: 0% 0%;
	}
	.pg :global(.textLayer > :not(.markedContent)),
	.pg :global(.textLayer .markedContent span:not(.markedContent)) {
		z-index: 1;
		--font-height: 0;
		font-size: calc(var(--text-scale-factor) * var(--font-height));
		--scale-x: 1;
		--rotate: 0deg;
		transform: rotate(var(--rotate)) scaleX(var(--scale-x)) scale(var(--min-font-size-inv));
	}
	.pg :global(.textLayer .markedContent) {
		display: contents;
	}
	.pg :global(.textLayer ::selection) {
		background: color-mix(in oklch, var(--dx-accent) 40%, transparent);
		color: transparent;
	}
	.pg :global(.textLayer .endOfContent) {
		display: block;
		position: absolute;
		inset: 100% 0 0;
		z-index: 0;
		user-select: none;
	}
	.pg :global(.textLayer mark) {
		color: transparent;
		background: color-mix(in oklch, var(--tone) 24%, transparent);
		box-shadow: inset 0 -2px 0 color-mix(in oklch, var(--tone) 60%, transparent);
		scroll-margin: 80px;
	}
	.pg :global(.textLayer mark.on) {
		background: color-mix(in oklch, var(--tone) 42%, transparent);
		box-shadow: inset 0 -2px 0 var(--tone);
	}
	@media (max-width: 600px) {
		.scroll {
			padding: 12px;
		}
	}
</style>
