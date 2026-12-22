/**
 * The CRAM account on this computer (Google sign-in through the share service): signed in or not, who, whether the
 * learner chose "Use without an account", and the profile kept on this computer without an online account. Every
 * screen reads it here instead of fetching `/api/account` again; the writes that change it (sign in, sign out, skip,
 * editing yourself) go through it so the views follow.
 */
import { api } from './api/client.ts';
import type { Account, LocalProfile, Me, MePatch, SignInStatus } from './api/bindings.ts';
import { Fresh } from './fresh.ts';

/** How often a waiting sign-in asks whether it finished (the `accountChanged` event usually says so first). */
const POLL_MS = 2500;
/** How long "Signed in as …" stays in place of the code before the account view takes over. */
const DONE_MS = 2800;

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
	#current = $state<Account | null>(null);
	get current(): Account | null {
		return this.#current;
	}
	/** A change made here: a read still on its way from before it won't undo it. */
	set current(a: Account) {
		this.#account.changed();
		this.#current = a;
	}
	/** Why the account couldn't be read; screens then carry on as if there were no accounts. */
	error = $state('');
	me = $derived<Me | null>(this.current?.me ?? null);
	/** The profile made on this computer; kept when signing in or out of Google. */
	local = $derived<LocalProfile | null>(this.current?.local ?? null);
	/**
	 * Who the headers show: the online account, else the profile on this computer. The face is a photo uploaded here
	 * when there is one (it isn't sent to the online profile yet), else Google's, else initials.
	 */
	who = $derived<{ name: string; picture: string; school: string; major: string } | null>(
		this.me
			? { name: this.me.name, picture: this.local?.picture || this.me.picture || '', school: this.me.school ?? '', major: this.me.major ?? '' }
			: this.local
				? { ...this.local, picture: this.local.picture ?? '' }
				: null
	);
	#schoolAsked = $state(readSchoolAsked());
	/**
	 * The first sign-in's one question: signed in, no school yet, and not closed before on this computer.
	 */
	needsSchool = $derived(!!this.me && !this.me.school && !this.#schoolAsked.includes(this.me.id));
	#account = new Fresh(
		() => api.account(),
		(a) => {
			this.#current = a;
			this.error = '';
		}
	);
	/**
	 * The device sign-in started here: while `waiting` the code and page to show; `expired` or `failed` with the
	 * reason; `null` when none is under way.
	 */
	signin = $state<SignInStatus | null>(null);
	#poll: number | undefined;
	#resumed = false;

	/** Reads the account once; later calls reuse it (`refresh` forces a new read). */
	load(): Promise<Account | null> {
		// a sign-in still waiting from before a reload shows its code again
		if (!this.#resumed) {
			this.#resumed = true;
			void this.#check();
		}
		if (this.current) return Promise.resolve(this.current);
		return this.refresh();
	}

	refresh(): Promise<Account | null> {
		return this.#account.read().catch((e: unknown) => {
			this.error = e instanceof Error ? e.message : String(e);
			return null;
		});
	}

	/**
	 * Starts a device sign-in: CRAM shows a short code, the learner types it on the sign-in page on any device and
	 * signs in with Google there; this computer collects the session on its own. Rejects with the server's sentence,
	 * e.g. that sign-in isn't set up yet.
	 */
	async signIn(): Promise<void> {
		const start = await api.startSignIn();
		this.signin = { state: 'waiting', start, message: '' };
		this.#later();
	}

	/** Stops waiting for the sign-in; the code stops working. */
	async cancelSignIn(): Promise<void> {
		clearTimeout(this.#poll);
		this.signin = null;
		await api.cancelSignIn().catch(() => {});
	}

	/** The server says the account changed (signed in, out, or a sign-in moved on): read both again. */
	changed(): void {
		void this.refresh();
		if (this.signin?.state === 'waiting') void this.#check();
	}

	#later() {
		clearTimeout(this.#poll);
		this.#poll = window.setTimeout(() => void this.#check(), POLL_MS);
	}

	async #check() {
		let s: SignInStatus;
		try {
			s = await api.signInStatus();
		} catch {
			// no answer this time (the server restarting, say): keep waiting if a sign-in is showing
			if (this.signin?.state === 'waiting') this.#later();
			return;
		}
		if (s.state === 'waiting') {
			// an answer sent before the finish, arriving after it
			if (this.signin?.state === 'done') return;
			this.signin = s;
			this.#later();
		} else if (s.state === 'done') {
			// only a sign-in showing here says so; one finished before a reload just reads the account again. Two checks
			// can be in flight at once (the poll and the server's event): the second must not clear what the first showed.
			if (this.signin?.state === 'done') return;
			const shown = this.signin?.state === 'waiting';
			void this.refresh();
			this.signin = shown ? s : null;
			if (shown) this.#poll = window.setTimeout(() => this.#clearDone(), DONE_MS);
		} else if (s.state === 'idle') {
			this.signin = null;
		} else if (this.signin) {
			// expired or failed: say why, in place of the code
			this.signin = s;
		}
	}

	#clearDone() {
		if (this.signin?.state === 'done') this.signin = null;
	}

	/**
	 * "Go offline": signs this computer out and remembers the choice, so nothing offers signing in again until the
	 * learner asks (Google's button in the header of You). Courses, progress and the profile on this computer stay.
	 */
	async signOut(): Promise<void> {
		await api.signOut();
		await api.skipAccount().catch(() => {});
		this.current = { signedIn: false, me: null, skipped: true, local: this.local };
	}

	/** Deletes the online account and stays offline; courses, progress and the profile on this computer stay. */
	async deleteAccount(): Promise<void> {
		await api.deleteAccount();
		await api.skipAccount().catch(() => {});
		this.current = { signedIn: false, me: null, skipped: true, local: this.local };
	}

	/** The first sign-in's question: put the profile made here (name, school, major, photo) online, or not. */
	async answerProfileOffer(upload: boolean): Promise<void> {
		this.current = await api.answerProfileOffer({ upload });
	}

	/** "Use without an account": remembered on this computer, so the sign-in page stops showing. */
	async skip(): Promise<void> {
		await api.skipAccount();
		this.current = { signedIn: false, me: null, skipped: true, local: this.local };
	}

	/**
	 * Makes or edits the profile on this computer; home and the sidebar show it from then on. A `photo` chosen before
	 * the profile existed uploads right after it (`onProgress` hears 0 as it starts); when that fails the views stay as
	 * they were and the profile is saved (saving again retries).
	 */
	async saveLocal(body: LocalProfile, photo?: Blob | null, onProgress?: (sent: number) => void): Promise<LocalProfile> {
		let local = await api.putLocalProfile(body);
		if (photo) {
			onProgress?.(0);
			local = await api.putLocalPhoto(photo, onProgress);
		}
		this.current = { signedIn: false, me: null, skipped: false, ...this.current, local };
		return local;
	}

	/**
	 * Uploads the cropped photo for the profile on this computer; every face of yours shows it from then on. Signed in
	 * without such a profile, the server makes one from the online account.
	 */
	async savePhoto(photo: Blob, onProgress?: (sent: number) => void): Promise<LocalProfile> {
		const local = await api.putLocalPhoto(photo, onProgress);
		this.current = { signedIn: false, me: null, skipped: false, ...this.current, local };
		return local;
	}

	/** Back to Google's photo (signed in) or initials. */
	async removePhoto(): Promise<void> {
		const local = await api.deleteLocalPhoto();
		this.current = { signedIn: false, me: null, skipped: false, ...this.current, local };
	}

	async patchMe(body: MePatch): Promise<Me> {
		const me = await api.patchMe(body);
		this.current = { signedIn: true, me, skipped: false, local: this.local };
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
