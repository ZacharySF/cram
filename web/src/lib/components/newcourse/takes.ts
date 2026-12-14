/**
 * How recorded speech becomes words where the browser can't recognise speech itself (Firefox, the desktop app):
 * the mic records in takes, each a whole audio file the server's whisper.cpp can read (`POST /api/transcribe`).
 * While someone talks, the take so far is sent every few seconds and its words show greyed as they arrive; at a
 * pause (or when a take runs long) the take is closed, heard once more in full, and its words are kept. Takes that
 * were only silence are never sent, so whisper has nothing to make up words from.
 */

/** How often the take so far is sent while someone talks. */
export const SEND_MS = 3000;
/** A take is at least this long before a pause closes it (a breath between words isn't a pause). */
export const MIN_TAKE_MS = 4000;
/** A take that runs this long without a pause is closed anyway, so each send stays quick. */
export const MAX_TAKE_MS = 20000;
/** Quiet this long, after enough speech, closes the take. */
export const PAUSE_MS = 700;
/** Silence alone is let go after this long. */
export const SILENT_TAKE_MS = 8000;
/** RMS loudness (0–1) above which the mic is hearing a voice. */
export const VOICE = 0.035;

/** Whether the take recorded so far should be closed now. */
export function cutNow(t: { ms: number; quietMs: number; voiced: boolean }): boolean {
	if (t.ms >= MAX_TAKE_MS) return true;
	if (!t.voiced) return t.ms >= SILENT_TAKE_MS;
	return t.ms >= MIN_TAKE_MS && t.quietMs >= PAUSE_MS;
}

/** Whether to send the take so far for its words: someone spoke, something new came, nothing is on its way. */
export function sendNow(t: { sinceSentMs: number; busy: boolean; voiced: boolean; fresh: boolean }): boolean {
	return t.voiced && t.fresh && !t.busy && t.sinceSentMs >= SEND_MS;
}

/** A finished stretch of speech as a sentence: first letter up, a full stop when it has none. */
export function sentence(s: string): string {
	const t = s.trim();
	if (!t) return '';
	const up = t[0].toUpperCase() + t.slice(1);
	return /[.!?]$/.test(up) ? up : `${up}.`;
}

/** Loudness of a frame from `AnalyserNode.getByteTimeDomainData` (128 is silence): its RMS, 0 to 1. */
export function level(samples: Uint8Array): number {
	if (!samples.length) return 0;
	let sum = 0;
	for (const s of samples) {
		const v = (s - 128) / 128;
		sum += v * v;
	}
	return Math.min(1, Math.sqrt(sum / samples.length));
}

/** Formats a MediaRecorder can make, best first; ffmpeg on the server reads any of them. */
const TYPES = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/webm', 'audio/ogg', 'audio/mp4'];

/** The first format `can` (MediaRecorder.isTypeSupported) accepts, or '' for the browser's default. */
export function recorderType(can: (type: string) => boolean): string {
	return TYPES.find((t) => can(t)) ?? '';
}

/** The model download as words: "Getting the speech model (once): 34% of 148 MB". */
export function fetchingWords(done: number, total: number): string {
	if (!total) return 'Getting the speech model (once)…';
	return `Getting the speech model (once): ${Math.round((done / total) * 100)}% of ${Math.round(total / 1e6)} MB`;
}
