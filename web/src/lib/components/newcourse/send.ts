import type { Api } from '#lib/api/client.ts';
import type { Item } from './draft.svelte.ts';

/** The calls sending one item makes. */
export type SendApi = Pick<Api, 'uploadSources' | 'addLink' | 'patchSource'>;

/**
 * Makes one staged item a source of the course, then gives it the learner's comment with the same `PATCH` the Sources
 * page saves comments with: one way a comment is checked and stored, and it reaches the agents as that source's note
 * like any other. The new source stays on the item, so trying again after only the comment failed sends the comment
 * and not a second copy of the source.
 */
export async function sendItem(a: SendApi, courseId: string, it: Item): Promise<void> {
	it.sourceId ??= (
		it.kind === 'file' ? (await a.uploadSources(courseId, [{ file: it.file, kind: it.source }]))[0] : await a.addLink(courseId, { url: it.url, title: it.title })
	).id;
	const note = it.note.trim();
	if (note) await a.patchSource(it.sourceId, { note });
}
