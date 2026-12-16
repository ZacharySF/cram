// node --test: the design lab's answer state (answers.ts): picking, progress, the next open question, which
// sections show, and which copy of the answers wins on load
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { LabAnswer, LabResponses } from '../../api/bindings.ts';
import type { LabSection } from './types.ts';
import { answerKey, isAnswered, merge, nextUnanswered, pick, progress, sectionProgress, setMore, setNote, visibleSections } from './answers.ts';

const section = (id: string, order: number, questions: string[]): LabSection => ({
	id,
	title: id,
	blurb: '',
	order,
	questions: questions.map((q) => ({ id: q, title: q, ask: '', options: [{ id: 'A', name: 'a' }, { id: 'B', name: 'b' }, { id: 'C', name: 'c' }] }))
});

const answer = (over: Partial<LabAnswer> = {}): LabAnswer => ({ picked: [], note: '', more: false, at: 0, ...over });

test('a single-pick question holds one option: picking another replaces it, picking it again clears it', () => {
	let a = pick(undefined, 'A', false, 1);
	assert.deepEqual(a.picked, ['A']);
	assert.equal(a.at, 1);
	a = pick(a, 'B', false, 2);
	assert.deepEqual(a.picked, ['B']);
	a = pick(a, 'B', false, 3);
	assert.deepEqual(a.picked, []);
	assert.equal(a.at, 3);
});

test('a multi-pick question gathers options to mix and drops one on a second click', () => {
	let a = pick(undefined, 'A', true, 1);
	a = pick(a, 'C', true, 2);
	assert.deepEqual(a.picked, ['A', 'C']);
	a = pick(a, 'A', true, 3);
	assert.deepEqual(a.picked, ['C']);
});

test('picking never touches the note, and "show me more" and picks rule each other out', () => {
	let a = setNote(undefined, 'bigger type', 1);
	a = pick(a, 'A', false, 2);
	assert.equal(a.note, 'bigger type');
	a = setMore(a, true, 3);
	assert.deepEqual(a.picked, []);
	assert.equal(a.more, true);
	assert.equal(a.note, 'bigger type');
	a = pick(a, 'B', true, 4);
	assert.equal(a.more, false);
	assert.deepEqual(a.picked, ['B']);
});

test('the answer functions never change the answer they were given', () => {
	const a = answer({ picked: ['A'] });
	pick(a, 'B', true, 1);
	setMore(a, true, 1);
	setNote(a, 'x', 1);
	assert.deepEqual(a, answer({ picked: ['A'] }));
});

test('any response counts as answered: a pick, "show me more" or a note', () => {
	assert.equal(isAnswered(undefined), false);
	assert.equal(isAnswered(answer()), false);
	assert.equal(isAnswered(answer({ note: '   ' })), false);
	assert.equal(isAnswered(answer({ picked: ['A'] })), true);
	assert.equal(isAnswered(answer({ more: true })), true);
	assert.equal(isAnswered(answer({ note: 'neither' })), true);
});

test('progress counts answered questions per section and overall, ignoring answers to other questions', () => {
	const s1 = section('home', 1, ['a', 'b', 'c']);
	const s2 = section('sync', 2, ['x']);
	const answers = {
		[answerKey('home', 'a')]: answer({ picked: ['A'] }),
		[answerKey('home', 'c')]: answer(),
		[answerKey('sync', 'x')]: answer({ more: true }),
		[answerKey('gone', 'q')]: answer({ picked: ['A'] })
	};
	assert.deepEqual(sectionProgress(s1, answers), { answered: 1, total: 3 });
	assert.deepEqual(sectionProgress(s2, answers), { answered: 1, total: 1 });
	assert.deepEqual(progress([s1, s2], answers), { answered: 2, total: 4 });
	assert.deepEqual(progress([], answers), { answered: 0, total: 0 });
});

test('next unanswered goes forward from where you are, wraps to the start, and is null when all are answered', () => {
	const s1 = section('home', 1, ['a', 'b', 'c']);
	const s2 = section('sync', 2, ['x', 'y']);
	const all = [s1, s2];
	const answers: Record<string, LabAnswer> = { 'home/b': answer({ picked: ['A'] }), 'sync/x': answer({ picked: ['B'] }) };
	assert.equal(nextUnanswered(all, answers), 'home/a', 'from nowhere: the first open one');
	assert.equal(nextUnanswered(all, answers, 'home/a'), 'home/c', 'skips answered ones');
	assert.equal(nextUnanswered(all, answers, 'home/c'), 'sync/y', 'into the next section');
	assert.equal(nextUnanswered(all, answers, 'sync/y'), 'home/a', 'wraps around');
	assert.equal(nextUnanswered(all, answers, 'nowhere/q'), 'home/a', 'an unknown place starts at the top');
	assert.equal(nextUnanswered(all, { ...answers, 'home/a': answer({ more: true }), 'home/c': answer({ note: 'x' }) }, 'home/a'), 'sync/y');
	assert.equal(nextUnanswered(all, answers, 'home/c'), 'sync/y');
	const done = Object.fromEntries(['home/a', 'home/b', 'home/c', 'sync/x', 'sync/y'].map((k) => [k, answer({ picked: ['A'] })]));
	assert.equal(nextUnanswered(all, done), null);
	assert.equal(nextUnanswered(all, done, 'home/b'), null);
	assert.equal(nextUnanswered(all, { ...done, 'home/b': answer() }, 'home/b'), 'home/b', 'only the current one is open');
});

test('sections sort by order; samples starting with _ show only while no real section exists', () => {
	const samples = [section('_sample-system', 2, ['q']), section('_sample-visual', 1, ['q'])];
	assert.deepEqual(visibleSections(samples).map((s) => s.id), ['_sample-visual', '_sample-system']);
	const real = [section('sync', 5, ['q']), section('home', 1, ['q']), section('alpha', 5, ['q'])];
	assert.deepEqual(visibleSections([...samples, ...real]).map((s) => s.id), ['home', 'alpha', 'sync'], 'ties by id');
	assert.deepEqual(visibleSections([]), []);
});

test('on load the server copy wins, except answers this browser changed later, which go back to the server', () => {
	const doc = (updatedAt: number, done: boolean, answers: Record<string, LabAnswer>): LabResponses => ({ updatedAt, done, answers });
	const server = doc(10, false, { 'home/a': answer({ picked: ['A'], at: 9 }), 'home/b': answer({ picked: ['B'], at: 4 }) });
	assert.deepEqual(merge(server, doc(5, true, { 'home/a': answer({ picked: ['B'], at: 5 }) })), { use: server, resave: false }, 'older here');
	assert.deepEqual(merge(server, server), { use: server, resave: false });
	const later = merge(server, doc(12, true, { 'home/b': answer({ more: true, at: 11 }), 'sync/x': answer({ note: 'hm', at: 12 }) }));
	assert.equal(later.resave, true);
	assert.deepEqual(later.use, {
		updatedAt: 12,
		done: true,
		answers: { 'home/a': answer({ picked: ['A'], at: 9 }), 'home/b': answer({ more: true, at: 11 }), 'sync/x': answer({ note: 'hm', at: 12 }) }
	});
	assert.deepEqual(merge(server, null), { use: server, resave: false });
	const mirror = doc(12, false, { 'home/a': answer({ picked: ['B'], at: 12 }) });
	assert.deepEqual(merge(null, mirror), { use: mirror, resave: false }, 'server away: the mirror, nothing to send yet');
	assert.deepEqual(merge(null, null), { use: { updatedAt: 0, done: false, answers: {} }, resave: false });
	const fresh = doc(3, false, { 'home/a': answer({ picked: ['C'], at: 2 }) });
	assert.deepEqual(merge(doc(0, false, {}), fresh).use.answers, fresh.answers, 'nothing saved yet: all of this browser’s');
});
