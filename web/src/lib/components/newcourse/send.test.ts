// node --test: staged material becomes sources with the learner's comment on them (send.ts)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Source } from '#lib/api/bindings.ts';
import type { FileItem, LinkItem } from './draft.svelte.ts';
import { sendItem, type SendApi } from './send.ts';

/** The calls the way the server answers them, with every call written down. */
function fake(failComment = 0) {
	const calls: string[] = [];
	let n = 0;
	const made = (name: string): Source => ({ id: `s${++n}`, name }) as Source;
	const a: SendApi = {
		async uploadSources(courseId, files) {
			calls.push(`upload ${courseId} ${files.map((f) => `${f.file.name}:${f.kind}`).join(',')}`);
			return files.map((f) => made(f.file.name));
		},
		async addLink(courseId, b) {
			calls.push(`link ${courseId} ${b.url} ${JSON.stringify(b.title)}`);
			return made(b.url ?? '');
		},
		async patchSource(id, patch) {
			calls.push(`patch ${id} ${JSON.stringify(patch)}`);
			if (failComment-- > 0) throw new Error('Keep the comment under 2000 characters.');
			return made(id);
		}
	};
	return { a, calls };
}

const link = (note: string): LinkItem => ({ key: 1, kind: 'link', url: 'https://youtube.com/playlist?list=PL1', host: 'youtube.com', title: 'Lectures', note, sourceId: null, status: 'added', error: '' });
const file = (note: string): FileItem => ({ key: 2, kind: 'file', file: new File(['x'], 'ch3.pdf'), source: 'textbook', photo: null, note, sourceId: null, status: 'added', error: '' });

test('a link with a comment becomes a source with that comment, by the call the Sources page saves comments with', async () => {
	const { a, calls } = fake();
	await sendItem(a, 'c1', link('  Only the RISC-V videos  '));
	assert.deepEqual(calls, ['link c1 https://youtube.com/playlist?list=PL1 "Lectures"', 'patch s1 {"note":"Only the RISC-V videos"}']);
});

test('a file with a comment gets it on its own source', async () => {
	const { a, calls } = fake();
	await sendItem(a, 'c1', file('Chapter 3 is the exam'));
	assert.deepEqual(calls, ['upload c1 ch3.pdf:textbook', 'patch s1 {"note":"Chapter 3 is the exam"}']);
});

test('no comment, or only spaces, is no extra call', async () => {
	const { a, calls } = fake();
	await sendItem(a, 'c1', link(''));
	await sendItem(a, 'c1', file('  \n '));
	assert.deepEqual(calls, ['link c1 https://youtube.com/playlist?list=PL1 "Lectures"', 'upload c1 ch3.pdf:textbook']);
});

test('when only the comment failed, trying again sends the comment and not a second copy of the source', async () => {
	const { a, calls } = fake(1);
	const it = file('Chapter 3 is the exam');
	await assert.rejects(sendItem(a, 'c1', it), /under 2000/);
	await sendItem(a, 'c1', it);
	assert.deepEqual(calls, ['upload c1 ch3.pdf:textbook', 'patch s1 {"note":"Chapter 3 is the exam"}', 'patch s1 {"note":"Chapter 3 is the exam"}']);
});
