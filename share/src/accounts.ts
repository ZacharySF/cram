// Routing for accounts: Google sign-in, `me`, profiles and their course listings, friends and the inbox
// (share/README.md § Accounts). Every write counts against `WRITE_LIMIT`.

import { callback, exchange, sessionUser, signout, start } from './auth';
import { acceptRequest, declineRequest, dismiss, friendCount, friendsView, graph, inbox, removeFriend, requestFriend, sendCourse } from './friends';
import { HttpError, json, limitWrites, methodNotAllowed, noContent, readJson } from './http';
import { normalizeId } from './ids';
import { deleteListing, profile, putListing } from './profiles';
import { editUser, toMe } from './users';

const TOO_MANY = 'Too many changes from this address. Wait a minute and try again.';
const NO_SHARE = 'There is no share with that id.';

/** The account API's answer for `path`, or null when `path` isn't one of its routes. */
export async function accounts(request: Request, env: Env, url: URL, path: string): Promise<Response | null> {
	const { method } = request;
	const bucket = env.SHARES;
	const writes = method !== 'GET' && method !== 'HEAD';
	const only = (allowed: string) => {
		if (!allowed.split(', ').includes(method)) methodNotAllowed(allowed);
	};

	switch (path) {
		case '/v1/auth/google/start':
			only('GET');
			await limitWrites(request, env, TOO_MANY);
			return start(env, url);
		case '/v1/auth/google/callback':
			only('GET');
			return callback(env, url);
		case '/v1/auth/exchange':
			only('POST');
			await limitWrites(request, env, TOO_MANY);
			return exchange(request, env);
		case '/v1/auth/signout':
			only('POST');
			return signout(request, env);
	}

	const routes = /^\/v1\/(?:me(?:\/courses\/([^/]+))?|users\/([^/]+)|friends(?:\/requests(?:\/([^/]+)\/(accept|decline))?|\/([^/]+))?|inbox(?:\/([^/]+))?)$/;
	const m = routes.exec(path);
	if (!m) return null;
	const [, listing, userId, requestId, answer, friendId, inboxId] = m;
	const me = await sessionUser(request, env);
	if (writes) await limitWrites(request, env, TOO_MANY);

	if (path === '/v1/me') {
		only('GET, PATCH');
		const user = method === 'PATCH' ? await editUser(bucket, me.id, await readJson(request)) : me;
		return json(toMe(user, await friendCount(bucket, me.id)));
	}
	if (listing !== undefined) {
		only('PUT, DELETE');
		const shareId = normalizeId(listing);
		if (!shareId) throw new HttpError(404, NO_SHARE);
		if (method === 'DELETE') {
			await deleteListing(bucket, me, shareId);
			return noContent();
		}
		return json(await putListing(request, bucket, me, shareId, await readJson(request)));
	}
	if (userId !== undefined) {
		only('GET');
		const id = normalizeId(userId);
		if (!id) throw new HttpError(404, 'There is no one with that id.');
		return json(await profile(bucket, me, id, (await graph(bucket, id)).friends));
	}
	if (path === '/v1/friends') {
		only('GET');
		return json(await friendsView(bucket, await graph(bucket, me.id)));
	}
	if (path === '/v1/friends/requests') {
		only('POST');
		return json(await requestFriend(bucket, me, await readJson(request)));
	}
	if (answer !== undefined) {
		only('POST');
		return json(answer === 'accept' ? await acceptRequest(bucket, me, requestId) : await declineRequest(bucket, me, requestId));
	}
	if (friendId !== undefined) {
		only('DELETE');
		return json(await removeFriend(bucket, me, friendId));
	}
	if (inboxId !== undefined) {
		only('DELETE');
		await dismiss(bucket, me, inboxId);
		return noContent();
	}
	only('GET, POST');
	if (method === 'POST') return json(await sendCourse(bucket, me, await readJson(request)), 201);
	return json(await inbox(bucket, me));
}
