/**
 * Reads of something that also changes here, such as the account. A read under way while a change goes through may
 * answer with how things were before it, and showing that would undo the change on screen: such an answer is dropped and
 * read again. Reads asked for together share one request.
 */
export class Fresh<T> {
	readonly #ask: () => Promise<T>;
	/** Shows an answer; runs in the same breath as the check, so no change fits in between. */
	readonly #show: (got: T) => void;
	#changes = 0;
	#reading: Promise<T> | null = null;

	constructor(ask: () => Promise<T>, show: (got: T) => void) {
		this.#ask = ask;
		this.#show = show;
	}

	/** A change made here has gone through. */
	changed(): void {
		this.#changes++;
	}

	read(): Promise<T> {
		this.#reading ??= this.#read().finally(() => (this.#reading = null));
		return this.#reading;
	}

	async #read(): Promise<T> {
		for (;;) {
			const before = this.#changes;
			const got = await this.#ask();
			if (before !== this.#changes) continue;
			this.#show(got);
			return got;
		}
	}
}
