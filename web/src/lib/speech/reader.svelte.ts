/**
 * Read it to me (a comfort setting): one message or lesson at a time read aloud from what is on screen, the word
 * being read lit with the CSS Custom Highlight API (`::highlight(cram-reading)`, so the page's own markup is never
 * touched). The words come from the rendered message: each word of its text, each formula as one word spoken the way
 * the Cat tutor says maths (speakable.ts `mathWords`), code blocks and pictures skipped. The voice is the Cat's
 * (voice.ts: Piper, else the browser's); without sound the words light up by a silent clock at a reading pace.
 */
import { mathWords } from './speakable.ts';
import { Voice } from './voice.ts';
import { layout, wordAt, type Layout, type Spoken } from './words.ts';

/** the silent clock: one word in this long, about a voice's own pace */
const WORD_MS = 330;
const HIGHLIGHT = 'cram-reading';
/** elements read as nothing */
const SKIP: Record<string, true> = { NAV: true, PRE: true, SVG: true, BUTTON: true, SCRIPT: true, STYLE: true, IMG: true, CANVAS: true, TEXTAREA: true, INPUT: true, SELECT: true, KBD: true };
const BLOCK = 'p, li, h1, h2, h3, h4, h5, h6, blockquote, td, th, dd, dt, figcaption, .katex-display';

/** Each word on screen as a range over the page, with what the voice says for it. */
function words(root: HTMLElement): { ranges: Range[]; spoken: Spoken[] } {
	const ranges: Range[] = [];
	const spoken: Spoken[] = [];
	let block: Element | null = null;
	const add = (r: Range, said: string, from: Node) => {
		const b = (from instanceof Element ? from : from.parentElement)?.closest(BLOCK) ?? null;
		if (spoken.length && b !== block) spoken[spoken.length - 1].end = true;
		block = b;
		ranges.push(r);
		spoken.push({ spoken: said });
	};
	const walk = (n: Node) => {
		if (n instanceof HTMLElement || n instanceof SVGElement) {
			if (Object.hasOwn(SKIP, n.tagName.toUpperCase()) || n.dataset?.readSkip !== undefined) return;
			if (n.classList.contains('katex')) {
				const tex = n.querySelector('annotation[encoding="application/x-tex"]')?.textContent ?? '';
				const r = document.createRange();
				r.selectNode(n);
				add(r, mathWords(tex), n);
				return;
			}
			for (const c of n.childNodes) walk(c);
		} else if (n.nodeType === Node.TEXT_NODE) {
			const text = n.textContent ?? '';
			for (const m of text.matchAll(/\S+/g)) {
				const r = document.createRange();
				r.setStart(n, m.index);
				r.setEnd(n, m.index + m[0].length);
				add(r, m[0], n);
			}
		}
	};
	walk(root);
	if (spoken.length) spoken[spoken.length - 1].end = true;
	return { ranges, spoken };
}

class Reader {
	/** what is being read (a message or lesson id), null when nothing is */
	id = $state<string | null>(null);
	paused = $state(false);
	/** the word being read, of the message's words */
	word = $state(-1);

	#voice = new Voice();
	#ranges: Range[] = [];
	#layout: Layout = { text: '', starts: [] };
	#clock: number | undefined;
	/** the silent clock is pacing (so it goes on after a pause) */
	#clockWanted = false;
	/** the clock ends the reading at the last word (not while a voice that reports no words still talks) */
	#clockEnds = true;
	#run = 0;

	/** Reads the words on screen under `root` aloud; another reading stops first. */
	read(id: string, root: HTMLElement) {
		this.stop();
		const run = ++this.#run;
		const w = words(root);
		this.#ranges = w.ranges;
		this.#layout = layout(w.spoken);
		this.id = id;
		this.#light(0);
		if (!this.#layout.text) return this.stop();
		const live = () => run === this.#run;
		this.#voice.speak(this.#layout.text, {
			at: (start) => {
				if (!live()) return;
				this.#stopClock();
				this.#light(wordAt(this.#layout.starts, start));
			},
			beat: () => {},
			source: () => {},
			silent: () => live() && this.#tick(true),
			unpaced: () => live() && this.#tick(false),
			done: () => live() && this.stop()
		});
	}

	pause() {
		if (this.id === null || this.paused) return;
		this.paused = true;
		this.#voice.pause();
		this.#stopClock();
	}

	resume() {
		if (this.id === null || !this.paused) return;
		this.paused = false;
		this.#voice.resume();
		if (this.#clockWanted) this.#tick(this.#clockEnds);
	}

	stop() {
		this.#run++;
		this.#voice.stop();
		this.#stopClock();
		this.#clockWanted = false;
		this.id = null;
		this.paused = false;
		this.word = -1;
		this.#ranges = [];
		if (typeof CSS !== 'undefined' && CSS.highlights) CSS.highlights.delete(HIGHLIGHT);
	}

	/** The silent clock from the word now: a word at a time; `ends` stops the reading at the last word. */
	#tick(ends: boolean) {
		this.#stopClock();
		this.#clockWanted = true;
		this.#clockEnds = ends;
		const last = this.#ranges.length - 1;
		this.#clock = window.setInterval(() => {
			if (this.word < last) this.#light(this.word + 1);
			else if (ends) this.stop();
			else this.#stopClock();
		}, WORD_MS);
	}

	#stopClock() {
		clearInterval(this.#clock);
		this.#clock = undefined;
	}

	/** Lights word `i` and keeps it in view. */
	#light(i: number) {
		if (i < 0 || i === this.word || i >= this.#ranges.length) return;
		this.word = i;
		const r = this.#ranges[i];
		if (typeof CSS !== 'undefined' && CSS.highlights) CSS.highlights.set(HIGHLIGHT, new Highlight(r));
		const box = r.getBoundingClientRect();
		if (box.bottom > innerHeight - 24 || box.top < 24) (r.startContainer instanceof Element ? r.startContainer : r.startContainer.parentElement)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
	}
}

export const reader = new Reader();
