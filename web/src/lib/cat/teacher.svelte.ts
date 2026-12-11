/**
 * The Cat tutor's voice and pace. `say` reads a message aloud with the Web Speech API (a little higher than the
 * voice's own pitch) and reveals its words on the whiteboard in step: each word the voice reaches (`boundary`
 * events) shows the words up to it and makes the cat hop. Where speech is missing (the desktop app's WebKitGTK),
 * muted, never starts, or speaks without reporting words, a steady clock reveals a word and hops at a time
 * instead. Each message is said once per page load; seeing it again shows it whole.
 */
import { speakable } from './speakable.ts';

const MUTE_KEY = 'cram.cat.muted';
/** the silent clock: one word in this long, about the voice's own pace */
const WORD_MS = 320;
/** how long a voice may take to start before the clock takes over */
const START_MS = 1500;
/** how long a speaking voice may go without reporting a word before the clock paces the board */
const BOUNDARY_MS = 900;
const PITCH = 1.35;

/** Messages already said in this page load. */
const said = new Set<string>();

function synth(): SpeechSynthesis | null {
	return typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined' ? speechSynthesis : null;
}

function loadMuted(): boolean {
	try {
		return localStorage.getItem(MUTE_KEY) === '1';
	} catch {
		return false;
	}
}

export class Teacher {
	/** words on the board so far, of `total` */
	shown = $state(Infinity);
	total = $state(0);
	/** the cat is talking (or, silent, writing) */
	talking = $state(false);
	/** one more per word: the cat hops on each */
	hops = $state(0);
	muted = $state(loadMuted());
	readonly canSpeak = synth() !== null;

	#utter: SpeechSynthesisUtterance | null = null;
	#timers: number[] = [];
	#clock: number | undefined;

	/** Whether `id` was said already: then it is shown whole. */
	saidAlready(id: string): boolean {
		return said.has(id);
	}

	/** Says a message of `total` words on the board: aloud when it can, else by the clock. */
	say(id: string, text: string, total: number) {
		this.stop();
		said.add(id);
		this.total = total;
		this.shown = 0;
		this.talking = true;
		const s = synth();
		const words = speakable(text);
		if (!s || this.muted || !words) {
			this.#tick();
			return;
		}
		const u = new SpeechSynthesisUtterance(words);
		u.pitch = PITCH;
		u.rate = 1;
		const voice = s.getVoices().find((v) => v.lang.startsWith(navigator.language.slice(0, 2))) ?? s.getVoices().find((v) => v.lang.startsWith('en'));
		if (voice) u.voice = voice;
		let started = false;
		let heard = false;
		u.onstart = () => {
			if (this.#utter !== u) return;
			started = true;
			// some voices (speech-dispatcher's among them) never report words: the clock paces the board meanwhile
			this.#timers.push(window.setTimeout(() => !heard && this.#utter === u && this.#tick(false), BOUNDARY_MS));
		};
		u.onboundary = (e) => {
			if (this.#utter !== u || e.name === 'sentence') return;
			heard = true;
			this.#stopClock();
			this.shown = Math.max(this.shown, Math.min(this.total, Math.ceil(((e.charIndex + (e.charLength || 1)) / words.length) * this.total)));
			this.hops++;
		};
		const done = () => {
			if (this.#utter !== u) return;
			this.#utter = null;
			this.#finish();
		};
		u.onend = done;
		u.onerror = done;
		this.#utter = u;
		// a voice that never starts (no speech service behind the API): write in silence instead
		this.#timers.push(
			window.setTimeout(() => {
				if (started || this.#utter !== u) return;
				this.#utter = null;
				s.cancel();
				this.#tick();
			}, START_MS)
		);
		s.cancel();
		s.speak(u);
	}

	/** Shows the rest at once and stops talking. */
	skip() {
		this.stop();
		this.shown = this.total;
	}

	setMuted(m: boolean) {
		this.muted = m;
		try {
			localStorage.setItem(MUTE_KEY, m ? '1' : '0');
		} catch {
			// not kept; fine for this visit
		}
		if (m && this.#utter) {
			// carry on writing by the clock from where the voice was
			this.#utter = null;
			synth()?.cancel();
			this.#tick();
		}
	}

	/** Stops the voice and the clock; what is on the board stays. */
	stop() {
		if (this.#utter) {
			this.#utter = null;
			synth()?.cancel();
		}
		for (const t of this.#timers) clearTimeout(t);
		this.#timers = [];
		this.#stopClock();
		this.talking = false;
	}

	/** The silent clock: a word and a hop at a time; `finish` ends the talk at the last word (not while a voice talks). */
	#tick(finish = true) {
		this.#stopClock();
		this.#clock = window.setInterval(() => {
			if (this.shown < this.total) {
				this.shown++;
				this.hops++;
			}
			if (this.shown >= this.total) {
				this.#stopClock();
				if (finish) this.#finish();
			}
		}, WORD_MS);
	}

	#stopClock() {
		clearInterval(this.#clock);
		this.#clock = undefined;
	}

	#finish() {
		for (const t of this.#timers) clearTimeout(t);
		this.#timers = [];
		this.#stopClock();
		this.shown = this.total;
		this.talking = false;
	}
}
