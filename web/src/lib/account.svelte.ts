/**
 * The CRAM account on this computer (Google sign-in through the share service): signed in or not, who, and whether
 * the learner chose "Use without an account". Every screen reads it here instead of fetching `/api/account` again;
 * the writes that change it (sign in, sign out, skip, editing yourself) go through it so the views follow.
 */
import { api } from './api/client.ts';
import type { Account, Me, MePatch } from './api/bindings.ts';

/** Remembers, per account, that the learner closed the first-sign-in "Your school" step. */
const SCHOOL_KEY = 'cram.schoolAsked';

/** "Zachary Stubbs" → "ZS"; one name gives its first two letters, nothing gives "?". */
export function initials(name: string): string {
	const words = name.trim().split(/\s+/).filter(Boolean);
	if (!words.length) return '?';
	const letters = words.length === 1 ? [...words[0]].slice(0, 2) : [[...words[0]][0], [...words[words.length - 1]][0]];
	return letters.join('').toUpperCase();
}

class AccountStore {
	/** `null` until the first load lands (or when it failed: see `error`). */
	current = $state<Account | null>(null);
	/** Why the account couldn't be read; screens then carry on as if there were no accounts. */
	error = $state('');
	me = $derived<Me | null>(this.current?.me ?? null);
	#schoolAsked = $state(readSchoolAsked());
	/**
	 * The first sign-in's one question: signed in, no school yet, and not closed before on this computer.
	 */
	needsSchool = $derived(!!this.me && !this.me.school && !this.#schoolAsked.includes(this.me.id));
	#loading: Promise<Account | null> | null = null;

	/** Reads the account once; later calls reuse it (`refresh` forces a new read). */
	load(): Promise<Account | null> {
		if (this.current) return Promise.resolve(this.current);
		return this.refresh();
	}

	refresh(): Promise<Account | null> {
		this.#loading ??= api
			.account()
			.then((a) => {
				this.current = a;
				this.error = '';
				return a;
			})
			.catch((e: unknown) => {
				this.error = e instanceof Error ? e.message : String(e);
				return null;
			})
			.finally(() => (this.#loading = null));
		return this.#loading;
	}

	/** Sends the browser to Google; it comes back to `/` (or `/?signinError=…`). */
	async signIn(): Promise<void> {
		const { url } = await api.startSignIn();
		location.href = url;
	}

	async signOut(): Promise<void> {
		await api.signOut();
		this.current = { signedIn: false, me: null, skipped: false };
	}

	/** "Use without an account": remembered on this computer, so the sign-in page stops showing. */
	async skip(): Promise<void> {
		await api.skipAccount();
		this.current = { signedIn: false, me: null, skipped: true };
	}

	async patchMe(body: MePatch): Promise<Me> {
		const me = await api.patchMe(body);
		this.current = { signedIn: true, me, skipped: false };
		return me;
	}

	/** Closes the "Your school" step for good on this computer, school or not. */
	schoolAsked(): void {
		const id = this.me?.id;
		if (!id || this.#schoolAsked.includes(id)) return;
		this.#schoolAsked = [...this.#schoolAsked, id];
		try {
			localStorage.setItem(SCHOOL_KEY, JSON.stringify(this.#schoolAsked));
		} catch {
			// storage full or blocked: the step may show again next time
		}
	}
}

function readSchoolAsked(): string[] {
	try {
		const v: unknown = JSON.parse(localStorage.getItem(SCHOOL_KEY) ?? '[]');
		return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
	} catch {
		return [];
	}
}

export const account = new AccountStore();
