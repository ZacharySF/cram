// Friends (`accounts/friends/<userId>.json`, one graph per person, both sides kept in step), invites
// (`accounts/invites/<sha256 of the code>.json`) and the inbox of courses friends send each other
// (`accounts/inbox/<userId>.json`).
//
// Privacy: asking by email answers the same whether or not the address belongs to anyone, whether they let people
// find them by it, blocked you, or declined you lately; the request only shows the address you typed until they
// accept. People who don't want to be found by email (the default) are added with an invite code instead.

import { getDoc, updateDoc } from './docs';
import { HttpError } from './http';
import { hashToken, newCode, newId, normalizeCode, normalizeId } from './ids';
import { listingOf } from './profiles';
import { getMeta, isRemoved } from './store';
import { findableByEmail, getUser, toPerson, type Person, type User } from './users';

interface Graph {
	/** Friend id → since (epoch ms). */
	friends: Record<string, number>;
	/** Request id → who asked. */
	incoming: Record<string, { from: string; at: number }>;
	/**
	 * Request id → what I typed, and who it reached (`null`: no one, as far as I can ever tell: unknown, not findable,
	 * blocked me, or declined).
	 */
	outgoing: Record<string, { to: string | null; label: string; at: number }>;
	/** People I blocked → when. */
	blocked: Record<string, number>;
	/** People whose request I declined → when (they can't ask again for a while). */
	declined: Record<string, number>;
	/** When I sent each request in the last day. */
	sent: number[];
	/** My open invites: id → code hash, made, expires. */
	invites: Record<string, { hash: string; at: number; expiresAt: number }>;
}

export interface IncomingRequest {
	id: string;
	person: Person;
	at: number;
}

export interface OutgoingRequest {
	id: string;
	/** What you typed: nothing about whoever has it shows until they accept. */
	label: string;
	at: number;
}

export interface OpenInvite {
	id: string;
	at: number;
	expiresAt: number;
}

export interface Friends {
	friends: Person[];
	incoming: IncomingRequest[];
	outgoing: OutgoingRequest[];
	blocked: Person[];
	invites: OpenInvite[];
}

interface Invite {
	from: string;
	id: string;
	expiresAt: number;
}

const graphKey = (id: string) => `accounts/friends/${id}.json`;
const inviteKey = (hash: string) => `accounts/invites/${hash}.json`;
const emptyGraph = (): Graph => ({ friends: {}, incoming: {}, outgoing: {}, blocked: {}, declined: {}, sent: [], invites: {} });
/** Graphs stored before blocks, cooldowns and invites read with those empty. */
const filled = (g: Partial<Graph>): Graph => ({ ...emptyGraph(), ...g });

const DAY = 24 * 3600_000;
/** Requests one person may send in a day, and have waiting at once. */
const REQUESTS_PER_DAY = 20;
const MAX_WAITING = 50;
/** After a decline, the same person's requests reach no one for 30 days. */
const DECLINE_COOLDOWN = 30 * DAY;
const INVITE_TTL = 7 * DAY;
const MAX_INVITES = 5;

export async function graph(bucket: R2Bucket, id: string): Promise<Graph> {
	return filled((await getDoc<Partial<Graph>>(bucket, graphKey(id)))?.value ?? {});
}

export async function friendCount(bucket: R2Bucket, id: string): Promise<number> {
	return Object.keys((await graph(bucket, id)).friends).length;
}

const changeGraph = async (bucket: R2Bucket, id: string, change: (g: Graph) => Graph | undefined): Promise<Graph> =>
	filled(await updateDoc<Partial<Graph>>(bucket, graphKey(id), emptyGraph, (g) => change(filled(g))));

/** Everyone in `ids`, skipping accounts that are gone. */
async function people(bucket: R2Bucket, ids: string[]): Promise<Map<string, Person>> {
	const users = await Promise.all([...new Set(ids)].map((id) => getUser(bucket, id)));
	return new Map(users.filter((u): u is User => u !== null).map((u) => [u.id, toPerson(u)]));
}

/** `GET /v1/friends`, also what every friends write answers with. */
export async function friendsView(bucket: R2Bucket, g: Graph): Promise<Friends> {
	const incoming = Object.entries(g.incoming);
	const known = await people(bucket, [...Object.keys(g.friends), ...Object.keys(g.blocked), ...incoming.map(([, r]) => r.from)]);
	const byName = (a: Person, b: Person) => a.name.localeCompare(b.name);
	const now = Date.now();
	return {
		friends: Object.keys(g.friends).flatMap((id) => known.get(id) ?? []).sort(byName),
		incoming: incoming
			.flatMap(([id, r]) => {
				const p = known.get(r.from);
				return p ? [{ id, person: p, at: r.at }] : [];
			})
			.sort((a, b) => b.at - a.at),
		outgoing: Object.entries(g.outgoing)
			.map(([id, r]) => ({ id, label: r.label, at: r.at }))
			.sort((a, b) => b.at - a.at),
		blocked: Object.keys(g.blocked).flatMap((id) => known.get(id) ?? []).sort(byName),
		invites: Object.entries(g.invites)
			.filter(([, i]) => i.expiresAt > now)
			.map(([id, i]) => ({ id, at: i.at, expiresAt: i.expiresAt }))
			.sort((a, b) => b.at - a.at),
	};
}

const without = <T>(record: Record<string, T>, key: string): Record<string, T> => {
	const { [key]: _, ...rest } = record;
	return rest;
};

/** Makes `a` and `b` friends and drops any requests between them, on both sides. */
async function befriend(bucket: R2Bucket, a: string, b: string): Promise<Graph> {
	const now = Date.now();
	const link = (other: string) => (g: Graph): Graph => ({
		...g,
		friends: { ...g.friends, [other]: g.friends[other] ?? now },
		incoming: Object.fromEntries(Object.entries(g.incoming).filter(([, r]) => r.from !== other)),
		outgoing: Object.fromEntries(Object.entries(g.outgoing).filter(([, r]) => r.to !== other)),
	});
	await changeGraph(bucket, b, link(a));
	return changeGraph(bucket, a, link(b));
}

/** Who a request from `from` reaches, if anyone: nothing about why not ever leaves this function. */
async function reachable(bucket: R2Bucket, from: User, to: User | null): Promise<User | null> {
	if (!to || to.id === from.id) return null;
	const theirs = await graph(bucket, to.id);
	const mine = await graph(bucket, from.id);
	if (theirs.blocked[from.id] !== undefined || mine.blocked[to.id] !== undefined) return null;
	if (theirs.friends[from.id] !== undefined) return null;
	const declined = theirs.declined[from.id];
	if (declined !== undefined && Date.now() - declined < DECLINE_COOLDOWN) return null;
	return Object.values(theirs.incoming).some((r) => r.from === from.id) ? null : to;
}

/**
 * `POST /v1/friends/requests { email }`: always the same answer, the request listed under what you typed. It reaches
 * the person only when they let people find them by email and nothing stands in the way; they see who asked.
 */
export async function requestFriend(bucket: R2Bucket, me: User, body: Record<string, unknown>): Promise<Friends> {
	const { email } = body;
	if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || email.length > 320) {
		throw new HttpError(400, 'Type their whole email address.');
	}
	const label = email.trim().toLowerCase();
	const mine = await graph(bucket, me.id);
	if (Object.values(mine.outgoing).some((r) => r.label === label)) return friendsView(bucket, mine);
	const now = Date.now();
	const today = mine.sent.filter((at) => now - at < DAY);
	if (today.length >= REQUESTS_PER_DAY || Object.keys(mine.outgoing).length >= MAX_WAITING) {
		throw new HttpError(429, 'That is a lot of friend requests for one day. Try again tomorrow, or send an invite code instead.');
	}
	const to = await reachable(bucket, me, await findableByEmail(bucket, label));
	const id = newId();
	if (to) await changeGraph(bucket, to.id, (g) => ({ ...g, incoming: { ...g.incoming, [id]: { from: me.id, at: now } } }));
	const after = await changeGraph(bucket, me.id, (g) => ({
		...g,
		outgoing: { ...g.outgoing, [id]: { to: to?.id ?? null, label, at: now } },
		sent: [...g.sent.filter((at) => now - at < DAY), now],
	}));
	return friendsView(bucket, after);
}

const GONE = 'That friend request is gone. It may have been answered already.';

/** `POST /v1/friends/requests/:id/accept`. */
export async function acceptRequest(bucket: R2Bucket, me: User, rawId: string): Promise<Friends> {
	const id = normalizeId(rawId);
	const request = id ? (await graph(bucket, me.id)).incoming[id] : undefined;
	if (!request || !(await getUser(bucket, request.from))) throw new HttpError(404, GONE);
	return friendsView(bucket, await befriend(bucket, me.id, request.from));
}

/** Their request `id` to me now reaches no one, as far as they can tell (it stays in their list until they cancel). */
async function silence(bucket: R2Bucket, from: string, id: string): Promise<void> {
	await changeGraph(bucket, from, (g) => {
		const r = g.outgoing[id];
		return r && r.to !== null ? { ...g, outgoing: { ...g.outgoing, [id]: { ...r, to: null } } } : undefined;
	});
}

/** `POST /v1/friends/requests/:id/decline`: declines a request to me, or cancels one of mine. */
export async function declineRequest(bucket: R2Bucket, me: User, rawId: string): Promise<Friends> {
	const id = normalizeId(rawId);
	const mine = await graph(bucket, me.id);
	const toMe = id ? mine.incoming[id] : undefined;
	const fromMe = id ? mine.outgoing[id] : undefined;
	if (!id || (!toMe && !fromMe)) throw new HttpError(404, GONE);
	if (toMe) await silence(bucket, toMe.from, id);
	if (fromMe?.to) {
		await changeGraph(bucket, fromMe.to, (g) => (id in g.incoming ? { ...g, incoming: without(g.incoming, id) } : undefined));
	}
	const now = Date.now();
	const after = await changeGraph(bucket, me.id, (g) => ({
		...g,
		incoming: without(g.incoming, id),
		outgoing: without(g.outgoing, id),
		declined: toMe ? { ...g.declined, [toMe.from]: now } : g.declined,
	}));
	return friendsView(bucket, after);
}

/** `DELETE /v1/friends/:userId`, on both sides. */
export async function removeFriend(bucket: R2Bucket, me: User, rawId: string): Promise<Friends> {
	const id = normalizeId(rawId);
	if (id) await changeGraph(bucket, id, (g) => (me.id in g.friends ? { ...g, friends: without(g.friends, me.id) } : undefined));
	const after = await changeGraph(bucket, me.id, (g) => (id && id in g.friends ? { ...g, friends: without(g.friends, id) } : undefined));
	return friendsView(bucket, after);
}

/** Ends everything between `me` and `other` on both sides: friendship and requests either way. */
async function cut(bucket: R2Bucket, me: string, other: string): Promise<void> {
	const mine = await graph(bucket, me);
	for (const [id, r] of Object.entries(mine.incoming)) if (r.from === other) await silence(bucket, other, id);
	await changeGraph(bucket, other, (g) => ({
		...g,
		friends: without(g.friends, me),
		incoming: Object.fromEntries(Object.entries(g.incoming).filter(([, r]) => r.from !== me)),
	}));
	await changeGraph(bucket, me, (g) => ({
		...g,
		friends: without(g.friends, other),
		incoming: Object.fromEntries(Object.entries(g.incoming).filter(([, r]) => r.from !== other)),
		outgoing: Object.fromEntries(Object.entries(g.outgoing).map(([id, r]) => [id, r.to === other ? { ...r, to: null } : r])),
	}));
}

/**
 * `POST /v1/friends/blocks { userId }`: no more friendship, requests, courses or profile between you. They aren't
 * told; to them it looks like you never answer.
 */
export async function block(bucket: R2Bucket, me: User, body: Record<string, unknown>): Promise<Friends> {
	const id = typeof body.userId === 'string' ? normalizeId(body.userId) : null;
	if (!id || id === me.id) throw new HttpError(400, 'Say who to block as { userId }.');
	await cut(bucket, me.id, id);
	return friendsView(bucket, await changeGraph(bucket, me.id, (g) => ({ ...g, blocked: { ...g.blocked, [id]: g.blocked[id] ?? Date.now() } })));
}

/** `DELETE /v1/friends/blocks/:userId`. */
export async function unblock(bucket: R2Bucket, me: User, rawId: string): Promise<Friends> {
	const id = normalizeId(rawId);
	return friendsView(bucket, await changeGraph(bucket, me.id, (g) => (id && id in g.blocked ? { ...g, blocked: without(g.blocked, id) } : undefined)));
}

/** Whether either of `a` and `b` blocked the other. */
export async function blockedBetween(bucket: R2Bucket, a: string, b: string): Promise<boolean> {
	const [ga, gb] = await Promise.all([graph(bucket, a), graph(bucket, b)]);
	return ga.blocked[b] !== undefined || gb.blocked[a] !== undefined;
}

// --- Invites ---

/** `POST /v1/friends/invites` → `{ id, code, url, expiresAt }`: a code that makes whoever uses it your friend, once. */
export async function createInvite(bucket: R2Bucket, me: User, origin: string): Promise<{ id: string; code: string; url: string; expiresAt: number }> {
	const now = Date.now();
	const mine = await graph(bucket, me.id);
	const open = Object.values(mine.invites).filter((i) => i.expiresAt > now);
	if (open.length >= MAX_INVITES) throw new HttpError(429, `You have ${MAX_INVITES} invites waiting. Cancel one, or wait until one is used.`);
	const id = newId();
	const expiresAt = now + INVITE_TTL;
	let code = newCode();
	let hash = await hashToken(code);
	while (await bucket.head(inviteKey(hash))) {
		code = newCode();
		hash = await hashToken(code);
	}
	const invite: Invite = { from: me.id, id, expiresAt };
	await bucket.put(inviteKey(hash), JSON.stringify(invite), { httpMetadata: { contentType: 'application/json' } });
	await changeGraph(bucket, me.id, (g) => ({
		...g,
		invites: { ...Object.fromEntries(Object.entries(g.invites).filter(([, i]) => i.expiresAt > now)), [id]: { hash, at: now, expiresAt } },
	}));
	return { id, code, url: `${origin}/f/${code}`, expiresAt };
}

/** `DELETE /v1/friends/invites/:id`: the code stops working. */
export async function cancelInvite(bucket: R2Bucket, me: User, rawId: string): Promise<Friends> {
	const id = normalizeId(rawId);
	const invite = id ? (await graph(bucket, me.id)).invites[id] : undefined;
	if (!id || !invite) return friendsView(bucket, await graph(bucket, me.id));
	await bucket.delete(inviteKey(invite.hash));
	return friendsView(bucket, await changeGraph(bucket, me.id, (g) => ({ ...g, invites: without(g.invites, id) })));
}

const NO_INVITE = 'That invite code doesn\'t work. It may have been used, cancelled or expired; ask for a new one.';

/** `POST /v1/friends/invites/redeem { code }`: you and whoever made the code are friends. */
export async function redeemInvite(bucket: R2Bucket, me: User, body: Record<string, unknown>): Promise<Friends> {
	const code = typeof body.code === 'string' ? normalizeCode(body.code) : null;
	if (!code) throw new HttpError(400, 'Type the 8-letter invite code, like KQTM-BXPD.');
	const hash = await hashToken(code);
	const stored = await getDoc<Invite>(bucket, inviteKey(hash));
	const invite = stored?.value;
	if (!invite || invite.expiresAt < Date.now() || !(await getUser(bucket, invite.from))) throw new HttpError(404, NO_INVITE);
	if (invite.from === me.id) throw new HttpError(400, 'That\'s your own invite. Send it to the friend you want to add.');
	if (await blockedBetween(bucket, me.id, invite.from)) throw new HttpError(404, NO_INVITE);
	// Used once: whoever deletes it first gets it.
	await bucket.delete(inviteKey(hash));
	await changeGraph(bucket, invite.from, (g) => (invite.id in g.invites ? { ...g, invites: without(g.invites, invite.id) } : undefined));
	return friendsView(bucket, await befriend(bucket, me.id, invite.from));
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

/**
 * `POST /v1/inbox { to, shareId, note }`, friends only. The note is for that friend alone (it never touches the
 * share); `prebaked` is what this service read from the stored bundle, not what the sender says.
 */
export async function sendCourse(bucket: R2Bucket, me: User, body: Record<string, unknown>): Promise<{ id: string }> {
	const to = typeof body.to === 'string' ? normalizeId(body.to) : null;
	const shareId = typeof body.shareId === 'string' ? normalizeId(body.shareId) : null;
	const note = body.note ?? '';
	if (!to) throw new HttpError(400, 'Say who it\'s for as { to: userId }.');
	if (typeof body.shareId !== 'string') throw new HttpError(400, 'Say which course as { shareId }.');
	if (typeof note !== 'string' || note.length > MAX_NOTE) throw new HttpError(400, `Keep the note under ${MAX_NOTE} characters.`);
	const mine = await graph(bucket, me.id);
	if (mine.friends[to] === undefined || (await graph(bucket, to)).blocked[me.id] !== undefined) {
		throw new HttpError(403, 'You can only send courses to friends.');
	}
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
		prebaked: stored.meta.probes === true,
	};
	await updateDoc(bucket, inboxKey(to), emptyInbox, (inbox) => ({ items: [...inbox.items, item].slice(-KEPT_ITEMS) }));
	return { id: item.id };
}

/** `GET /v1/inbox`, newest first, without shares taken down since, senders who are gone, or people I blocked. */
export async function inbox(bucket: R2Bucket, me: User): Promise<Sent[]> {
	const { items } = (await getDoc<Inbox>(bucket, inboxKey(me.id)))?.value ?? emptyInbox();
	const { blocked } = await graph(bucket, me.id);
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
			return from && live.has(i.shareId) && blocked[i.from] === undefined ? [{ ...i, from }] : [];
		});
}

/** `DELETE /v1/inbox/:id`. */
export async function dismiss(bucket: R2Bucket, me: User, id: string): Promise<void> {
	await updateDoc(bucket, inboxKey(me.id), emptyInbox, (inbox) => {
		const items = inbox.items.filter((i) => i.id !== id);
		return items.length === inbox.items.length ? undefined : { items };
	});
}

/** Deleting an account: off every friend's list, requests either way gone or silenced, invites and inbox deleted. */
export async function forgetPerson(bucket: R2Bucket, me: string): Promise<void> {
	const g = await graph(bucket, me);
	for (const friend of Object.keys(g.friends)) {
		await changeGraph(bucket, friend, (x) => (me in x.friends ? { ...x, friends: without(x.friends, me) } : undefined));
	}
	for (const [id, r] of Object.entries(g.incoming)) await silence(bucket, r.from, id);
	for (const [id, r] of Object.entries(g.outgoing)) {
		if (r.to) await changeGraph(bucket, r.to, (x) => (id in x.incoming ? { ...x, incoming: without(x.incoming, id) } : undefined));
	}
	const invites = Object.values(g.invites).map((i) => inviteKey(i.hash));
	if (invites.length) await bucket.delete(invites);
	await bucket.delete([graphKey(me), inboxKey(me)]);
}
