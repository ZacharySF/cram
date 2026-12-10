import { env } from 'cloudflare:test';
import { exports } from 'cloudflare:workers';
import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';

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

function bundle(m: unknown = manifest(), extra: Record<string, Uint8Array> = {}): Uint8Array {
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
	it('rejects bundles over 50 MB', () => rejects(new Uint8Array(50 * 1024 * 1024 + 1), 413, /50 MB/));
});

describe('update', () => {
	it('needs the right edit token', async () => {
		const call = client();
		const share = await create(call);
		const missing = await put(call, share.id, null, bundle());
		expect(missing.status).toBe(401);
		expect((await missing.json<{ message: string }>()).message).toMatch(/edit token/);
		expect((await put(call, share.id, 'not-the-token', bundle())).status).toBe(401);
		expect((await put(call, share.id, share.editToken.slice(0, -1) + 'A', bundle())).status).toBe(401);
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
