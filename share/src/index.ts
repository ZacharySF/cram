// CRAM share service: course bundles behind unlisted links, and the accounts around them (docs/sharing.md § Share
// service).

import { accounts } from './accounts';
import { linkForm, linkSubmit } from './auth';
import { bytesSource, MAX_PART_BYTES, readBundle, sizeWords } from './bundle';
import { CORS_READ, HttpError, json, limitUploads, methodNotAllowed, noContent } from './http';
import { newId, normalizeCode, normalizeId } from './ids';
import { aboutPage, invitePage, notFoundPage, privacyPage, removedPage, sharePage } from './pages';
import { unlistShare } from './profiles';
import { firstRevision, liveShare, NOT_FOUND, nextRevision, readBody, requireToken, TOO_MANY_UPLOADS } from './shares';
import {
	bundleKey,
	deleteRevisions,
	getMeta,
	isRemoved,
	putBundle,
	putMeta,
	revisionKey,
	shareExists,
} from './store';
import { uploads } from './uploads';

const overOneRequest = () =>
	new HttpError(413, `This bundle is over ${sizeWords(MAX_PART_BYTES)}, the most one request takes. Send it in parts (POST /v1/uploads).`);

async function create(request: Request, env: Env, origin: string): Promise<Response> {
	await limitUploads(request, env, TOO_MANY_UPLOADS);
	const body = await readBody(request, MAX_PART_BYTES, overOneRequest);
	const info = await readBundle(bytesSource(body));
	let id = newId();
	while (await shareExists(env.SHARES, id)) id = newId();
	await putBundle(env.SHARES, id, 1, body);
	return firstRevision(env, id, info, body.byteLength, null, origin);
}

async function update(request: Request, env: Env, id: string, origin: string): Promise<Response> {
	await limitUploads(request, env, TOO_MANY_UPLOADS);
	const live = await liveShare(env, id);
	await requireToken(request, live.meta.tokenHash);
	const body = await readBody(request, MAX_PART_BYTES, overOneRequest);
	const info = await readBundle(bytesSource(body));
	const revision = live.meta.revision + 1;
	// Conditional too: a concurrent publisher that already wrote this revision gets a 409.
	await putBundle(env.SHARES, id, revision, body);
	try {
		return await nextRevision(env, id, live, info, body.byteLength, null, origin);
	} catch (e) {
		// meta.json moved on (removed meanwhile): this revision will never be served.
		await env.SHARES.delete(bundleKey(id, revision));
		throw e;
	}
}

async function remove(request: Request, env: Env, id: string): Promise<Response> {
	const stored = await getMeta(env.SHARES, id);
	if (!stored) throw new HttpError(404, NOT_FOUND);
	await requireToken(request, stored.meta.tokenHash);
	if (!isRemoved(stored.meta)) {
		await putMeta(env.SHARES, id, { removedAt: Date.now(), tokenHash: stored.meta.tokenHash }, stored.etag);
		await deleteRevisions(env.SHARES, id);
	}
	await unlistShare(env.SHARES, id);
	return noContent();
}

async function info(env: Env, id: string): Promise<Response> {
	const { meta } = await liveShare(env, id);
	return json({ id, revision: meta.revision, updatedAt: meta.updatedAt, bytes: meta.bytes, manifest: meta.manifest });
}

/** `title.cram`, made safe for a quoted header value, plus the UTF-8 form for browsers that read it. */
function disposition(title: string): string {
	const base = title.replace(/[\u0000-\u001f\u007f"\\/:*?<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) || 'course';
	const ascii = base.replace(/[^\x20-\x7e]/g, '_');
	return `attachment; filename="${ascii}.cram"; filename*=UTF-8''${encodeURIComponent(`${base}.cram`)}`;
}

async function bundle(env: Env, id: string, url: URL): Promise<Response> {
	const { meta } = await liveShare(env, id);
	const asked = url.searchParams.get('revision');
	let revision = meta.revision;
	if (asked !== null) {
		if (!/^\d+$/.test(asked) || Number(asked) < 1 || Number(asked) > meta.revision) {
			throw new HttpError(404, `This share has revisions 1 to ${meta.revision}; there is no revision ${asked}.`);
		}
		revision = Number(asked);
	}
	const obj = await env.SHARES.get(revisionKey(meta, id, revision));
	if (!obj) throw new HttpError(404, `Revision ${revision} is no longer kept (only the last 5 are). The latest is ${meta.revision}.`);
	return new Response(obj.body, {
		headers: {
			...CORS_READ,
			'Content-Type': 'application/zip',
			'Content-Length': String(obj.size),
			'Content-Disposition': disposition(meta.manifest.title),
			'X-Cram-Revision': String(revision),
			// A numbered revision never changes; "latest" does.
			'Cache-Control': asked === null ? 'no-cache' : 'public, max-age=3600',
		},
	});
}

async function page(env: Env, rawId: string, origin: string): Promise<Response> {
	const id = normalizeId(rawId);
	const stored = id ? await getMeta(env.SHARES, id) : null;
	if (!id || !stored) return notFoundPage(origin, `/s/${rawId}`);
	if (isRemoved(stored.meta)) return removedPage(origin, id);
	return sharePage(origin, id, stored.meta);
}

async function api(request: Request, env: Env, url: URL): Promise<Response> {
	const path = url.pathname.replace(/\/+$/, '');
	const { method } = request;
	if (method === 'OPTIONS') return noContent();
	if (path === '/v1/shares') {
		if (method !== 'POST') methodNotAllowed('POST');
		return create(request, env, url.origin);
	}
	if (path === '/v1/uploads' || path.startsWith('/v1/uploads/')) return uploads(request, env, url.origin, path);
	const m = /^\/v1\/shares\/([^/]+)(\/bundle)?$/.exec(path);
	if (!m) {
		const answer = await accounts(request, env, url, path);
		if (answer) return answer;
		throw new HttpError(404, 'Nothing here. The API lives under /v1/shares, /v1/uploads, /v1/auth, /v1/me, /v1/users, /v1/friends and /v1/inbox.');
	}
	const id = normalizeId(m[1]);
	if (!id) throw new HttpError(404, NOT_FOUND);
	if (m[2]) {
		if (method !== 'GET' && method !== 'HEAD') methodNotAllowed('GET');
		return bundle(env, id, url);
	}
	switch (method) {
		case 'GET':
		case 'HEAD':
			return info(env, id);
		case 'PUT':
			return update(request, env, id, url.origin);
		case 'DELETE':
			return remove(request, env, id);
		default:
			methodNotAllowed('GET, PUT, DELETE');
	}
}

async function route(request: Request, env: Env): Promise<Response> {
	const url = new URL(request.url);
	if (url.pathname === '/v1' || url.pathname.startsWith('/v1/')) return api(request, env, url);
	const path = url.pathname.replace(/\/+$/, '') || '/';
	if (path === '/link') {
		if (request.method === 'POST') return linkSubmit(request, env, url);
		if (request.method !== 'GET' && request.method !== 'HEAD') methodNotAllowed('GET, POST');
		return linkForm(url.origin);
	}
	if (request.method !== 'GET' && request.method !== 'HEAD') methodNotAllowed('GET');
	if (path === '/') return aboutPage(url.origin);
	if (path === '/privacy') return privacyPage(url.origin);
	const s = /^\/s\/([^/]+)$/.exec(path);
	if (s) return page(env, s[1], url.origin);
	const f = /^\/f\/([^/]+)$/.exec(path);
	let code: string | null = null;
	try {
		code = f ? normalizeCode(decodeURIComponent(f[1])) : null;
	} catch {
		// a malformed %-escape: not an invite
	}
	if (code) return invitePage(url.origin, code);
	return notFoundPage(url.origin, url.pathname);
}

export default {
	async fetch(request, env): Promise<Response> {
		try {
			return await route(request, env);
		} catch (e) {
			if (e instanceof HttpError) return json({ message: e.message }, e.status, e.headers);
			console.error(e);
			return json({ message: 'Something went wrong on the share service. Try again in a minute.' }, 500);
		}
	},
} satisfies ExportedHandler<Env>;
