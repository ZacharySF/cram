import { env } from 'cloudflare:test';
import { exports } from 'cloudflare:workers';
import { strToU8, zipSync, type Zippable } from 'fflate';
import { describe, expect, it } from 'vitest';
import { MAX_BUNDLE_BYTES, MAX_PART_BYTES } from '../src/bundle';
import { encode, qrPath } from '../../web/src/lib/qr';

const ORIGIN = 'https://cram.test';
let nextIp = 1;

function manifest(overrides: Record<string, unknown> = {}) {
	return {
		format: 'cram-course',
		version: 1,
		revision: 1,
		title: 'MATH 251 <script>alert(1)</script>',
		subject: 'Engineering Mathematics III',
		author: 'Michael',
		note: 'Covers everything through the final.\nStart with vectors.',
		createdAt: 1765000000000,
		counts: { units: 12, cards: 240, quizzes: 3, sources: 2, chats: 0 },
		includes: { quizzes: true, sources: false, chats: false, examDate: true },
		modules: ['Vectors & geometry', 'Partial derivatives', 'Multiple integrals'],
		...overrides,
	};
}

function bundle(m: unknown = manifest(), extra: Zippable = {}): Uint8Array {
	return zipSync({
		'manifest.json': strToU8(JSON.stringify(m)),
		'course.json': strToU8(JSON.stringify({ title: 'MATH 251', subject: '', examLabel: 'Final', examAt: 1765900000000, settings: {} })),
		'units.json': strToU8('[]'),
		...extra,
	});
}

/** Each test writes from its own address so the 20/minute write limit never couples tests. */
type Call = (path: string, init?: RequestInit) => Promise<Response>;

function client(): Call {
	const ip = `203.0.113.${nextIp++}`;
	return (path: string, init: RequestInit = {}) => {
		const headers = new Headers(init.headers);
		headers.set('CF-Connecting-IP', ip);
		return exports.default.fetch(new Request(`${ORIGIN}${path}`, { ...init, headers }));
	};
}

type Created = { id: string; revision: number; editToken: string; url: string };

async function create(call: Call, body = bundle()): Promise<Created> {
	const res = await call('/v1/shares', { method: 'POST', body, headers: { 'Content-Type': 'application/zip' } });
	expect(res.status).toBe(201);
	return res.json();
}

const put = (call: Call, id: string, token: string | null, body: Uint8Array) =>
	call(`/v1/shares/${id}`, {
		method: 'PUT',
		body,
		headers: { 'Content-Type': 'application/zip', ...(token === null ? {} : { Authorization: `Bearer ${token}` }) },
	});

describe('create', () => {
	it('stores the bundle and returns an id, token and page url', async () => {
		const call = client();
		const body = bundle();
		const share = await create(call, body);
		expect(share.id).toMatch(/^[0-9a-hjkmnp-tv-z]{10}$/);
		expect(share.revision).toBe(1);
		expect(share.editToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
		expect(share.url).toBe(`${ORIGIN}/s/${share.id}`);

		const meta = await call(`/v1/shares/${share.id}`);
		expect(meta.status).toBe(200);
		expect(meta.headers.get('Access-Control-Allow-Origin')).toBe('*');
		const info = await meta.json<Record<string, unknown>>();
		expect(info).toMatchObject({ id: share.id, revision: 1, bytes: body.byteLength, manifest: manifest() });
		expect(typeof info.updatedAt).toBe('number');
		expect(info).not.toHaveProperty('tokenHash');

		const stored = await env.SHARES.get(`shares/${share.id}/meta.json`);
		const raw = await stored!.text();
		expect(raw).not.toContain(share.editToken);

		const file = await call(`/v1/shares/${share.id}/bundle`);
		expect(file.status).toBe(200);
		expect(file.headers.get('Content-Disposition')).toMatch(/^attachment; filename="MATH 251 script alert\(1\) script\.cram"/);
		expect(file.headers.get('X-Cram-Revision')).toBe('1');
		expect(new Uint8Array(await file.arrayBuffer())).toEqual(body);
	});

	it('looks ids up case-insensitively', async () => {
		const call = client();
		const share = await create(call);
		expect((await call(`/v1/shares/${share.id.toUpperCase()}`)).status).toBe(200);
	});
});

describe('validation', () => {
	const rejects = async (body: Uint8Array, status: number, message: RegExp) => {
		const res = await client()('/v1/shares', { method: 'POST', body });
		expect(res.status).toBe(status);
		expect(res.headers.get('Content-Type')).toContain('application/json');
		expect((await res.json<{ message: string }>()).message).toMatch(message);
	};

	it('rejects bytes that are not a ZIP', () => rejects(strToU8('definitely not a zip file, just text'), 400, /not a ZIP/));
	it('rejects a truncated ZIP', () => rejects(bundle().slice(0, 60), 400, /damaged/));
	it('rejects a ZIP without a manifest', () => rejects(zipSync({ 'units.json': strToU8('[]') }), 400, /no manifest\.json/));
	it('rejects a manifest that is not JSON', () => rejects(zipSync({ 'manifest.json': strToU8('{nope') }), 400, /isn't valid JSON/));
	it('rejects another format', () => rejects(bundle(manifest({ format: 'anki' })), 400, /cram-course/));
	it('rejects a newer version than 2', () => rejects(bundle(manifest({ version: 3 })), 400, /version 3, from a newer CRAM/));
	it('accepts version 2 (a course with web links)', async () => {
		const res = await client()('/v1/shares', { method: 'POST', body: bundle(manifest({ version: 2 }), { 'links.json': strToU8('[]') }) });
		expect(res.status).toBe(201);
	});
	it('rejects a manifest missing counts', () => rejects(bundle(manifest({ counts: undefined })), 400, /counts/));
	it('rejects an empty body', () => rejects(new Uint8Array(), 400, /request body/));
	it('takes at most one part in one request', () => rejects(new Uint8Array(MAX_PART_BYTES + 1), 413, /50 MB.*in parts/));
});

describe('update', () => {
	it('needs the right edit token', async () => {
		const call = client();
		const share = await create(call);
		const missing = await put(call, share.id, null, bundle());
		expect(missing.status).toBe(401);
		expect((await missing.json<{ message: string }>()).message).toMatch(/edit token/);
		expect((await put(call, share.id, 'not-the-token', bundle())).status).toBe(401);
		const typo = share.editToken.slice(0, -1) + (share.editToken.endsWith('A') ? 'B' : 'A');
		expect((await put(call, share.id, typo, bundle())).status).toBe(401);
		expect(await (await call(`/v1/shares/${share.id}`)).json()).toMatchObject({ revision: 1 });
	});

	it('publishes a new revision with the right token', async () => {
		const call = client();
		const share = await create(call);
		const next = bundle(manifest({ revision: 2, title: 'MATH 251, revised' }));
		const res = await put(call, share.id, share.editToken, next);
		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({ id: share.id, revision: 2, url: share.url });
		const info = await (await call(`/v1/shares/${share.id}`)).json<{ revision: number; manifest: { title: string } }>();
		expect(info.revision).toBe(2);
		expect(info.manifest.title).toBe('MATH 251, revised');
	});

	it('validates the new bundle too', async () => {
		const call = client();
		const share = await create(call);
		expect((await put(call, share.id, share.editToken, strToU8('garbage, not a zip at all here'))).status).toBe(400);
	});

	it('404s for an unknown share', async () => {
		const res = await put(client(), '0000000000', 'x', bundle());
		expect(res.status).toBe(404);
	});

	it('keeps only the last 5 revisions', async () => {
		const call = client();
		const share = await create(call);
		const bodies = [bundle(manifest({ revision: 1 }))];
		for (let r = 2; r <= 7; r++) {
			const body = bundle(manifest({ revision: r }));
			bodies.push(body);
			expect((await put(call, share.id, share.editToken, body)).status).toBe(200);
		}
		const listed = await env.SHARES.list({ prefix: `shares/${share.id}/` });
		expect(listed.objects.map((o) => o.key).sort()).toEqual(
			['3', '4', '5', '6', '7'].map((r) => `shares/${share.id}/${r}.cram`).concat(`shares/${share.id}/meta.json`).sort(),
		);
		for (const r of [1, 2]) {
			const gone = await call(`/v1/shares/${share.id}/bundle?revision=${r}`);
			expect(gone.status).toBe(404);
			expect((await gone.json<{ message: string }>()).message).toMatch(/no longer kept/);
		}
		for (const r of [3, 7]) {
			const kept = await call(`/v1/shares/${share.id}/bundle?revision=${r}`);
			expect(kept.status).toBe(200);
			expect(kept.headers.get('X-Cram-Revision')).toBe(String(r));
			expect(new Uint8Array(await kept.arrayBuffer())).toEqual(bodies[r - 1]);
		}
	});
});

describe('bundle by revision', () => {
	it('serves an older revision and refuses ones that never existed', async () => {
		const call = client();
		const first = bundle(manifest({ revision: 1 }));
		const share = await create(call, first);
		const second = bundle(manifest({ revision: 2 }));
		await put(call, share.id, share.editToken, second);

		const latest = await call(`/v1/shares/${share.id}/bundle`);
		expect(latest.headers.get('X-Cram-Revision')).toBe('2');
		expect(new Uint8Array(await latest.arrayBuffer())).toEqual(second);

		const old = await call(`/v1/shares/${share.id}/bundle?revision=1`);
		expect(old.status).toBe(200);
		expect(new Uint8Array(await old.arrayBuffer())).toEqual(first);

		for (const r of ['3', '0', 'abc']) {
			expect((await call(`/v1/shares/${share.id}/bundle?revision=${r}`)).status).toBe(404);
		}
	});
});

describe('delete', () => {
	it('removes the share; the page then says so with 410', async () => {
		const call = client();
		const share = await create(call);
		const del = (token: string) => call(`/v1/shares/${share.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
		expect((await del('wrong')).status).toBe(401);
		expect((await del(share.editToken)).status).toBe(204);

		expect((await call(`/v1/shares/${share.id}`)).status).toBe(410);
		expect((await call(`/v1/shares/${share.id}/bundle`)).status).toBe(410);
		expect((await put(call, share.id, share.editToken, bundle())).status).toBe(410);

		const page = await call(`/s/${share.id}`);
		expect(page.status).toBe(410);
		expect(await page.text()).toContain('This share was removed');

		const left = await env.SHARES.list({ prefix: `shares/${share.id}/` });
		expect(left.objects.map((o) => o.key)).toEqual([`shares/${share.id}/meta.json`]);
		expect((await del(share.editToken)).status).toBe(204);
	});
});

describe('pages', () => {
	it('renders the share page with escaped text and both actions', async () => {
		const call = client();
		const share = await create(call);
		const res = await call(`/s/${share.id}`);
		expect(res.status).toBe(200);
		expect(res.headers.get('Content-Security-Policy')).toContain("script-src 'nonce-");
		const html = await res.text();
		expect(html).not.toContain('<script>alert(1)</script>');
		expect(html).toContain('MATH 251 &lt;script&gt;alert(1)&lt;/script&gt;');
		expect(html).toContain(`href="cram://import?share=${encodeURIComponent(share.url)}"`);
		expect(html).toContain(`href="http://127.0.0.1:7357/import?share=${encodeURIComponent(share.url)}"`);
		expect(html).toContain('Running CRAM in a browser instead?');
		expect(html).toContain(`href="/v1/shares/${share.id}/bundle" download`);
		expect(html).toContain('Partial derivatives');
		expect(html).toContain('Final');
		expect(html).toContain('<meta property="og:title" content="MATH 251 &lt;script&gt;');
		expect(html).toContain('https://github.com/nunera/cram');
	});

	it('draws the page link as a QR code a phone can scan', async () => {
		const call = client();
		const share = await create(call);
		const html = await (await call(`/s/${share.id}`)).text();
		const qr = encode(share.url);
		// the same modules the app's encoder draws (tested against libqrencode there), in a light quiet zone
		expect(html).toContain(`<path d="${qrPath(qr)}"`);
		expect(html).toContain(`viewBox="-4 -4 ${qr.size + 8} ${qr.size + 8}"`);
		expect(html).toContain(`aria-label="QR code for ${share.url}"`);
	});

	it('says nothing is here for unknown and malformed ids', async () => {
		const call = client();
		expect((await call('/s/0000000000')).status).toBe(404);
		const odd = await call('/s/%E0%A4%A');
		expect(odd.status).toBe(404);
		expect(await odd.text()).toContain('Nothing at this link');
	});

	it('serves the about page', async () => {
		const res = await client()('/');
		expect(res.status).toBe(200);
		expect(await res.text()).toContain('Learn it once. Keep it until the exam.');
	});
});

describe('rate limit', () => {
	it('allows 20 writes per minute from one address', async () => {
		const call = client();
		const body = bundle();
		const statuses: number[] = [];
		for (let i = 0; i < 21; i++) statuses.push((await call('/v1/shares', { method: 'POST', body })).status);
		expect(statuses.slice(0, 20).every((s) => s === 201)).toBe(true);
		expect(statuses[20]).toBe(429);
	});

	it('counts an IPv6 /64 as one address', async () => {
		const body = bundle();
		const statuses: number[] = [];
		for (let i = 0; i < 21; i++) {
			const headers = { 'CF-Connecting-IP': `2001:db8:77:1:${i.toString(16)}::1` };
			statuses.push((await exports.default.fetch(new Request(`${ORIGIN}/v1/shares`, { method: 'POST', body, headers }))).status);
		}
		expect(statuses[20]).toBe(429);
		const elsewhere = await exports.default.fetch(new Request(`${ORIGIN}/v1/shares`, { method: 'POST', body, headers: { 'CF-Connecting-IP': '2001:db8:77:2::1' } }));
		expect(elsewhere.status).toBe(201);
	});
});

// ───────────────────────────── uploads in parts ─────────────────────────────

type Started = { upload: string; token: string; partBytes: number };

async function start(call: Call, bytes: number, share?: { id: string; token: string }): Promise<Response> {
	const headers: Record<string, string> = { 'Content-Type': 'application/json' };
	if (share) headers.Authorization = `Bearer ${share.token}`;
	return call('/v1/uploads', { method: 'POST', headers, body: JSON.stringify(share ? { bytes, share: share.id } : { bytes }) });
}

async function started(call: Call, bytes: number, share?: { id: string; token: string }): Promise<Started> {
	const res = await start(call, bytes, share);
	expect(res.status).toBe(201);
	expect(res.headers.get('X-Cram-Uploads')).toBe('1');
	return res.json();
}

const sendPart = (call: Call, up: Started, n: number, body: Uint8Array, token = up.token) =>
	call(`/v1/uploads/${up.upload}/${n}`, { method: 'PUT', headers: { Authorization: `Bearer ${token}` }, body });

const finish = (call: Call, up: Started, parts: { part: number; etag: string }[], token = up.token) =>
	call(`/v1/uploads/${up.upload}/complete`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ parts }) });

/** Uploads `body` in parts of the size the service asks for; answers the completing response. */
async function uploadInParts(call: Call, body: Uint8Array, share?: { id: string; token: string }): Promise<Response> {
	const up = await started(call, body.byteLength, share);
	const parts: { part: number; etag: string }[] = [];
	for (let n = 1, at = 0; at < body.byteLength; n++, at += up.partBytes) {
		const res = await sendPart(call, up, n, body.subarray(at, at + up.partBytes));
		expect(res.status).toBe(200);
		parts.push(await res.json());
	}
	return finish(call, up, parts);
}

async function keys(id: string): Promise<string[]> {
	return (await env.SHARES.list({ prefix: `shares/${id}/` })).objects.map((o) => o.key).sort();
}

describe('uploads in parts', () => {
	it('puts a bundle bigger than one request together and serves it whole', async () => {
		const call = client();
		// A stored (uncompressed) "textbook" makes the bundle span two parts.
		const body = bundle(manifest(), { 'sources/s1/book.pdf': [new Uint8Array(MAX_PART_BYTES + 1024 * 1024).fill(7), { level: 0 }] });
		expect(body.byteLength).toBeGreaterThan(MAX_PART_BYTES);
		const up = await started(call, body.byteLength);
		expect(up.partBytes).toBe(MAX_PART_BYTES);
		const first = await sendPart(call, up, 1, body.subarray(0, MAX_PART_BYTES));
		const second = await sendPart(call, up, 2, body.subarray(MAX_PART_BYTES));
		const parts = [await first.json<{ part: number; etag: string }>(), await second.json<{ part: number; etag: string }>()];
		expect(parts.map((p) => p.part)).toEqual([1, 2]);
		const done = await finish(call, up, parts);
		expect(done.status).toBe(201);
		const share = await done.json<Created>();
		expect(share.revision).toBe(1);
		expect(share.url).toBe(`${ORIGIN}/s/${share.id}`);

		const info = await (await call(`/v1/shares/${share.id}`)).json<Record<string, unknown>>();
		expect(info).toMatchObject({ revision: 1, bytes: body.byteLength, manifest: manifest() });
		const file = await call(`/v1/shares/${share.id}/bundle`);
		expect(file.headers.get('Content-Length')).toBe(String(body.byteLength));
		expect(new Uint8Array(await file.arrayBuffer())).toEqual(body);
		expect(await env.SHARES.head(`uploads/${up.upload}.json`)).toBeNull();
	}, 60_000);

	it('needs the upload token for parts, completing and aborting', async () => {
		const call = client();
		const up = await started(call, 100);
		const wrong = await sendPart(call, up, 1, new Uint8Array(100), 'not-the-token');
		expect(wrong.status).toBe(401);
		expect(wrong.headers.get('X-Cram-Uploads')).toBe('1');
		expect((await finish(call, up, [], 'not-the-token')).status).toBe(401);
		const abort = await call(`/v1/uploads/${up.upload}`, { method: 'DELETE' });
		expect(abort.status).toBe(401);
	});

	it('enforces the limits', async () => {
		const call = client();
		expect((await start(call, MAX_BUNDLE_BYTES + 1)).status).toBe(413);
		expect((await start(call, 0)).status).toBe(400);
		const up = await started(call, MAX_PART_BYTES + 10);
		expect((await sendPart(call, up, 3, new Uint8Array(10))).status).toBe(400);
		const short = await sendPart(call, up, 2, new Uint8Array(9));
		expect(short.status).toBe(400);
		expect((await short.json<{ message: string }>()).message).toMatch(/10 bytes/);
		expect((await sendPart(call, up, 2, new Uint8Array(11))).status).toBe(400);
		// Completing with parts missing: nothing is published.
		const part = await (await sendPart(call, up, 2, new Uint8Array(10))).json<{ part: number; etag: string }>();
		expect((await finish(call, up, [part])).status).toBe(400);
	});

	it('removes what it put together when it is not a CRAM bundle', async () => {
		const call = client();
		const body = strToU8('definitely not a zip file, just text');
		const up = await started(call, body.byteLength);
		const part = await (await sendPart(call, up, 1, body)).json<{ part: number; etag: string }>();
		const res = await finish(call, up, [part]);
		expect(res.status).toBe(400);
		expect((await res.json<{ message: string }>()).message).toMatch(/not a ZIP/);
		const left = await env.SHARES.list({ prefix: 'shares/' });
		expect(left.objects.filter((o) => o.key.endsWith(`/upload-${up.upload}.cram`))).toEqual([]);
		expect(await env.SHARES.head(`uploads/${up.upload}.json`)).toBeNull();
	});

	it('aborts, cleaning up, and forgets uploads that ran out of time', async () => {
		const call = client();
		const up = await started(call, 100);
		expect((await sendPart(call, up, 1, new Uint8Array(100))).status).toBe(200);
		const abort = await call(`/v1/uploads/${up.upload}`, { method: 'DELETE', headers: { Authorization: `Bearer ${up.token}` } });
		expect(abort.status).toBe(204);
		expect(await env.SHARES.head(`uploads/${up.upload}.json`)).toBeNull();
		expect((await sendPart(call, up, 1, new Uint8Array(100))).status).toBe(404);

		const old = await started(call, 100);
		const record = await (await env.SHARES.get(`uploads/${old.upload}.json`))!.json<Record<string, unknown>>();
		await env.SHARES.put(`uploads/${old.upload}.json`, JSON.stringify({ ...record, createdAt: 0 }));
		expect((await sendPart(call, old, 1, new Uint8Array(100))).status).toBe(404);
		expect(await env.SHARES.head(`uploads/${old.upload}.json`)).toBeNull();
	});

	it('publishes a new revision in parts with the edit token, and prunes and deletes it like any other', async () => {
		const call = client();
		const share = await create(call);
		expect((await start(call, 100, { id: share.id, token: 'wrong' })).status).toBe(401);
		const unknown = await start(call, 100, { id: 'zzzzzzzzzz', token: share.editToken });
		expect(unknown.status).toBe(404);
		expect(unknown.headers.get('X-Cram-Uploads')).toBe('1');

		const body = bundle(manifest({ revision: 2 }));
		const res = await uploadInParts(call, body, { id: share.id, token: share.editToken });
		expect(res.status).toBe(200);
		expect(await res.json()).toMatchObject({ id: share.id, revision: 2 });
		const served = await call(`/v1/shares/${share.id}/bundle?revision=2`);
		expect(new Uint8Array(await served.arrayBuffer())).toEqual(body);
		expect((await call(`/v1/shares/${share.id}/bundle?revision=1`)).status).toBe(200);

		// Five more revisions: the one uploaded in parts is pruned like a numbered one.
		for (let r = 3; r <= 7; r++) expect((await put(call, share.id, share.editToken, bundle(manifest({ revision: r })))).status).toBe(200);
		expect((await keys(share.id)).filter((k) => k.includes('/upload-'))).toEqual([]);
		expect((await call(`/v1/shares/${share.id}/bundle?revision=2`)).status).toBe(404);

		const again = await uploadInParts(call, bundle(manifest({ revision: 8 })), { id: share.id, token: share.editToken });
		expect(again.status).toBe(200);
		const removed = await call(`/v1/shares/${share.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${share.editToken}` } });
		expect(removed.status).toBe(204);
		expect(await keys(share.id)).toEqual([`shares/${share.id}/meta.json`]);
	});

	it('counts each start against the upload limit, not each part', async () => {
		const call = client();
		for (let i = 0; i < 20; i++) expect((await start(call, 100)).status).toBe(201);
		expect((await start(call, 100)).status).toBe(429);
	});
});
