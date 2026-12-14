/**
 * The study room this computer is in, if any: loaded once, then kept current by `togetherChanged` events (the server
 * sends the whole state each time). The room itself lives on the host's server; a guest's server relays it.
 */
import { api } from '#lib/api/client.ts';
import type { RoomMember, RoomView, TogetherState } from '#lib/api/bindings.ts';

class TogetherStore {
	/** `null` until the first load lands. */
	state = $state<TogetherState | null>(null);
	error = $state<string | null>(null);
	#loading = false;

	/** Loads once; events keep it current after that. */
	ensure(): void {
		if (this.state || this.#loading) return;
		void this.load();
	}

	async load(): Promise<void> {
		this.#loading = true;
		try {
			this.state = await api.together();
			this.error = null;
		} catch (e) {
			this.error = e instanceof Error ? e.message : String(e);
		} finally {
			this.#loading = false;
		}
	}

	/** A whole new state, from an event or an answer. */
	apply(s: TogetherState): void {
		this.state = s;
	}

	/** Reloaded after the event stream had a gap (only once it was ever loaded). */
	refresh(): void {
		if (this.state) void this.load();
	}

	get room(): RoomView | null {
		return this.state?.room ?? null;
	}

	/** In a room that is still going. */
	get active(): boolean {
		return !!this.room && !this.room.ended;
	}

	get host(): boolean {
		return this.state?.role === 'host';
	}

	get me(): RoomMember | undefined {
		const r = this.room;
		return r?.members.find((m) => m.id === r.me);
	}

	/** Everyone else, the host first. */
	get others(): RoomMember[] {
		const r = this.room;
		return r ? r.members.filter((m) => m.id !== r.me) : [];
	}
}

export const together = new TogetherStore();
