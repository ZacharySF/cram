import { error } from '@sveltejs/kit';

/* The design lab is a dev-server page (`pnpm dev`, /design-lab); the shipped binary answers 404. */
export function load() {
	if (!import.meta.env.DEV) error(404, 'Not found');
}
