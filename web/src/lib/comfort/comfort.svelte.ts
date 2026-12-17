/**
 * The comfort settings in force, read by every screen they change (the learner's profile, learning.svelte.ts). Bigger
 * text and Simpler English are handled where they apply (the root layout, the agents' prompts); the rest:
 * - `readAloud`: a play control on tutor messages and lesson steps (speech/reader.svelte.ts).
 * - `shortBursts`: 10-minute pieces with a break screen between them (bursts.svelte.ts).
 * - `calm`: no streaks, clocks or countdowns, softer words (calm.ts).
 * - `typedAnswers`: choice questions are typed and matched to the choices (typed.ts, TypedChoice.svelte).
 * - `noTimers`: quizzes never count down; a mock exam has no time limit.
 * - `focus`: while studying, the study fills the screen; `leave` shows everything again for that one thing.
 */
import type { Comfort } from '../api/bindings.ts';
import { learning } from '../learning.svelte.ts';

class ComfortNow {
	#on = $derived(new Set<Comfort>(learning.profile?.comfort ?? []));
	readAloud = $derived(this.#on.has('readAloud'));
	shortBursts = $derived(this.#on.has('shortBursts'));
	calm = $derived(this.#on.has('calm'));
	typedAnswers = $derived(this.#on.has('typedAnswers'));
	/** Calm mode has no clocks either, so it takes quizzes' timers away too. */
	noTimers = $derived(this.#on.has('noTimers') || this.#on.has('calm'));
	focus = $derived(this.#on.has('focus'));
	/** The study left focus for ("everything else" shown), until another one starts. */
	left = $state<string | null>(null);

	/** Focus mode is on for the study `key` (a quiz, a review, a cram session, a tutor chat). */
	focusing(key: string): boolean {
		return this.focus && this.left !== key;
	}

	/** Shows everything else for `key`. */
	leave(key: string) {
		this.left = key;
	}
}

export const comfort = new ComfortNow();
