/**
 * What the bell lists, shared by every bell on screen (Home's header, the course rail): the courses with their cards
 * to review, exam dates and share updates from the live stores, the shares friends sent and incoming friend requests
 * (signed in only), and the read marks, kept in localStorage (`cram.bell.read`). `refresh` reads it all again and
 * asks each course from a share link whether it has an update (the server answers from its last check for a few
 * hours); the bell calls it when it appears, when the window comes back into focus and every five minutes, since the
 * share service has no push.
 */
import { comfort } from '#lib/comfort/comfort.svelte.ts';
import { api } from '#lib/api/client.ts';
import { live } from '#lib/api/events.svelte.ts';
import type { FriendRequest, InboxItem } from '#lib/api/bindings.ts';
import { account } from '#lib/account.svelte.ts';
import { buildInbox, markRead, pruneRead, unreadCount, type BellItem, type ReadMarks } from './inbox.ts';

const KEY = 'cram.bell.read';

function saved(): ReadMarks {
	try {
		const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
		if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
		return pruneRead(Object.fromEntries(Object.entries(v).filter(([, at]) => typeof at === 'number')), Date.now());
	} catch {
		return {};
	}
}

class BellStore {
	shares = $state<InboxItem[]>([]);
	requests = $state<FriendRequest[]>([]);
	read = $state<ReadMarks>(typeof localStorage === 'undefined' ? {} : saved());
	/** Bumped by `refresh`, so an item's age and the day's to-review ids follow the clock. */
	now = $state(Date.now());

	// each course's store made here and not in `items`: state a derived creates is not tracked by that derived, so
	// `items` would never see a new course's graph load
	readonly #stores = $derived((live.courses.value ?? []).map((c) => ({ c, store: live.course(c.id) })));
	readonly items: BellItem[] = $derived.by(() =>
		buildInbox({
			courses: this.#stores.map(({ c, store }) => ({
				id: c.id,
				title: c.title,
				examAt: c.examAt,
				examLabel: c.examLabel,
				due: store.graph.value?.states.reduce((s, x) => s + x.cardsDue, 0) ?? 0,
				update: store.update.value?.available ? { latest: store.update.value.latest, from: c.origin?.author ?? '' } : null
			})),
			shares: this.shares,
			requests: this.requests,
			now: this.now,
			calm: comfort.calm
		})
	);
	readonly unread = $derived(unreadCount(this.items, this.read));

	/** Loads what isn't loaded yet: the courses and each course's graph. */
	ensure(): void {
		live.courses.ensure();
		for (const c of live.courses.value ?? []) live.course(c.id).graph.ensure();
	}

	async refresh(): Promise<void> {
		this.now = Date.now();
		await account.load();
		await live.courses.load();
		for (const c of live.courses.value ?? []) {
			const store = live.course(c.id);
			void store.graph.load();
			if (c.origin?.shareId) store.checkForUpdate();
		}
		if (!account.current?.signedIn) {
			this.shares = [];
			this.requests = [];
			return;
		}
		// the bell works without either; what failed simply stays as it was
		const [shares, friends] = await Promise.allSettled([api.inbox(), api.friends()]);
		if (shares.status === 'fulfilled') this.shares = shares.value;
		if (friends.status === 'fulfilled') this.requests = friends.value.incoming;
	}

	/** Everything listed now counts as read. */
	readAll(): void {
		this.read = pruneRead(markRead(this.read, this.items, Date.now()), Date.now());
		try {
			localStorage.setItem(KEY, JSON.stringify(this.read));
		} catch {
			// private mode or full storage: read marks last until the page reloads
		}
	}

	/** Drops a share from the inbox (the share service forgets it too). */
	dismiss(shareId: string): void {
		this.shares = this.shares.filter((s) => s.id !== shareId);
		api.dismissInbox(shareId).catch(() => {
			// it comes back on the next refresh; nothing else to do
		});
	}
}

export const bell = new BellStore();
