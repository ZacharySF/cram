import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Fresh } from './fresh.ts';

/** A server whose answers arrive when the test says so, each with what it knew when it was asked. */
function slow<T>(now: () => T) {
	const answers: (() => void)[] = [];
	const read = () => {
		const { promise, resolve } = Promise.withResolvers<T>();
		const knew = now();
		answers.push(() => resolve(knew));
		return promise;
	};
	return { answers, read };
}
const soon = () => new Promise((r) => setTimeout(r));

test('an answer from before a change made here never undoes it', async () => {
	// "Use without an account" goes through while a read that still saw the old account is on its way back
	let account = 'asked';
	const shown: string[] = [];
	const server = slow(() => account);
	const fresh = new Fresh(server.read, (a) => shown.push(a));
	const reading = fresh.read();
	account = 'skipped';
	fresh.changed();
	server.answers[0]();
	await soon();
	assert.deepEqual(shown, [], 'the old answer is dropped');
	server.answers[1]();
	assert.equal(await reading, 'skipped');
	assert.deepEqual(shown, ['skipped']);
});

test('reads asked for together share one request, and a later one asks again', async () => {
	const server = slow(() => 1);
	const fresh = new Fresh(server.read, () => {});
	const both = Promise.all([fresh.read(), fresh.read()]);
	assert.equal(server.answers.length, 1);
	server.answers[0]();
	assert.deepEqual(await both, [1, 1]);
	void fresh.read();
	assert.equal(server.answers.length, 2);
});

test('a read that fails says so, and the next one tries again', async () => {
	let up = false;
	const fresh = new Fresh(async () => (up ? 'there' : Promise.reject(new Error('no answer'))), () => {});
	await assert.rejects(fresh.read(), /no answer/);
	up = true;
	assert.equal(await fresh.read(), 'there');
});
