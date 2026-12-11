/**
 * The Cat tutor's voice and pace. `say` reads a message out in one of three ways, the learner's choice on the stage:
 * - **Voice** (the default): Piper's real voice from the server (`/api/tts`), played a touch fast; the cat hops when
 *   the voice's loudness rises after a dip, and the board writes across the clip's length. Without Piper it is the
 *   browser's own voice (Web Speech, which reports words as it reaches them), and without that the silent clock.
 * - **Meows**: cat chatter synthesized syllable by syllable (meow.ts), scheduled a moment ahead on Web Audio. Each
 *   word's first syllable writes the board up to that word and makes the cat hop.
 * - **Off**: the silent clock, a word and a hop at a time.
 * Where sound can't start (no Web Audio, audio blocked), the clock takes over. Each message is said once per page
 * load; seeing it again shows it whole.
 */
import { api } from '#lib/api/client.ts';
import { mew, syllables, timeline } from './meow.ts';
import { sentences, speakable } from './speakable.ts';

export type Mode = 'meows' | 'voice' | 'off';
/** which voice Voice mode is using: Piper on the server, the browser's, or none (writing in silence) */
export type VoiceSource = 'Piper' | 'browser' | 'none';

export const MODES: readonly { value: Mode; label: string }[] = [
	{ value: 'meows', label: 'Meows' },
	{ value: 'voice', label: 'Voice' },
	{ value: 'off', label: 'Off' }
];

const MODE_KEY = 'cram.cat.voice';
/** the silent clock: one word in this long, about a voice's own pace */
const WORD_MS = 320;
/** how long sound may take to start before the clock takes over */
const START_MS = 1500;
/** how long a speaking browser voice may go without reporting a word before the clock paces the board */
const BOUNDARY_MS = 900;
/** the browser voice, a little higher than its own */
const PITCH = 1.35;
/** Piper's clip, played this much faster (and so a touch higher) */
const RATE = 1.08;
/** meows and Piper, under everything else on the page */
const VOLUME = 0.32;
/** meows are scheduled this far ahead of the clock that writes the board, seconds */
const AHEAD = 0.25;
/** how often the pacer looks at the audio clock (and Piper's loudness) */
const PACE_MS = 30;
/** Piper's loudness: a hop when it climbs over the line after falling below half of it, at most this often */
const HOP_GAP = 0.2;
/** the audio clock standing still this long means the browser suspended the sound: the silent clock takes over */
const STALL_MS = 1500;
/** how long the cat waits for Piper's next sentence before writing the rest in silence */
const CLIP_WAIT_MS = 8000;

/** Messages already said in this page load. */
const said = new Set<string>();

function synth(): SpeechSynthesis | null {
	return typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined' ? speechSynthesis : null;
}

let shared: AudioContext | null | undefined;
/** The page's one AudioContext, made on first use; null without Web Audio. */
function audio(): AudioContext | null {
	if (shared === undefined) {
		try {
			shared = typeof AudioContext === 'undefined' ? null : new AudioContext();
		} catch {
			shared = null;
		}
	}
	return shared;
}

/** The context running, or false if the browser holds it suspended (no gesture yet) for longer than START_MS. */
async function running(ctx: AudioContext): Promise<boolean> {
	if (ctx.state !== 'running') {
		const late = Promise.withResolvers<void>();
		const timer = setTimeout(late.resolve, START_MS);
		await Promise.race([ctx.resume().catch(() => undefined), late.promise]);
		clearTimeout(timer);
	}
	return ctx.state === 'running';
}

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
	#utter: SpeechSynthesisUtterance | null = null;
	/** the sound of the current message (meows or Piper), cut off by `stop` */
	#out: GainNode | null = null;
	#source: AudioBufferSourceNode | null = null;
	#timers: number[] = [];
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
		else void this.#piper(run, words);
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
		if (this.#utter) {
			this.#utter = null;
			synth()?.cancel();
		}
		try {
			this.#source?.stop();
		} catch {
			// not started yet
		}
		this.#source = null;
		this.#out?.disconnect();
		this.#out = null;
		for (const t of this.#timers) clearTimeout(t);
		this.#timers = [];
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
	 * Piper's voice from the server, a sentence at a time: the first sentence plays as soon as it is ready while the
	 * next ones are made, so a long message never leaves the board blank. A sentence that fails or keeps the cat
	 * waiting hands the rest to the silent clock; a server without Piper, to the browser's voice.
	 */
	async #piper(run: number, words: string) {
		const ctx = audio();
		const parts = sentences(words);
		if (!ctx || !parts.length) return this.#speech(words);
		const counts = parts.map((p) => p.split(/\s+/).filter(Boolean).length);
		const all = counts.reduce((a, b) => a + b, 0) || 1;
		const clips: Promise<AudioBuffer>[] = [];
		const want = (i: number) =>
			(clips[i] ??= api
				.tts({ text: parts[i] })
				.then((r) => r.arrayBuffer())
				.then((b) => ctx.decodeAudioData(b)));
		const within = <T>(p: Promise<T>) => {
			const late = Promise.withResolvers<never>();
			this.#timers.push(window.setTimeout(() => late.reject(new Error('slow')), CLIP_WAIT_MS));
			return Promise.race([p, late.promise]);
		};
		want(0);
		if (parts.length > 1) want(1);
		let first: AudioBuffer;
		try {
			first = await within(want(0));
		} catch {
			if (run === this.#run) this.#speech(words);
			return;
		}
		if (run !== this.#run) return;
		if (!(await running(ctx))) {
			if (run === this.#run) this.#tick();
			return;
		}
		if (run !== this.#run) return;
		this.voice = 'Piper';
		const ear = ctx.createAnalyser();
		ear.fftSize = 1024;
		const out = ctx.createGain();
		out.gain.value = VOLUME;
		ear.connect(out).connect(ctx.destination);
		this.#out = out;
		let before = 0;
		for (let i = 0; i < parts.length; i++) {
			let clip: AudioBuffer;
			try {
				clip = i === 0 ? first : await within(want(i));
			} catch {
				if (run === this.#run) this.#fallBack(run);
				return;
			}
			if (run !== this.#run) return;
			if (i + 2 < parts.length) want(i + 2);
			await this.#play(run, ctx, ear, clip, before / all, counts[i] / all);
			if (run !== this.#run) return;
			before += counts[i];
		}
		this.#finish();
	}

	/** Plays one of Piper's clips: the board writes across its share of the message, the cat hops on each rise. */
	#play(run: number, ctx: AudioContext, ear: AnalyserNode, clip: AudioBuffer, from: number, share: number): Promise<void> {
		const { promise, resolve: done } = Promise.withResolvers<void>();
		const src = ctx.createBufferSource();
		src.buffer = clip;
		src.playbackRate.value = RATE;
		src.connect(ear);
		this.#source = src;
		const length = clip.duration / RATE;
		const t0 = ctx.currentTime + 0.03;
		const samples = new Float32Array(ear.fftSize);
		let loudest = 0;
		let armed = true;
		let last = -1;
		let lastNow = -1;
		let frozen = 0;
		src.onended = () => {
			this.#stopClock();
			done();
		};
		src.start(t0);
		this.#stopClock();
		this.#clock = window.setInterval(() => {
			if (run !== this.#run) return;
			const now = ctx.currentTime;
			if (now === lastNow && ++frozen * PACE_MS > STALL_MS) {
				this.#fallBack(run);
				return done();
			}
			if (now !== lastNow) frozen = 0;
			lastNow = now;
			if (now < t0) return;
			const f = Math.min(1, (now - t0) / length);
			this.shown = Math.max(this.shown, Math.min(this.total, Math.ceil((from + f * share) * this.total)));
			ear.getFloatTimeDomainData(samples);
			let sum = 0;
			for (const v of samples) sum += v * v;
			const level = Math.sqrt(sum / samples.length);
			loudest = Math.max(loudest * 0.995, level);
			const line = Math.max(0.015, loudest * 0.45);
			if (armed && level > line && now - last > HOP_GAP) {
				this.hops++;
				armed = false;
				last = now;
			} else if (level < line * 0.5) armed = true;
		}, PACE_MS);
		return promise;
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

	/**
	 * The browser's voice (Web Speech): each word it reaches (`boundary` events) shows the words up to it and makes the
	 * cat hop. Without one (the desktop app's WebKitGTK), or when it never starts, the silent clock.
	 */
	#speech(words: string) {
		const s = synth();
		if (!s) {
			this.voice = 'none';
			this.#tick();
			return;
		}
		this.voice = 'browser';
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
		// a voice that fails before it starts (no speech service behind the API) writes in silence instead
		u.onerror = () => {
			if (started || this.#utter !== u) return done();
			this.#utter = null;
			this.voice = 'none';
			this.#tick();
		};
		this.#utter = u;
		// a voice that never starts (no speech service behind the API): write in silence instead
		this.#timers.push(
			window.setTimeout(() => {
				if (started || this.#utter !== u) return;
				this.#utter = null;
				this.voice = 'none';
				s.cancel();
				this.#tick();
			}, START_MS)
		);
		s.cancel();
		s.speak(u);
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
		this.#source = null;
		this.#out?.disconnect();
		this.#out = null;
		this.shown = this.total;
		this.talking = false;
	}
}
