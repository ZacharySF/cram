/**
 * Short bursts: study in pieces of `BURST_MIN` minutes with a `BREAK_MIN`-minute break screen between them. The plan
 * and the cram session keep the same work; only the pacing changes. `slice` cuts a session's blocks into its pieces
 * (what the session screen shows); the `Pacer` counts the minutes actually studied on any study screen (a quiz, a
 * review, a cram session, a tutor lesson; several at once count once) and says when a break is due. Each screen
 * shows the break at its next natural stop (bursts.svelte.ts). See docs/architecture.md § "Comfort".
 */
import type { CramBlock } from '../api/bindings.ts';

export const BURST_MIN = 10;
export const BREAK_MIN = 2;
const MIN = 60_000;

export type Sliceable = Pick<CramBlock, 'kind' | 'minutes' | 'status'>;
/** A piece of study: minutes from one or more blocks, in order. */
export type Piece = { parts: { block: number; minutes: number }[]; minutes: number };

/**
 * The session's blocks cut into pieces of at most `burst` minutes, carried across blocks. A planned break ends the
 * piece it falls in (it is the break) and is no piece itself; skipped blocks take no time.
 */
export function slice(blocks: readonly Sliceable[], burst = BURST_MIN): Piece[] {
	const out: Piece[] = [];
	let cur: Piece = { parts: [], minutes: 0 };
	const close = () => {
		if (cur.minutes > 0) out.push(cur);
		cur = { parts: [], minutes: 0 };
	};
	blocks.forEach((b, block) => {
		if (b.status === 'skipped') return;
		if (b.kind === 'break') return close();
		let left = b.minutes;
		while (left > 0) {
			const take = Math.min(left, burst - cur.minutes);
			cur.parts.push({ block, minutes: take });
			cur.minutes += take;
			left -= take;
			if (cur.minutes >= burst) close();
		}
	});
	close();
	return out;
}

/** The piece `done` planned minutes of work fall in, and how many of its minutes are behind; null with no pieces. */
export function pieceAt(pieces: readonly Piece[], done: number): { index: number; into: number; minutes: number } | null {
	if (!pieces.length) return null;
	let start = 0;
	for (const [index, p] of pieces.entries()) {
		if (done < start + p.minutes) return { index, into: Math.max(0, done - start), minutes: p.minutes };
		start += p.minutes;
	}
	const last = pieces[pieces.length - 1];
	return { index: pieces.length - 1, into: last.minutes, minutes: last.minutes };
}

export type PacerSave = { worked: number; breakFrom: number | null };

/** Minutes studied since the last break, across every study screen, with times passed in (ms). */
export class Pacer {
	#worked = 0;
	/** When the screens began studying together, while at least one is. */
	#since: number | null = null;
	#screens = 0;
	#breakFrom: number | null = null;

	static load(s: PacerSave): Pacer {
		const p = new Pacer();
		p.#worked = s.worked;
		p.#breakFrom = s.breakFrom;
		return p;
	}

	save(now: number): PacerSave {
		return { worked: this.worked(now), breakFrom: this.#breakFrom };
	}

	/** A study screen opened (`true`) or closed. */
	studying(on: boolean, now: number): void {
		const before = this.#screens;
		this.#screens = Math.max(0, before + (on ? 1 : -1));
		if (before === 0 && this.#screens > 0) this.#since = now;
		else if (before > 0 && this.#screens === 0) this.#bank(now);
	}

	worked(now: number): number {
		if (this.#breakFrom !== null) return 0;
		return this.#worked + (this.#since === null ? 0 : Math.max(0, now - this.#since));
	}

	due(now: number): boolean {
		return this.worked(now) >= BURST_MIN * MIN;
	}

	resting(): boolean {
		return this.#breakFrom !== null;
	}

	breakLeft(now: number): number {
		return this.#breakFrom === null ? 0 : Math.max(0, this.#breakFrom + BREAK_MIN * MIN - now);
	}

	/** The break begins: the piece is over. */
	rest(now: number): void {
		this.#breakFrom = now;
		this.#worked = 0;
		if (this.#since !== null) this.#since = now;
	}

	/** Back to it: a fresh piece, counting from now on the screens still open. */
	resume(now: number): void {
		this.#breakFrom = null;
		this.#worked = 0;
		if (this.#screens > 0) this.#since = now;
	}

	#bank(now: number) {
		if (this.#since !== null && this.#breakFrom === null) this.#worked += Math.max(0, now - this.#since);
		this.#since = null;
	}
}
