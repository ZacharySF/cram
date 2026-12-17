/**
 * The Cat tutor's voice and pace. `say` reads a message out in one of three ways, the learner's choice on the stage:
 * - **Voice** (the default): the voice Read it to me uses too (speech/voice.ts): Piper's real voice from the server
 *   (`/api/tts`); the cat hops when the voice's loudness rises after a dip, and the board writes as far as it has
 *   read. Without Piper it is the browser's own voice (Web Speech, which reports words as it reaches them), and
 *   without that the silent clock.
 * - **Meows**: cat chatter synthesized syllable by syllable (meow.ts), scheduled a moment ahead on Web Audio. Each
 *   word's first syllable writes the board up to that word and makes the cat hop.
 * - **Off**: the silent clock, a word and a hop at a time.
 * Where sound can't start (no Web Audio, audio blocked), the clock takes over. Each message is said once per page
 * load; seeing it again shows it whole.
 */
import { mew, syllables, timeline } from './meow.ts';
import { speakable } from '#lib/speech/speakable.ts';
import { audio, PACE_MS, running, STALL_MS, Voice, VOLUME, type VoiceHooks, type VoiceSource } from '#lib/speech/voice.ts';

export type Mode = 'meows' | 'voice' | 'off';

export const MODES: readonly { value: Mode; label: string }[] = [
	{ value: 'meows', label: 'Meows' },
	{ value: 'voice', label: 'Voice' },
	{ value: 'off', label: 'Off' }
];

const MODE_KEY = 'cram.cat.voice';
/** the silent clock: one word in this long, about a voice's own pace */
const WORD_MS = 320;
/** the browser voice, a little higher than its own */
const PITCH = 1.35;
/** meows are scheduled this far ahead of the clock that writes the board, seconds */
const AHEAD = 0.25;

/** Messages already said in this page load. */
const said = new Set<string>();

function loadMode(): Mode {
	try {
		const m = localStorage.getItem(MODE_KEY);
		return m === 'meows' || m === 'off' ? m : 'voice';
	} catch {
		return 'voice';
	}
}

export class Teacher {
	/** words on the board so far, of `total` */
	shown = $state(Infinity);
	total = $state(0);
	/** the cat is talking (or, silent, writing) */
	talking = $state(false);
	/** one more per word (or, in Piper's voice, per beat of loudness): the cat hops on each */
	hops = $state(0);
	mode = $state<Mode>(loadMode());
	/** Voice mode's voice for the latest message, once known */
	voice = $state<VoiceSource | null>(null);

	/** bumped by every `say` and `stop`: async steps of an older one see it and give up */
	#run = 0;
	/** Voice mode's voice (speech/voice.ts) */
	#voice = new Voice(PITCH);
	/** the meows of the current message, cut off by `stop` */
	#out: GainNode | null = null;
	#clock: number | undefined;

	/** Whether `id` was said already: then it is shown whole. */
	saidAlready(id: string): boolean {
		return said.has(id);
	}

	/** Says a message of `total` words on the board, the way `mode` asks, else by the clock. */
	say(id: string, text: string, total: number) {
		this.stop();
		const run = this.#run;
		said.add(id);
		this.total = total;
		this.shown = 0;
		this.talking = true;
		const words = speakable(text);
		if (!words || this.mode === 'off') this.#tick();
		else if (this.mode === 'meows') void this.#meow(run, words);
		else this.#speak(run, words);
	}

	/** Shows the rest at once and stops talking. */
	skip() {
		this.stop();
		this.shown = this.total;
	}

	/** Keeps the choice; a sound already playing stops and the board goes on by the clock from where it was. */
	setMode(m: Mode) {
		this.mode = m;
		try {
			localStorage.setItem(MODE_KEY, m);
		} catch {
			// not kept; fine for this visit
		}
		// a click is the gesture a browser wants before it plays anything
		if (m !== 'off') void audio()?.resume().catch(() => undefined);
		if (!this.talking) return;
		const shown = this.shown;
		this.stop();
		this.talking = true;
		this.shown = shown;
		this.#tick();
	}

	/** Stops the sound and the clock; what is on the board stays. */
	stop() {
		this.#run++;
		this.#voice.stop();
		this.#out?.disconnect();
		this.#out = null;
		this.#stopClock();
		this.talking = false;
	}

	/** Meows: the syllables scheduled `AHEAD` of the pacer, which writes and hops on each word as its first one sounds. */
	async #meow(run: number, words: string) {
		const ctx = audio();
		const syls = syllables(words);
		if (!ctx || !syls.length || !(await running(ctx))) {
			if (run === this.#run) this.#tick();
			return;
		}
		if (run !== this.#run) return;
		const { at, end } = timeline(syls);
		const out = ctx.createGain();
		out.gain.value = VOLUME;
		out.connect(ctx.destination);
		this.#out = out;
		const t0 = ctx.currentTime + 0.05;
		const count = syls[syls.length - 1].word + 1;
		let queued = 0;
		let heard = 0;
		let lastNow = -1;
		let frozen = 0;
		const pace = () => {
			const now = ctx.currentTime;
			// the audio clock stopped (the browser suspended the sound): the board goes on by the silent clock
			if (now === lastNow && ++frozen * PACE_MS > STALL_MS) return this.#fallBack(run);
			if (now !== lastNow) frozen = 0;
			lastNow = now;
			for (; queued < syls.length && t0 + at[queued] < now + AHEAD; queued++) mew(ctx, out, t0 + at[queued], syls[queued]);
			for (; heard < syls.length && t0 + at[heard] <= now; heard++) {
				if (!syls[heard].first) continue;
				this.shown = Math.max(this.shown, Math.min(this.total, Math.ceil(((syls[heard].word + 1) / count) * this.total)));
				this.hops++;
			}
			if (now >= t0 + end) this.#finish();
		};
		pace();
		this.#clock = window.setInterval(pace, PACE_MS);
	}

	/**
	 * Voice mode (speech/voice.ts): Piper's voice, else the browser's, the board writing as far as the voice has
	 * reached and the cat hopping on each beat; without sound, the silent clock from where the board is.
	 */
	#speak(run: number, words: string) {
		const length = words.length || 1;
		const hooks: VoiceHooks = {
			at: (_start, end) => {
				if (run !== this.#run) return;
				// a voice reporting words paces the board itself
				this.#stopClock();
				this.shown = Math.max(this.shown, Math.min(this.total, Math.ceil((end / length) * this.total)));
			},
			beat: () => run === this.#run && this.hops++,
			source: (s) => run === this.#run && (this.voice = s),
			silent: () => run === this.#run && this.#fallBack(run),
			unpaced: () => run === this.#run && this.#tick(false),
			done: () => run === this.#run && this.#finish()
		};
		this.#voice.speak(words, hooks);
	}

	/** Sound gave out mid-message: it stops, and the board goes on by the silent clock from where it is. */
	#fallBack(run: number) {
		if (run !== this.#run) return;
		const shown = this.shown;
		this.stop();
		this.talking = true;
		this.shown = shown;
		this.#tick();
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
		this.#stopClock();
		this.#out?.disconnect();
		this.#out = null;
		this.shown = this.total;
		this.talking = false;
	}
}
