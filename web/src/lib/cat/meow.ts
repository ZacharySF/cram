/**
 * The Cat tutor's meows: cat chatter in the manner of Animal Crossing's "animalese", synthesized with Web Audio (no
 * samples). Every syllable of what the cat says becomes a tiny "mew" or "mrrp": a soft triangle and a filtered
 * sawtooth whose pitch rises and falls inside the syllable while a formant-ish band sweeps open and shut. Its
 * letters choose its pitch and its small random wobbles (seeded by the letters), so the same word always sounds the
 * same; questions rise at the end, and commas and stops leave short rests. About 14 syllables a second.
 */

export type Syllable = {
	/** its letters */
	text: string;
	/** which word of the message it is in */
	word: number;
	/** the first syllable of its word */
	first: boolean;
	/** a rest after it, seconds (a comma or a stop) */
	rest: number;
	/** one of the last syllables before a question mark: it rises */
	rise: boolean;
};

/** a syllable's sound, seconds */
const SYLLABLE = 0.056;
/** from one syllable of a word to the next */
const STEP = 0.063;
/** a little more between words */
const WORD_GAP = 0.01;
const COMMA = 0.13;
const STOP = 0.28;
/** at most this many syllables per word, so long words don't drag */
const MAX_PER_WORD = 4;
/** the middle of the cat's range: an A5-ish mew, soft rather than shrill */
const BASE_HZ = 540;
/** semitones above or below the base for a syllable's vowel */
const VOWEL: Record<string, number> = { a: 0, e: 3, i: 5, o: -2, u: -4, y: 2 };
/** loudest point of one syllable before the stage's own volume */
const PEAK = 0.5;

/** A message's spoken words (speakable.ts) as syllables. */
export function syllables(spoken: string): Syllable[] {
	const out: Syllable[] = [];
	let word = 0;
	for (const raw of spoken.split(/\s+/)) {
		const letters = raw.toLowerCase().replace(/[^a-z0-9]/g, '');
		if (!letters) continue;
		const parts = /^\d+$/.test(letters) ? [...letters].slice(0, MAX_PER_WORD) : split(letters);
		const end = /[?]["')\]]*$/.test(raw) ? 'question' : /[.!]["')\]]*$/.test(raw) ? 'stop' : /[,;:]["')\]]*$/.test(raw) ? 'comma' : '';
		parts.forEach((text, i) => out.push({ text, word, first: i === 0, rest: 0, rise: false }));
		const last = out[out.length - 1];
		if (end === 'comma') last.rest = COMMA;
		else if (end) last.rest = STOP;
		if (end === 'question') for (const s of out.slice(-2)) s.rise = true;
		word++;
	}
	return out;
}

/** A word's syllables: an onset and its vowels each, trailing consonants on the last; at most four. */
function split(word: string): string[] {
	const parts = word.match(/[^aeiouy]*[aeiouy]+/g);
	if (!parts) return [word];
	const tail = word.slice(parts.join('').length);
	parts[parts.length - 1] += tail;
	while (parts.length > MAX_PER_WORD) parts.splice(-2, 2, parts[parts.length - 2] + parts[parts.length - 1]);
	return parts;
}

/** When each syllable starts, seconds from the first, and when the last one has finished. */
export function timeline(syls: readonly Syllable[]): { at: number[]; end: number } {
	const at: number[] = [];
	let t = 0;
	syls.forEach((s, i) => {
		if (i > 0 && s.first) t += WORD_GAP;
		at.push(t);
		t += STEP + s.rest;
	});
	const end = syls.length ? at[at.length - 1] + SYLLABLE + 0.03 : 0;
	return { at, end };
}

/** A small seeded random source: the same letters wobble the same way. */
function rng(seed: string): () => number {
	let h = 2166136261;
	for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
	return () => {
		h = Math.imul(h ^ (h >>> 15), 2246822507);
		h = Math.imul(h ^ (h >>> 13), 3266489909);
		h ^= h >>> 16;
		return (h >>> 0) / 4294967296;
	};
}

/** The pitch of a syllable, Hz: its first vowel sets the step, its onset nudges it. */
export function pitch(s: Syllable): number {
	const vowel = /[aeiouy]/.exec(s.text)?.[0];
	// a syllable like "4x" or "f2" has no vowel: its first digit sets the step (all of it would be NaN, and a NaN
	// frequency throws in the scheduler, which froze the board mid-message)
	const digit = /\d/.exec(s.text)?.[0];
	let semi = vowel ? VOWEL[vowel] : digit ? Number(digit) - 4 : -1;
	const onset = s.text.charCodeAt(0) - 97;
	if (onset >= 0 && onset < 26) semi += (onset % 3) - 1;
	semi += (rng(s.text)() - 0.5) * 1.2;
	if (s.rise) semi += 4;
	return BASE_HZ * 2 ** (semi / 12);
}

/** Schedules one syllable at `t` on `ctx` into `out`. Returns the nodes it made (to count, or to stop early). */
export function mew(ctx: BaseAudioContext, out: AudioNode, t: number, s: Syllable): AudioScheduledSourceNode[] {
	const r = rng(`${s.text}|${s.first ? 1 : 0}`);
	const f = pitch(s);
	const d = SYLLABLE * (0.9 + r() * 0.2);
	// "mrrp" for rolled onsets (r, l) and now and then otherwise; "mew" for the rest
	const rolled = /^[rl]/.test(s.text) || r() < 0.18;
	const end = s.rise ? 1.16 : 0.95 + r() * 0.04;

	const tri = ctx.createOscillator();
	tri.type = 'triangle';
	const saw = ctx.createOscillator();
	saw.type = 'sawtooth';
	saw.detune.value = 7;
	for (const o of [tri, saw]) {
		o.frequency.setValueAtTime(f * 0.9, t);
		o.frequency.linearRampToValueAtTime(f * (1.05 + r() * 0.03), t + d * 0.35);
		o.frequency.linearRampToValueAtTime(f * end, t + d);
	}

	// the mouth: a band that opens from "m" to "ee" and closes towards "w"
	const band = ctx.createBiquadFilter();
	band.type = 'bandpass';
	band.Q.value = 2.5 + r();
	const open = 1500 + r() * 500;
	band.frequency.setValueAtTime(650, t);
	band.frequency.exponentialRampToValueAtTime(open, t + d * 0.4);
	band.frequency.exponentialRampToValueAtTime(900, t + d);

	const triGain = ctx.createGain();
	triGain.gain.value = 0.55;
	const sawGain = ctx.createGain();
	sawGain.gain.value = 0.6;
	const env = ctx.createGain();
	const peak = PEAK * (0.85 + r() * 0.15);
	env.gain.setValueAtTime(0, t);
	env.gain.linearRampToValueAtTime(peak, t + 0.008);
	env.gain.setValueAtTime(peak, t + d * 0.45);
	env.gain.exponentialRampToValueAtTime(0.0005, t + d);
	env.gain.setValueAtTime(0, t + d + 0.005);

	tri.connect(triGain).connect(env);
	saw.connect(band).connect(sawGain).connect(env);
	const sources: AudioScheduledSourceNode[] = [tri, saw];
	if (rolled) {
		// the roll: the start of the syllable flutters at ~35 Hz
		const roll = ctx.createGain();
		const lfo = ctx.createOscillator();
		const depth = ctx.createGain();
		lfo.type = 'square';
		lfo.frequency.value = 32 + r() * 8;
		depth.gain.setValueAtTime(0.45, t);
		depth.gain.linearRampToValueAtTime(0, t + d * 0.5);
		roll.gain.value = 0.75;
		lfo.connect(depth).connect(roll.gain);
		env.connect(roll).connect(out);
		sources.push(lfo);
	} else env.connect(out);
	for (const o of sources) {
		o.start(t);
		o.stop(t + d + 0.02);
	}
	return sources;
}
