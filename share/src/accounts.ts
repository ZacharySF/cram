// Routing for accounts: signing in, `me`, profiles and their course listings, friends, invites, blocks and the inbox
// (share/README.md § Accounts). Account writes count against `ACCOUNT_LIMIT` per person and per address.

import { callback, deviceToken, endAllSessions, sessionUser, signout, startDevice } from './auth';
import { getDoc } from './docs';
import {
	acceptRequest,
	block,
	blockedBetween,
	cancelInvite,
	createInvite,
	declineRequest,
	dismiss,
	forgetPerson,
	friendCount,
	friendsView,
	graph,
	inbox,
	redeemInvite,
	removeFriend,
	requestFriend,
	sendCourse,
	unblock,
} from './friends';
import { HttpError, json, limitAccountWrites, methodNotAllowed, noContent, readJson } from './http';
import { normalizeId } from './ids';
import { deleteListing, forgetListings, profile, putListing } from './profiles';
import { deletePhoto, editUser, emailKey, googleKey, photo, photoKey, putPhoto, toMe, userKey, type User } from './users';

const TOO_MANY = 'Too many changes at once. Wait a minute and try again.';
const NO_SHARE = 'There is no share with that id.';
const NO_ONE = 'There is no one with that id.';

/** `DELETE /v1/me`: the account and everything kept for it. Shares stay up: they belong to whoever has their token. */
async function deleteAccount(bucket: R2Bucket, me: User): Promise<void> {
	await forgetPerson(bucket, me.id);
	await forgetListings(bucket, me.id);
	await endAllSessions(bucket, me.id);
	const email = await emailKey(me.email);
	if ((await getDoc<{ id: string }>(bucket, email))?.value.id === me.id) await bucket.delete(email);
	await bucket.delete([photoKey(me.id), googleKey(me.sub), userKey(me.id)]);
}

/** The account API's answer for `path`, or null when `path` isn't one of its routes. */
export async function accounts(request: Request, env: Env, url: URL, path: string): Promise<Response | null> {
	const { method } = request;
	const bucket = env.SHARES;
	const only = (allowed: string) => {
		if (!allowed.split(', ').includes(method)) methodNotAllowed(allowed);
	};

	switch (path) {
		case '/v1/auth/device':
			only('POST');
			return startDevice(request, env, url.origin);
		case '/v1/auth/device/token':
			only('POST');
			return deviceToken(request, env);
		case '/v1/auth/google/callback':
			only('GET');
			return callback(env, url);
		case '/v1/auth/signout':
			only('POST');
			return signout(request, env);
	}
	const face = /^\/v1\/users\/([^/]+)\/photo$/.exec(path);
	if (face) {
		only('GET, HEAD');
		const id = normalizeId(face[1]);
		if (!id) throw new HttpError(404, 'There is no photo here.');
		return photo(bucket, id, url);
	}

	const parts = path.split('/').slice(2);
	const [area, a, b, c] = parts;
	const known = ['me', 'users', 'friends', 'inbox'].includes(area) && parts.length <= 4;
	if (!known) return null;
	const me = await sessionUser(request, env);
	if (method !== 'GET' && method !== 'HEAD') await limitAccountWrites(request, env, me.id, TOO_MANY);

	if (area === 'me') {
		if (a === undefined) {
			only('GET, PATCH, DELETE');
			if (method === 'DELETE') {
				await deleteAccount(bucket, me);
				return noContent();
			}
			const user = method === 'PATCH' ? await editUser(bucket, me.id, await readJson(request)) : me;
			return json(toMe(user, await friendCount(bucket, me.id)));
		}
		if (a === 'photo' && b === undefined) {
			only('PUT, DELETE');
			const user = method === 'PUT' ? await putPhoto(request, bucket, me, url.origin) : await deletePhoto(bucket, me);
			return json(toMe(user, await friendCount(bucket, me.id)));
		}
		if (a === 'courses' && b !== undefined && c === undefined) {
			only('PUT, DELETE');
			const shareId = normalizeId(b);
			if (!shareId) throw new HttpError(404, NO_SHARE);
			if (method === 'DELETE') {
				await deleteListing(bucket, me, shareId);
				return noContent();
			}
			return json(await putListing(request, bucket, me, shareId, await readJson(request)));
		}
		return null;
	}
	if (area === 'users') {
		if (a === undefined || b !== undefined) return null;
		only('GET');
		const id = normalizeId(a);
		// Someone who blocked you, or whom you blocked, is no one to you.
		if (!id || (id !== me.id && (await blockedBetween(bucket, me.id, id)))) throw new HttpError(404, NO_ONE);
		return json(await profile(bucket, me, id, (await graph(bucket, id)).friends));
	}
	if (area === 'inbox') {
		if (a !== undefined) {
			if (b !== undefined) return null;
			only('DELETE');
			await dismiss(bucket, me, a);
			return noContent();
		}
		only('GET, POST');
		if (method === 'POST') return json(await sendCourse(bucket, me, await readJson(request)), 201);
		return json(await inbox(bucket, me));
	}
	// friends
	if (a === undefined) {
		only('GET');
		return json(await friendsView(bucket, await graph(bucket, me.id)));
	}
	if (a === 'requests') {
		if (b === undefined) {
			only('POST');
			return json(await requestFriend(bucket, me, await readJson(request)));
		}
		if (c !== 'accept' && c !== 'decline') return null;
		only('POST');
		return json(c === 'accept' ? await acceptRequest(bucket, me, b) : await declineRequest(bucket, me, b));
	}
	if (a === 'blocks') {
		if (c !== undefined) return null;
		if (b === undefined) {
			only('POST');
			return json(await block(bucket, me, await readJson(request)));
		}
		only('DELETE');
		return json(await unblock(bucket, me, b));
	}
	if (a === 'invites') {
		if (c !== undefined) return null;
		if (b === undefined) {
			only('POST');
			return json(await createInvite(bucket, me, url.origin), 201);
		}
		if (b === 'redeem') {
			only('POST');
			return json(await redeemInvite(bucket, me, await readJson(request)));
		}
		only('DELETE');
		return json(await cancelInvite(bucket, me, b));
	}
	if (b !== undefined) return null;
	only('DELETE');
	return json(await removeFriend(bucket, me, a));
}
