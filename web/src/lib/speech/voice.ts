/**
 * A voice that reads words aloud, shared by the Cat tutor (cat/teacher.svelte.ts) and Read it to me
 * (speech/reader.svelte.ts). Piper's real voice from the server (`/api/tts`, crates/cram-server/src/tts.rs) a sentence
 * at a time, played a touch fast; without Piper the browser's own voice (Web Speech, which reports each word it
 * reaches); without either, nothing: the caller goes on by its own silent clock (`silent`). Where it is in the words
 * comes as characters (`at`), each beat of speech (a word, or a rise in Piper's loudness) as `beat`.
 */
import { api } from '#lib/api/client.ts';
import { sentences } from './speakable.ts';

/** which voice is speaking: Piper on the server, the browser's, or none (the caller's silent clock) */
export type VoiceSource = 'Piper' | 'browser' | 'none';

export type VoiceHooks = {
	/** The voice reached characters `start`–`end` of the words (a browser voice's word; Piper's estimate). */
	at(start: number, end: number): void;
	/** A word sounded, or Piper's loudness rose after a dip. */
	beat(): void;
	source(s: VoiceSource): void;
	/** Sound never started or gave out: the caller goes on silently from where it was. */
	silent(): void;
	/** A browser voice talks but reports no words: the caller's clock paces meanwhile, the voice still ends it. */
	unpaced(): void;
	done(): void;
};

/** how long sound may take to start before the caller's silent clock takes over */
export const START_MS = 1500;
/** how long a speaking browser voice may go without reporting a word before the caller's clock paces it */
const BOUNDARY_MS = 900;
/** Piper's clip, played this much faster (and so a touch higher) */
const RATE = 1.08;
/** Piper, under everything else on the page */
export const VOLUME = 0.32;
/** how often the pacer looks at the audio clock (and Piper's loudness) */
export const PACE_MS = 30;
/** Piper's loudness: a beat when it climbs over the line after falling below half of it, at most this often */
const BEAT_GAP = 0.2;
/** the audio clock standing still this long means the browser suspended the sound */
export const STALL_MS = 1500;
/** how long to wait for Piper's next sentence before going on in silence */
const CLIP_WAIT_MS = 8000;

export function synth(): SpeechSynthesis | null {
	return typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined' ? speechSynthesis : null;
}

let shared: AudioContext | null | undefined;
/** The page's one AudioContext, made on first use; null without Web Audio. */
export function audio(): AudioContext | null {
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
export async function running(ctx: AudioContext): Promise<boolean> {
	if (ctx.state !== 'running') {
		const late = Promise.withResolvers<void>();
		const timer = setTimeout(late.resolve, START_MS);
		await Promise.race([ctx.resume().catch(() => undefined), late.promise]);
		clearTimeout(timer);
	}
	return ctx.state === 'running';
}

export class Voice {
	/** browser voice pitch: the Cat's is a little higher than the voice's own */
	pitch: number;
	/** bumped by every `speak` and `stop`: async steps of an older one see it and give up */
	#run = 0;
	#hooks: VoiceHooks | null = null;
	#utter: SpeechSynthesisUtterance | null = null;
	#out: GainNode | null = null;
	#source: AudioBufferSourceNode | null = null;
	#timers: number[] = [];
	#pace: number | undefined;
	#paused = false;

	constructor(pitch = 1) {
		this.pitch = pitch;
	}

	/** Reads `words` (plain text: speakable.ts) aloud, Piper first. */
	speak(words: string, hooks: VoiceHooks) {
		this.stop();
		this.#hooks = hooks;
		void this.#piper(this.#run, words);
	}

	/** Holds the sound where it is (`resume` goes on). */
	pause() {
		if (this.#paused) return;
		this.#paused = true;
		if (this.#utter) synth()?.pause();
		else if (this.#source) void audio()?.suspend();
	}

	resume() {
		if (!this.#paused) return;
		this.#paused = false;
		if (this.#utter) synth()?.resume();
		else void audio()?.resume();
	}

	/** Stops the sound; no hook is called after. */
	stop() {
		this.#run++;
		this.#hooks = null;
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
		this.#stopPace();
		if (this.#paused) {
			this.#paused = false;
			void audio()?.resume();
		}
	}

	/** The hooks of run `run` while it is still the current one. */
	#live(run: number): VoiceHooks | null {
		return run === this.#run ? this.#hooks : null;
	}

	/** Sound gave out: it stops, and the caller goes on silently. */
	#silent(run: number) {
		const h = this.#live(run);
		if (!h) return;
		this.stop();
		h.silent();
	}

	#done(run: number) {
		const h = this.#live(run);
		if (!h) return;
		this.stop();
		h.done();
	}

	/**
	 * Piper's voice, a sentence at a time: the first sentence plays as soon as it is ready while the next ones are
	 * made, so a long message never waits. A sentence that fails or keeps it waiting hands the rest to the caller's
	 * silent clock; a server without Piper, to the browser's voice.
	 */
	async #piper(run: number, words: string) {
		const ctx = audio();
		const parts = sentences(words);
		if (!ctx || !parts.length) return this.#speech(run, words);
		const lengths = parts.map((p) => p.length + 1);
		const all = lengths.reduce((a, b) => a + b, 0) || 1;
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
			if (this.#live(run)) this.#speech(run, words);
			return;
		}
		if (!this.#live(run)) return;
		if (!(await running(ctx))) return this.#silent(run);
		if (!this.#live(run)) return;
		this.#hooks?.source('Piper');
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
				return this.#silent(run);
			}
			if (!this.#live(run)) return;
			if (i + 2 < parts.length) want(i + 2);
			await this.#play(run, ctx, ear, clip, (before / all) * words.length, (lengths[i] / all) * words.length);
			if (!this.#live(run)) return;
			before += lengths[i];
		}
		this.#done(run);
	}

	/** Plays one of Piper's clips: `at` moves across its `span` characters from `from`, a beat on each rise. */
	#play(run: number, ctx: AudioContext, ear: AnalyserNode, clip: AudioBuffer, from: number, span: number): Promise<void> {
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
			this.#stopPace();
			done();
		};
		src.start(t0);
		this.#stopPace();
		this.#pace = window.setInterval(() => {
			const h = this.#live(run);
			if (!h || this.#paused) return;
			const now = ctx.currentTime;
			// the audio clock stopped (the browser suspended the sound): the caller goes on silently
			if (now === lastNow && ++frozen * PACE_MS > STALL_MS) {
				this.#silent(run);
				return done();
			}
			if (now !== lastNow) frozen = 0;
			lastNow = now;
			if (now < t0) return;
			const c = from + Math.min(1, (now - t0) / length) * span;
			h.at(c, c);
			ear.getFloatTimeDomainData(samples);
			let sum = 0;
			for (const v of samples) sum += v * v;
			const level = Math.sqrt(sum / samples.length);
			loudest = Math.max(loudest * 0.995, level);
			const line = Math.max(0.015, loudest * 0.45);
			if (armed && level > line && now - last > BEAT_GAP) {
				h.beat();
				armed = false;
				last = now;
			} else if (level < line * 0.5) armed = true;
		}, PACE_MS);
		return promise;
	}

	/**
	 * The browser's voice (Web Speech): each word it reaches (`boundary` events) is `at` and a beat. Without one (the
	 * desktop app's WebKitGTK), or when it never starts, the caller's silent clock; a voice that never reports words
	 * (speech-dispatcher's among them) leaves the caller's clock pacing (`unpaced`) while it talks.
	 */
	#speech(run: number, words: string) {
		const s = synth();
		const hooks = this.#live(run);
		if (!hooks) return;
		if (!s) {
			hooks.source('none');
			return this.#silent(run);
		}
		hooks.source('browser');
		const u = new SpeechSynthesisUtterance(words);
		u.pitch = this.pitch;
		u.rate = 1;
		const voice = s.getVoices().find((v) => v.lang.startsWith(navigator.language.slice(0, 2))) ?? s.getVoices().find((v) => v.lang.startsWith('en'));
		if (voice) u.voice = voice;
		let started = false;
		let heard = false;
		u.onstart = () => {
			if (this.#utter !== u) return;
			started = true;
			this.#timers.push(window.setTimeout(() => !heard && this.#utter === u && hooks.unpaced(), BOUNDARY_MS));
		};
		u.onboundary = (e) => {
			if (this.#utter !== u || e.name === 'sentence') return;
			heard = true;
			hooks.at(e.charIndex, e.charIndex + (e.charLength || 1));
			hooks.beat();
		};
		const end = () => {
			if (this.#utter !== u) return;
			this.#utter = null;
			this.#done(run);
		};
		u.onend = end;
		// a voice that fails before it starts (no speech service behind the API) goes silent instead
		u.onerror = () => {
			if (started || this.#utter !== u) return end();
			this.#utter = null;
			hooks.source('none');
			this.#silent(run);
		};
		this.#utter = u;
		// a voice that never starts (no speech service behind the API): silent instead
		this.#timers.push(
			window.setTimeout(() => {
				if (started || this.#utter !== u) return;
				this.#utter = null;
				hooks.source('none');
				s.cancel();
				this.#silent(run);
			}, START_MS)
		);
		s.cancel();
		s.speak(u);
	}

	#stopPace() {
		clearInterval(this.#pace);
		this.#pace = undefined;
	}
}
