/**
 * The composer's full-screen listening view: the mic opens it listening; Done stops and, once the last words are
 * written down (CRAM's server may still be hearing the last take), fills the message box with them; Cancel or Esc
 * discards what was heard. The view reads the one speech engine (`Speech`) through `Ear`.
 */

export type ListenPhase = 'idle' | 'listening' | 'transcribing' | 'filled' | 'cancelled';
export type ListenEvent = 'open' | 'done' | 'cancel' | 'settled';
/** What the view reads of the speech engine. */
export type Ear = { listening: boolean; preparing: boolean; status: string | null; arriving: string };

/** Words may still come: the mic is open or opening, a take is being written down, or a sentence is half heard. */
const busy = (e: Ear) => e.listening || e.preparing || e.status !== null || e.arriving.trim() !== '';

/** The next phase after `event`, with the engine as it is now; anything that doesn't apply keeps the phase. */
export function listen(phase: ListenPhase, event: ListenEvent, ear: Ear): ListenPhase {
	switch (event) {
		case 'open':
			return phase === 'listening' || phase === 'transcribing' ? phase : 'listening';
		case 'done':
			return phase === 'listening' ? (busy(ear) ? 'transcribing' : 'filled') : phase;
		case 'settled':
			return phase === 'transcribing' && !busy(ear) ? 'filled' : phase;
		case 'cancel':
			return phase === 'listening' || phase === 'transcribing' ? 'cancelled' : phase;
	}
}

/** The box after Done: what it held, then each sentence heard and the words still arriving, one space apart. */
export function filled(box: string, said: readonly string[], arriving: string): string {
	return [box, ...said, arriving]
		.map((p) => p.trim())
		.filter(Boolean)
		.join(' ');
}

/** How loud the voice is, 0 to 1: the mic's level when CRAM's server hears (it reads quiet, so it is scaled up), else whether words are arriving (the browser's recognition doesn't say). */
export function voiceLevel(e: { local: boolean; loudness: number; arriving: string }): number {
	if (e.local) return Math.min(1, e.loudness * 8);
	return e.arriving ? 0.8 : 0.4;
}
