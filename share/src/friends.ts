// Friends (`accounts/friends/<userId>.json`, one graph per person, both sides kept in step) and the inbox of courses
// friends send each other (`accounts/inbox/<userId>.json`).

import { updateDoc, getDoc } from './docs';
import { HttpError } from './http';
import { newId, normalizeId } from './ids';
import { listingOf } from './profiles';
import { getMeta, isRemoved } from './store';
import { getUser, toPerson, userByEmail, type Person, type User } from './users';

interface Graph {
	/** Friend id → since (epoch ms). */
	friends: Record<string, number>;
	/** Request id → who asked. */
	incoming: Record<string, { from: string; at: number }>;
	/** Request id → who I asked. */
	outgoing: Record<string, { to: string; at: number }>;
}

export interface FriendRequest {
	id: string;
	person: Person;
	at: number;
}

export interface Friends {
	friends: Person[];
	incoming: FriendRequest[];
	outgoing: FriendRequest[];
}

const graphKey = (id: string) => `accounts/friends/${id}.json`;
const emptyGraph = (): Graph => ({ friends: {}, incoming: {}, outgoing: {} });

export async function graph(bucket: R2Bucket, id: string): Promise<Graph> {
	return (await getDoc<Graph>(bucket, graphKey(id)))?.value ?? emptyGraph();
}

export async function friendCount(bucket: R2Bucket, id: string): Promise<number> {
	return Object.keys((await graph(bucket, id)).friends).length;
}

const changeGraph = (bucket: R2Bucket, id: string, change: (g: Graph) => Graph | undefined) => updateDoc(bucket, graphKey(id), emptyGraph, change);

/** Everyone in `ids`, skipping accounts that are gone. */
async function people(bucket: R2Bucket, ids: string[]): Promise<Map<string, Person>> {
	const users = await Promise.all([...new Set(ids)].map((id) => getUser(bucket, id)));
	return new Map(users.filter((u): u is User => u !== null).map((u) => [u.id, toPerson(u)]));
}

/** `GET /v1/friends`, also what every friends write answers with. */
export async function friendsView(bucket: R2Bucket, g: Graph): Promise<Friends> {
	const incoming = Object.entries(g.incoming);
	const outgoing = Object.entries(g.outgoing);
	const known = await people(bucket, [...Object.keys(g.friends), ...incoming.map(([, r]) => r.from), ...outgoing.map(([, r]) => r.to)]);
	const requests = (list: [string, { at: number }, string][]): FriendRequest[] =>
		list
			.flatMap(([id, r, who]) => {
				const p = known.get(who);
				return p ? [{ id, person: p, at: r.at }] : [];
			})
			.sort((a, b) => b.at - a.at);
	return {
		friends: Object.keys(g.friends)
			.flatMap((id) => known.get(id) ?? [])
			.sort((a, b) => a.name.localeCompare(b.name)),
		incoming: requests(incoming.map(([id, r]) => [id, r, r.from])),
		outgoing: requests(outgoing.map(([id, r]) => [id, r, r.to])),
	};
}

/** Makes `a` and `b` friends and drops any requests between them, on both sides. */
async function befriend(bucket: R2Bucket, a: string, b: string): Promise<Graph> {
	const now = Date.now();
	const link = (other: string) => (g: Graph): Graph => ({
		friends: { ...g.friends, [other]: g.friends[other] ?? now },
		incoming: Object.fromEntries(Object.entries(g.incoming).filter(([, r]) => r.from !== other)),
		outgoing: Object.fromEntries(Object.entries(g.outgoing).filter(([, r]) => r.to !== other)),
	});
	await changeGraph(bucket, b, link(a));
	return changeGraph(bucket, a, link(b));
}

/** `POST /v1/friends/requests { email }`: asks; asking someone who already asked you accepts theirs. */
export async function requestFriend(bucket: R2Bucket, me: User, body: Record<string, unknown>): Promise<Friends> {
	const { email } = body;
	if (typeof email !== 'string' || !email.includes('@') || email.length > 320) throw new HttpError(400, 'Send the email address as { email }.');
	const them = await userByEmail(bucket, email);
	if (!them) throw new HttpError(404, 'No one with that email uses CRAM yet');
	if (them.id === me.id) throw new HttpError(400, 'That\'s your own email.');
	const mine = await graph(bucket, me.id);
	if (mine.friends[them.id] !== undefined) throw new HttpError(409, `You and ${them.name} are already friends.`);
	if (Object.values(mine.incoming).some((r) => r.from === them.id)) return friendsView(bucket, await befriend(bucket, me.id, them.id));
	if (Object.values(mine.outgoing).some((r) => r.to === them.id)) return friendsView(bucket, mine);

	const id = newId();
	const at = Date.now();
	await changeGraph(bucket, them.id, (g) => ({ ...g, incoming: { ...g.incoming, [id]: { from: me.id, at } } }));
	const after = await changeGraph(bucket, me.id, (g) => ({ ...g, outgoing: { ...g.outgoing, [id]: { to: them.id, at } } }));
	return friendsView(bucket, after);
}

const GONE = 'That friend request is gone. It may have been answered already.';

/** `POST /v1/friends/requests/:id/accept`. */
export async function acceptRequest(bucket: R2Bucket, me: User, rawId: string): Promise<Friends> {
	const id = normalizeId(rawId);
	const request = id ? (await graph(bucket, me.id)).incoming[id] : undefined;
	if (!request) throw new HttpError(404, GONE);
	return friendsView(bucket, await befriend(bucket, me.id, request.from));
}

const without = <T>(record: Record<string, T>, key: string): Record<string, T> | undefined => {
	if (!(key in record)) return undefined;
	const { [key]: _, ...rest } = record;
	return rest;
};

/** `POST /v1/friends/requests/:id/decline`: ignores a request to me, or takes back one of mine. */
export async function declineRequest(bucket: R2Bucket, me: User, rawId: string): Promise<Friends> {
	const id = normalizeId(rawId);
	const mine = await graph(bucket, me.id);
	const toMe = id ? mine.incoming[id] : undefined;
	const fromMe = id ? mine.outgoing[id] : undefined;
	if (!id || (!toMe && !fromMe)) throw new HttpError(404, GONE);
	if (toMe) {
		await changeGraph(bucket, toMe.from, (g) => {
			const outgoing = without(g.outgoing, id);
			return outgoing && { ...g, outgoing };
		});
	} else {
		await changeGraph(bucket, fromMe!.to, (g) => {
			const incoming = without(g.incoming, id);
			return incoming && { ...g, incoming };
		});
	}
	const after = await changeGraph(bucket, me.id, (g) => ({ ...g, incoming: without(g.incoming, id) ?? g.incoming, outgoing: without(g.outgoing, id) ?? g.outgoing }));
	return friendsView(bucket, after);
}

/** `DELETE /v1/friends/:userId`, on both sides. */
export async function removeFriend(bucket: R2Bucket, me: User, rawId: string): Promise<Friends> {
	const id = normalizeId(rawId);
	if (id) {
		await changeGraph(bucket, id, (g) => {
			const friends = without(g.friends, me.id);
			return friends && { ...g, friends };
		});
	}
	const after = await changeGraph(bucket, me.id, (g) => {
		const friends = id ? without(g.friends, id) : undefined;
		return friends && { ...g, friends };
	});
	return friendsView(bucket, after);
}

// --- Inbox ---

interface Item {
	id: string;
	from: string;
	shareId: string;
	code: string;
	title: string;
	note: string;
	at: number;
	prebaked: boolean;
}

export interface Sent extends Omit<Item, 'from'> {
	from: Person;
}

interface Inbox {
	/** Oldest first. */
	items: Item[];
}

const inboxKey = (id: string) => `accounts/inbox/${id}.json`;
const emptyInbox = (): Inbox => ({ items: [] });
const KEPT_ITEMS = 100;
const MAX_NOTE = 1000;
const NO_SHARE = 'There is no share with that id.';

/** `POST /v1/inbox { to, shareId, note }`, friends only. */
export async function sendCourse(bucket: R2Bucket, me: User, body: Record<string, unknown>): Promise<{ id: string }> {
	const to = typeof body.to === 'string' ? normalizeId(body.to) : null;
	const shareId = typeof body.shareId === 'string' ? normalizeId(body.shareId) : null;
	const note = body.note ?? '';
	if (!to) throw new HttpError(400, 'Say who it\'s for as { to: userId }.');
	if (typeof body.shareId !== 'string') throw new HttpError(400, 'Say which course as { shareId }.');
	if (typeof note !== 'string' || note.length > MAX_NOTE) throw new HttpError(400, `Keep the note under ${MAX_NOTE} characters.`);
	if ((await graph(bucket, me.id)).friends[to] === undefined) throw new HttpError(403, 'You can only send courses to friends.');
	const stored = shareId ? await getMeta(bucket, shareId) : null;
	if (!shareId || !stored) throw new HttpError(404, NO_SHARE);
	if (isRemoved(stored.meta)) throw new HttpError(410, 'This share was removed by the person who published it.');
	const { manifest } = stored.meta;
	// The sender's profile names the course best; a share nobody listed falls back to its manifest.
	const listing = await listingOf(bucket, shareId);
	const item: Item = {
		id: newId(),
		from: me.id,
		shareId,
		code: listing?.code ?? manifest.subject,
		title: listing?.title ?? manifest.title,
		note: note.trim(),
		at: Date.now(),
		prebaked: (manifest.includes as unknown as Record<string, unknown>).probes === true,
	};
	await updateDoc(bucket, inboxKey(to), emptyInbox, (inbox) => ({ items: [...inbox.items, item].slice(-KEPT_ITEMS) }));
	return { id: item.id };
}

/** `GET /v1/inbox`, newest first, without shares taken down since or senders who are gone. */
export async function inbox(bucket: R2Bucket, me: User): Promise<Sent[]> {
	const { items } = (await getDoc<Inbox>(bucket, inboxKey(me.id)))?.value ?? emptyInbox();
	const senders = await people(bucket, items.map((i) => i.from));
	const shareIds = [...new Set(items.map((i) => i.shareId))];
	const live = new Set((await Promise.all(shareIds.map(async (id) => {
		const stored = await getMeta(bucket, id);
		return stored && !isRemoved(stored.meta) ? id : null;
	}))).filter((id) => id !== null));
	return items
		.toReversed()
		.flatMap((i) => {
			const from = senders.get(i.from);
			return from && live.has(i.shareId) ? [{ ...i, from }] : [];
		});
}

/** `DELETE /v1/inbox/:id`. */
export async function dismiss(bucket: R2Bucket, me: User, id: string): Promise<void> {
	await updateDoc(bucket, inboxKey(me.id), emptyInbox, (inbox) => {
		const items = inbox.items.filter((i) => i.id !== id);
		return items.length === inbox.items.length ? undefined : { items };
	});
}
