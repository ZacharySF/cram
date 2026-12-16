// node --test: what the design lab says is wrong with a section (check.ts), so a broken one shows itself on the page
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { LabSection } from './types.ts';
import { sectionProblems } from './check.ts';

const good = (): LabSection => ({
	id: 'home',
	title: 'Home',
	blurb: 'The first screen',
	order: 1,
	questions: [
		{ id: 'layout', title: 'Layout', ask: 'Pick one.', options: [{ id: 'A', name: 'a', preview: (() => {}) as never }, { id: 'B', name: 'b', explain: { how: ['x'], good: [], bad: [] } }] }
	]
});

test('a well-formed section has no problems', () => {
	assert.deepEqual(sectionProblems(good(), 'home'), []);
});

test('each kind of mistake is reported once', () => {
	const cases: [string, (s: LabSection) => void][] = [
		['id differs from the folder', (s) => (s.id = 'house')],
		['no questions', (s) => (s.questions = [])],
		['repeated question id', (s) => s.questions.push({ ...s.questions[0] })],
		['slash in a question id', (s) => (s.questions[0].id = 'a/b')],
		['blank ask', (s) => (s.questions[0].ask = ' ')],
		['fewer than two options', (s) => (s.questions[0].options = s.questions[0].options.slice(0, 1))],
		['repeated option id', (s) => (s.questions[0].options[1].id = 'A')],
		['blank option id', (s) => (s.questions[0].options[1].id = '')],
		['option with nothing to show', (s) => (s.questions[0].options[0].preview = undefined)],
		['more than four steps', (s) => (s.questions[0].options[1].explain!.how = ['1', '2', '3', '4', '5'])]
	];
	for (const [what, breakIt] of cases) {
		const s = good();
		breakIt(s);
		assert.equal(sectionProblems(s, 'home').length, 1, what);
	}
});
