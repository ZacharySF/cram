/**
 * Short bursts on screen: study screens say when they study (`study`, from an effect, only while the setting is on)
 * and when they reach a natural stop (`stop`: a question answered, a card graded, a block done, the tutor's turn
 * over). A stop with ten minutes studied since the last break opens the break screen (BurstBreak.svelte, in the root
 * layout) until Back to it. What was studied is kept for this tab (sessionStorage), so a reload keeps the piece.
 */
import { Pacer, type PacerSave } from './bursts.ts';

const KEY = 'cram.bursts';

function saved(): Pacer {
	try {
		const s = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as PacerSave | null;
		if (s && typeof s.worked === 'number') return Pacer.load(s);
	} catch {
		// nothing kept
	}
	return new Pacer();
}

class Bursts {
	#pacer = typeof sessionStorage === 'undefined' ? new Pacer() : saved();
	/** the break screen is up */
	breaking = $state(this.#pacer.resting());

	/** A study screen is open: counts until the returned function closes it. */
	study(): () => void {
		this.#pacer.studying(true, Date.now());
		return () => {
			this.#pacer.studying(false, Date.now());
			this.#keep();
		};
	}

	/** A natural stop: the break comes now if this piece is done. */
	stop() {
		const now = Date.now();
		if (this.breaking || !this.#pacer.due(now)) return;
		this.#pacer.rest(now);
		this.breaking = true;
		this.#keep();
	}

	/** Back to it: a fresh piece. */
	back() {
		this.#pacer.resume(Date.now());
		this.breaking = false;
		this.#keep();
	}

	/** How long the break still has, ms (0 once it is over; the screen stays until Back to it). */
	breakLeft(now: number): number {
		return this.#pacer.breakLeft(now);
	}

	#keep() {
		try {
			sessionStorage.setItem(KEY, JSON.stringify(this.#pacer.save(Date.now())));
		} catch {
			// not kept; fine for this visit
		}
	}
}

export const bursts = new Bursts();
