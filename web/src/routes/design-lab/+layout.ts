import { error } from '@sveltejs/kit';

/* The design labs (/design-lab and the earlier rounds at /design-lab/earlier) are dev-server pages (`pnpm dev`); the
 * shipped binary answers 404. */
export function load() {
	if (!import.meta.env.DEV) error(404, 'Not found');
}
