import { boot } from '#lib/api/client.ts';

// A static SPA served by the local `cram` binary: no server rendering, no prerendering.
export const ssr = false;
export const prerender = false;

export async function load() {
	await boot();
	return {};
}
