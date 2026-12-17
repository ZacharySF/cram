/**
 * A course's settings page in sections (routes/c/[id]/(shell)/settings): an index on the left, one section showing.
 * The section is the URL's hash (`/c/<id>/settings#sharing`), so a link can open any of them. `save` marks the
 * sections the page's one Save sends; the others save on their own as soon as they change. `more` starts the quieter
 * group under the first few.
 */

export const SECTIONS = [
	{ id: 'general', name: 'General', save: true },
	{ id: 'exam', name: 'Exam', save: true },
	{ id: 'study', name: 'How you study', save: true },
	{ id: 'voice', name: 'Voice', save: false },
	{ id: 'sharing', name: 'Sharing', save: false },
	{ id: 'look', name: 'Look', save: false },
	{ id: 'sessions', name: 'Sessions', save: true, more: true },
	{ id: 'memory', name: 'Memory', save: true },
	{ id: 'unlocking', name: 'Unlocking', save: true },
	{ id: 'agents', name: 'Agents', save: true },
	{ id: 'device', name: 'This device', save: false },
	{ id: 'account', name: 'Account', save: false },
	{ id: 'delete', name: 'Delete course', save: false }
] as const satisfies readonly { id: string; name: string; save: boolean; more?: boolean }[];

export type SectionId = (typeof SECTIONS)[number]['id'];

/** The section a URL hash (`#exam`, with or without the `#`, any case) opens; the first for none or an unknown one. */
export function sectionFromHash(hash: string): SectionId {
	const id = hash.replace(/^#/, '').toLowerCase();
	return SECTIONS.find((s) => s.id === id)?.id ?? SECTIONS[0].id;
}

/** The link to a section, from the settings page. */
export const sectionHref = (id: SectionId) => `#${id}`;

/** The sections whose values in `now` differ from `saved` (each keyed by section), in `saved`'s order. */
export function changedSections<K extends string>(saved: Record<K, unknown>, now: Record<K, unknown>): K[] {
	return (Object.keys(saved) as K[]).filter((k) => JSON.stringify(saved[k]) !== JSON.stringify(now[k]));
}
