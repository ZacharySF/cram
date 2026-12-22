/**
 * Speech as reactive state, for New course's "Tell CRAM about this course" and the chat composer's mic: each finished
 * stretch of speech is handed on as a sentence, with the words still arriving, how long it has listened and how loud
 * the mic is. Two ways to hear:
 *
 * - The browser's own recognition (Web Speech API: `SpeechRecognition`, `webkitSpeechRecognition` in Chrome and
 *   Safari). Browsers stop listening after a pause; while the learner hasn't stopped, it starts again so one long
 *   brain dump stays one transcript.
 * - Where there is none (Firefox, the desktop app's WebKitGTK) or it can't reach its service (Chromium without
 *   Google's keys), the mic records in takes (`takes.ts`) that CRAM's server turns into words with whisper.cpp
 *   (`POST /api/transcribe`). The first time, the server fetches its speech model; `status` says how far along it
 *   is. When whisper.cpp or ffmpeg isn't installed, `error` says how to install them and `unavailable` turns on
 *   (`probe` finds that out before the first tap).
 *
 * Without a mic API at all, `supported` is false and typing is the way.
 */

import { api } from '#lib/api/client.ts';
import { cutNow, fetchingWords, level, recorderType, sendNow, sentence, VOICE } from './takes.ts';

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

/** The mic can be recorded (for the server's whisper.cpp). */
function canRecord(): boolean {
	return typeof window !== 'undefined' && typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
}

const WHY: Record<string, string> = {
	'not-allowed': 'The microphone is blocked. Allow it for this page, or type instead.',
	'audio-capture': 'No microphone found. Type instead.'
};

/** One recorded take: a whole audio file of its own. */
type Take = {
	id: number;
	recorder: MediaRecorder;
	parts: Blob[];
	started: number;
	quietSince: number;
	sentAt: number;
	sentParts: number;
	voiced: boolean;
	busy: boolean;
	closed: boolean;
};

export class Speech {
	readonly supported = ctor() !== null || canRecord();
	/** Heard by CRAM's server (whisper.cpp) rather than the browser. */
	local = $state(ctor() === null);
	listening = $state(false);
	/** Words of the sentence still arriving. */
	arriving = $state('');
	/** Seconds listened in this take. */
	seconds = $state(0);
	/** How loud the mic is, 0 to 1 (while the server hears; the browser's recognition doesn't say). */
	loudness = $state(0);
	/** Getting ready, or finishing: the model download, "Writing down the last words…". */
	status = $state<string | null>(null);
	error = $state<string | null>(null);
	/** Voice can't work on this computer as it is (`error` says what to install): typing is the way. */
	unavailable = $state(false);

	/** Each finished stretch of speech, as a sentence (speech arrives without punctuation). */
	readonly #onsaid: (sentence: string) => void;
	#want = false;
	#timer = 0;
	#started = 0;
	// the browser's recognition
	#rec: Recognition | null = null;
	// recording for the server
	#stream: MediaStream | null = null;
	#audio: AudioContext | null = null;
	#analyser: AnalyserNode | null = null;
	#frame = new Uint8Array(1024);
	#tick = 0;
	#take: Take | null = null;
	#takes = 0;
	#type = '';
	/** Words heard so far of each take not yet finished, in order. */
	#heard = new Map<number, string>();
	/** Finished takes, heard one after another so sentences stay in order. */
	#finals: Promise<void> = Promise.resolve();
	#pending = 0;
	/** Between the tap and the mic opening (asking the server, the model download, the mic permission). */
	preparing = $state(false);

	constructor(onsaid: (sentence: string) => void) {
		this.#onsaid = onsaid;
	}

	start() {
		if (this.listening || this.preparing) return;
		this.error = null;
		this.#want = true;
		const C = ctor();
		if (C && !this.local) return this.#open(C);
		// made inside the tap, so autoplay rules let it run; it measures how loud the mic is
		try {
			this.#audio ??= new AudioContext();
		} catch {
			this.#audio = null;
		}
		void this.#record();
	}

	stop() {
		this.#want = false;
		if (this.#rec) this.#rec.stop();
		else this.#endRecording();
	}

	toggle() {
		if (this.listening) this.stop();
		else this.start();
	}

	/** Stops at once (leaving the step); the words so far stay, and words still being written down arrive later. */
	close() {
		this.#want = false;
		this.#rec?.abort();
		this.#endRecording();
		this.#done();
	}

	/** Asks the server, before any tap, whether it could hear (where the browser can't): sets `unavailable` and `error` when not. */
	async probe() {
		if (!this.supported || !this.local || this.unavailable) return;
		try {
			const t = await api.transcriber();
			if (t.state !== 'missing') return;
			this.error = t.message;
			this.unavailable = true;
		} catch {
			// the tap asks again and says what went wrong
		}
	}

	#clock() {
		this.#started = Date.now();
		this.seconds = 0;
		clearInterval(this.#timer);
		this.#timer = window.setInterval(() => (this.seconds = Math.floor((Date.now() - this.#started) / 1000)), 250);
	}

	#done() {
		clearInterval(this.#timer);
		this.listening = false;
		this.#rec = null;
	}

	// ── the browser's recognition ──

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
			// silence and a stop are not errors
			if (e.error === 'no-speech' || e.error === 'aborted') return;
			// the browser has recognition but can't use it (Chromium without Google's service): CRAM hears instead
			if ((e.error === 'network' || e.error === 'service-not-allowed') && canRecord()) {
				this.local = true;
				return;
			}
			this.error = WHY[e.error] ?? 'Listening stopped. Tap the mic to go on, or type instead.';
			this.#want = false;
		};
		rec.onend = () => {
			if (this.arriving) this.#onsaid(sentence(this.arriving));
			this.arriving = '';
			if (this.#want && this.local) {
				this.#done();
				void this.#record();
				return;
			}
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
			this.#clock();
		} catch {
			this.error = 'Listening didn’t start. Type instead.';
			this.#done();
		}
	}

	// ── recording for the server's whisper.cpp ──

	/** Waits until the server can hear (fetching its model the first time); false when it can't. */
	async #ready(): Promise<boolean> {
		try {
			let t = await api.transcriber();
			if (t.state === 'missing') {
				this.error = t.message;
				this.unavailable = true;
				return false;
			}
			if (t.state === 'noModel' || t.state === 'failed') t = await api.fetchTranscriber();
			while (t.state === 'downloading' && this.#want) {
				this.status = fetchingWords(t.done, t.total);
				const pause = Promise.withResolvers<void>();
				setTimeout(pause.resolve, 700);
				await pause.promise;
				t = await api.transcriber();
			}
			if (t.state === 'failed' || t.state === 'missing') {
				this.error = t.message;
				return false;
			}
			return t.state === 'ready';
		} catch (err) {
			this.error = err instanceof Error ? err.message : String(err);
			return false;
		} finally {
			this.status = null;
		}
	}

	/** The mic, once the server can hear: null (with `error` set) when it can't, or the mic won't open. */
	async #openMic(): Promise<MediaStream | null> {
		if (!(await this.#ready()) || !this.#want) return null;
		try {
			return await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
		} catch (err) {
			const name = err instanceof DOMException ? err.name : '';
			this.error = name === 'NotAllowedError' || name === 'SecurityError' ? WHY['not-allowed'] : name === 'NotFoundError' ? WHY['audio-capture'] : 'The microphone didn’t start. Type instead.';
			return null;
		}
	}

	async #record() {
		this.preparing = true;
		this.status = 'Getting ready…';
		const stream = await this.#openMic();
		this.preparing = false;
		if (!stream || !this.#want) {
			stream?.getTracks().forEach((t) => t.stop());
			this.#want = false;
			this.#endRecording();
			return;
		}
		this.#stream = stream;
		this.#type = recorderType((t) => MediaRecorder.isTypeSupported(t));
		try {
			if (!this.#audio) throw new Error('no audio context');
			void this.#audio.resume();
			const source = this.#audio.createMediaStreamSource(stream);
			this.#analyser = this.#audio.createAnalyser();
			this.#analyser.fftSize = this.#frame.length;
			source.connect(this.#analyser);
		} catch {
			// no loudness: takes are cut by length alone
			this.#analyser = null;
		}
		this.#newTake();
		this.listening = true;
		this.#clock();
		this.#tick = window.setInterval(() => this.#listen(), 100);
	}

	#newTake() {
		const stream = this.#stream;
		if (!stream) return;
		const recorder = new MediaRecorder(stream, this.#type ? { mimeType: this.#type } : undefined);
		const now = Date.now();
		const take: Take = { id: ++this.#takes, recorder, parts: [], started: now, quietSince: now, sentAt: now, sentParts: 0, voiced: !this.#analyser, busy: false, closed: false };
		recorder.ondataavailable = (e) => {
			if (e.data.size) take.parts.push(e.data);
		};
		recorder.onstop = () => this.#finish(take);
		// a part every second, so the take so far can be sent while it goes on
		recorder.start(1000);
		this.#take = take;
	}

	/** Ten times a second: how loud, whether to send what's said so far, whether the take is done. */
	#listen() {
		const take = this.#take;
		if (!take) return;
		const now = Date.now();
		if (this.#analyser && this.#audio?.state === 'running') {
			this.#analyser.getByteTimeDomainData(this.#frame);
			const l = level(this.#frame);
			this.loudness = this.loudness * 0.6 + l * 0.4;
			if (l > VOICE) {
				take.voiced = true;
				take.quietSince = now;
			}
		} else {
			// no loudness (the browser held the audio back): every take is sent, cut by length alone
			take.voiced = true;
			take.quietSince = now;
		}
		if (cutNow({ ms: now - take.started, quietMs: now - take.quietSince, voiced: take.voiced })) {
			this.#closeTake();
			if (this.#want) this.#newTake();
		} else if (sendNow({ sinceSentMs: now - take.sentAt, busy: take.busy, voiced: take.voiced, fresh: take.parts.length > take.sentParts })) {
			void this.#interim(take);
		}
	}

	#closeTake() {
		const take = this.#take;
		this.#take = null;
		if (!take || take.closed) return;
		take.closed = true;
		if (take.recorder.state !== 'inactive') take.recorder.stop();
	}

	#blob(take: Take): Blob {
		return new Blob(take.parts, { type: this.#type || take.parts[0]?.type || 'audio/webm' });
	}

	#show() {
		this.arriving = [...this.#heard.values()].filter(Boolean).join(' ');
	}

	/** The take so far, heard for the words to show while the learner goes on. */
	async #interim(take: Take) {
		take.busy = true;
		take.sentParts = take.parts.length;
		try {
			const { text } = await api.transcribe(this.#blob(take));
			// its full hearing may have come first
			if (!take.closed || this.#heard.has(take.id)) {
				this.#heard.set(take.id, text);
				this.#show();
			}
		} catch {
			// the take's full hearing says what went wrong
		} finally {
			take.busy = false;
			take.sentAt = Date.now();
		}
	}

	/** A closed take, heard in full: its words are kept as a sentence. */
	#finish(take: Take) {
		if (!take.voiced || !take.parts.length) {
			this.#heard.delete(take.id);
			this.#show();
			this.#settle();
			return;
		}
		if (!this.#heard.has(take.id)) this.#heard.set(take.id, '');
		const blob = this.#blob(take);
		this.#pending++;
		this.#finals = this.#finals.then(async () => {
			try {
				const { text } = await api.transcribe(blob);
				if (sentence(text)) this.#onsaid(sentence(text));
			} catch (err) {
				// nothing is lost: what was heard so far is kept
				const soFar = this.#heard.get(take.id);
				if (soFar && sentence(soFar)) this.#onsaid(sentence(soFar));
				this.error = err instanceof Error ? err.message : String(err);
				if (this.#want) this.stop();
			}
			this.#heard.delete(take.id);
			this.#show();
			this.#pending--;
			this.#settle();
		});
		this.#settle();
	}

	#settle() {
		this.status = !this.listening && this.#pending > 0 ? 'Writing down the last words…' : null;
	}

	#endRecording() {
		clearInterval(this.#tick);
		this.#closeTake();
		this.#stream?.getTracks().forEach((t) => t.stop());
		this.#stream = null;
		void this.#audio?.close().catch(() => {});
		this.#audio = null;
		this.#analyser = null;
		this.loudness = 0;
		this.#done();
		this.#settle();
	}
}
