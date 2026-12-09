/**
 * The browser's speech recognition (Web Speech API: `SpeechRecognition`, `webkitSpeechRecognition` in Chrome and
 * Safari) as reactive state for "Tell omp about this course": each finished stretch of speech is handed on as a
 * sentence, with the words still arriving and how long it has listened. Browsers stop listening after a pause; while
 * the learner hasn't stopped, it starts again so one long brain dump stays one transcript. Where there is no
 * recognition, `supported` is false and the step falls back to typing.
 */

type Alternative = { transcript: string };
type Result = { isFinal: boolean; length: number; [i: number]: Alternative };
type ResultEvent = { resultIndex: number; results: { length: number; [i: number]: Result } };
type ErrorEvent = { error: string };
type Recognition = {
	continuous: boolean;
	interimResults: boolean;
	lang: string;
	onresult: ((e: ResultEvent) => void) | null;
	onerror: ((e: ErrorEvent) => void) | null;
	onend: (() => void) | null;
	start(): void;
	stop(): void;
	abort(): void;
};
type RecognitionCtor = new () => Recognition;

function ctor(): RecognitionCtor | null {
	if (typeof window === 'undefined') return null;
	const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
	return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const WHY: Record<string, string> = {
	'not-allowed': 'The microphone is blocked. Allow it for this page, or type instead.',
	'service-not-allowed': 'This browser won’t listen here. Type instead.',
	'audio-capture': 'No microphone found. Type instead.',
	network: 'Voice needs the internet in this browser, and it isn’t reaching it. Type instead.'
};

/** A finished stretch of speech as a sentence: first letter up, a full stop when it has none. */
function sentence(s: string): string {
	const t = s.trim();
	if (!t) return '';
	const up = t[0].toUpperCase() + t.slice(1);
	return /[.!?]$/.test(up) ? up : `${up}.`;
}

export class Speech {
	readonly supported = ctor() !== null;
	listening = $state(false);
	/** Each finished stretch of speech, as a sentence (speech arrives without punctuation). */
	readonly #onsaid: (sentence: string) => void;
	/** Words of the sentence still arriving. */
	arriving = $state('');
	/** Seconds listened in this take. */
	seconds = $state(0);
	error = $state<string | null>(null);

	#rec: Recognition | null = null;
	#want = false;
	#timer = 0;
	#started = 0;

	constructor(onsaid: (sentence: string) => void) {
		this.#onsaid = onsaid;
	}

	start() {
		const C = ctor();
		if (!C || this.listening) return;
		this.error = null;
		this.#want = true;
		this.#started = Date.now();
		this.seconds = 0;
		this.#timer = window.setInterval(() => (this.seconds = Math.floor((Date.now() - this.#started) / 1000)), 250);
		this.#open(C);
	}

	#open(C: RecognitionCtor) {
		const rec = new C();
		rec.continuous = true;
		rec.interimResults = true;
		rec.lang = navigator.language || 'en-US';
		rec.onresult = (e) => {
			let live = '';
			for (let i = e.resultIndex; i < e.results.length; i++) {
				const r = e.results[i];
				const text = r[0]?.transcript ?? '';
				if (r.isFinal && sentence(text)) this.#onsaid(sentence(text));
				else live += text;
			}
			this.arriving = live.trim();
		};
		rec.onerror = (e) => {
			// silence and a stop are not errors; anything in WHY ends the take
			if (e.error === 'no-speech' || e.error === 'aborted') return;
			this.error = WHY[e.error] ?? 'Listening stopped. Tap the mic to go on, or type instead.';
			this.#want = false;
		};
		rec.onend = () => {
			if (this.arriving) this.#onsaid(sentence(this.arriving));
			this.arriving = '';
			if (this.#want) {
				try {
					rec.start();
					return;
				} catch {
					this.#want = false;
				}
			}
			this.#done();
		};
		this.#rec = rec;
		try {
			rec.start();
			this.listening = true;
		} catch {
			this.error = 'Listening didn’t start. Type instead.';
			this.#done();
		}
	}

	stop() {
		this.#want = false;
		this.#rec?.stop();
	}

	toggle() {
		if (this.listening) this.stop();
		else this.start();
	}

	/** Stops at once (leaving the step); the words so far stay. */
	close() {
		this.#want = false;
		this.#rec?.abort();
		this.#done();
	}

	#done() {
		clearInterval(this.#timer);
		this.listening = false;
		this.#rec = null;
	}
}
