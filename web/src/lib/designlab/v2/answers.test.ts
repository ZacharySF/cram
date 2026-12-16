// node --test: the design lab's answer state (answers.ts): picking, comments and pins, progress, the next open
// question, which sections show, and which copy of the answers wins on load
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { LabAnswer, LabComment, LabResponses } from '../../api/bindings.ts';
import type { LabSection } from './types.ts';
import {
	addPin,
	answerKey,
	commentLines,
	editComment,
	fraction,
	isAnswered,
	merge,
	nextUnanswered,
	optionComment,
	pick,
	pins,
	place,
	progress,
	removeComment,
	sectionProgress,
	setMore,
	setNote,
	setOptionComment,
	visibleSections
} from './answers.ts';

const section = (id: string, order: number, questions: string[]): LabSection => ({
	id,
	title: id,
	blurb: '',
	order,
	questions: questions.map((q) => ({ id: q, title: q, ask: '', options: [{ id: 'A', name: 'a' }, { id: 'B', name: 'b' }, { id: 'C', name: 'c' }] }))
});

const answer = (over: Partial<LabAnswer> = {}): LabAnswer => ({ picked: [], note: '', more: false, at: 0, comments: [], ...over });
const pinned = (option: string, x: number, y: number, text: string, at = 1): LabComment => ({ option, x, y, text, at });
const onOption = (option: string, text: string, at = 1): LabComment => ({ option, x: null, y: null, text, at });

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
	const a = answer({ picked: ['A'], comments: [pinned('A', 0.5, 0.5, 'hm'), onOption('B', 'nice')] });
	const copy = structuredClone(a);
	pick(a, 'B', true, 1);
	setMore(a, true, 1);
	setNote(a, 'x', 1);
	addPin(a, 'A', 0.1, 0.1, 'new', 1);
	editComment(a, 0, 'changed', 1);
	removeComment(a, 0, 1);
	setOptionComment(a, 'B', 'other', 1);
	assert.deepEqual(a, copy);
});

test('any response counts as answered: a pick, "show me more", a note or a comment', () => {
	assert.equal(isAnswered(undefined), false);
	assert.equal(isAnswered(answer()), false);
	assert.equal(isAnswered(answer({ note: '   ' })), false);
	assert.equal(isAnswered(answer({ picked: ['A'] })), true);
	assert.equal(isAnswered(answer({ more: true })), true);
	assert.equal(isAnswered(answer({ note: 'neither' })), true);
	assert.equal(isAnswered(answer({ comments: [pinned('B', 0.2, 0.3, 'too busy')] })), true);
	assert.equal(isAnswered(answer({ comments: [onOption('B', 'close')] })), true);
	const { comments: _, ...old } = answer({ picked: ['A'] });
	assert.equal(isAnswered(old), true, 'an answer saved before comments');
	const s = section('home', 1, ['a', 'b']);
	assert.deepEqual(sectionProgress(s, { 'home/b': addPin(undefined, 'A', 0.5, 0.5, 'here', 1) }), { answered: 1, total: 2 });
});

test('a click becomes fractions of the box it landed in, kept inside 0 to 1', () => {
	const box = { left: 100, top: 50, width: 400, height: 200 };
	assert.deepEqual(fraction(box, 100, 50), { x: 0, y: 0 });
	assert.deepEqual(fraction(box, 500, 250), { x: 1, y: 1 });
	assert.deepEqual(fraction(box, 200, 100), { x: 0.25, y: 0.25 });
	assert.deepEqual(fraction(box, 90, 400), { x: 0, y: 1 }, 'outside the box: clamped to its edge');
	assert.deepEqual(fraction(box, 100 + 400 / 3, 50), { x: 0.3333, y: 0 }, 'four decimals');
	assert.deepEqual(fraction({ left: 0, top: 0, width: 0, height: 0 }, 5, 5), { x: 0, y: 0 }, 'a box with no size');
});

test('pins are added in order, numbered across the question, edited, and deleted when emptied or removed', () => {
	let a = addPin(undefined, 'A', 0.1, 0.2, '  smaller header ', 5);
	assert.deepEqual(a.comments, [pinned('A', 0.1, 0.2, 'smaller header', 5)]);
	assert.equal(a.at, 5);
	a = setOptionComment(a, 'B', 'B reads better', 6);
	a = addPin(a, 'B', 1.4, -0.2, 'this corner', 7);
	assert.deepEqual(a.comments?.[2], pinned('B', 1, 0, 'this corner', 7), 'positions are kept inside the box');
	assert.deepEqual(
		pins(a).map((p) => [p.number, p.index, p.option, p.text]),
		[
			[1, 0, 'A', 'smaller header'],
			[2, 2, 'B', 'this corner']
		]
	);
	assert.deepEqual(pins(a, 'B').map((p) => p.number), [2], 'one option keeps its number among all pins');
	assert.equal(addPin(a, 'A', 0.5, 0.5, '   ', 8), a, 'an empty pin is no pin');

	a = editComment(a, 0, 'much smaller header', 9);
	assert.deepEqual(a.comments?.[0], pinned('A', 0.1, 0.2, 'much smaller header', 9));
	assert.equal(a.at, 9);
	a = editComment(a, 0, '  ', 10);
	assert.deepEqual(pins(a).map((p) => [p.number, p.text]), [[1, 'this corner']], 'emptied: deleted, the rest renumbered');
	a = removeComment(a, 1, 11);
	assert.deepEqual(a.comments, [onOption('B', 'B reads better', 6)]);
	assert.equal(editComment(a, 7, 'nope', 12), a, 'no such comment: unchanged');
});

test('one comment per option: set, replaced, read back, cleared when emptied; picks and pins stay', () => {
	let a = pick(undefined, 'A', false, 1);
	a = addPin(a, 'B', 0.5, 0.5, 'pin', 2);
	a = setOptionComment(a, 'B', ' close, but busy ', 3);
	assert.equal(optionComment(a, 'B'), 'close, but busy');
	assert.equal(optionComment(a, 'A'), '');
	a = setOptionComment(a, 'B', 'too busy', 4);
	assert.deepEqual(a.comments, [pinned('B', 0.5, 0.5, 'pin', 2), onOption('B', 'too busy', 4)]);
	a = setOptionComment(a, 'B', '', 5);
	assert.deepEqual(a.comments, [pinned('B', 0.5, 0.5, 'pin', 2)]);
	assert.deepEqual(a.picked, ['A']);
	assert.equal(optionComment(undefined, 'A'), '');
});

test('a pin reads as a place in words, and the summary lists every comment', () => {
	assert.equal(place(0.1, 0.1), 'near the top left');
	assert.equal(place(0.5, 0.5), 'near the middle');
	assert.equal(place(0.9, 0.5), 'near the right');
	assert.equal(place(0.5, 0.95), 'near the bottom');
	assert.equal(place(0.8, 0.9), 'near the bottom right');
	const a = answer({
		comments: [onOption('B', 'B reads better'), pinned('A', 0.1, 0.05, 'smaller header'), { option: null, x: null, y: null, text: 'all too dark', at: 1 }]
	});
	assert.deepEqual(commentLines(a), ['Pin 1 on A, near the top left: “smaller header”', 'On B: “B reads better”', '“all too dark”']);
	assert.deepEqual(commentLines(undefined), []);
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

test('merging on load keeps comments, and answers saved before comments come back with none', () => {
	const doc = (updatedAt: number, answers: Record<string, LabAnswer>): LabResponses => ({ updatedAt, done: false, answers });
	const withPins = answer({ picked: ['A'], at: 9, comments: [pinned('A', 0.2, 0.3, 'hm', 9), onOption('B', 'nice', 8)] });
	const server = doc(10, { 'home/a': withPins });
	const { comments: _, ...old } = answer({ picked: ['B'], at: 5 });
	assert.deepEqual(merge(server, doc(5, { 'home/a': old })).use.answers['home/a'], withPins, 'the server’s newer comments stay');
	const pinnedHere = answer({ picked: ['A'], at: 11, comments: [pinned('B', 0.9, 0.9, 'later', 11)] });
	const later = merge(server, doc(11, { 'home/a': pinnedHere }));
	assert.equal(later.resave, true);
	assert.deepEqual(later.use.answers['home/a'], pinnedHere, 'a pin dropped here later goes back');
	assert.deepEqual(merge(null, doc(5, { 'home/a': old })).use.answers['home/a'], answer({ picked: ['B'], at: 5 }), 'an old mirror');
	assert.deepEqual(merge(doc(5, { 'home/a': old }), null).use.answers['home/a'].comments, [], 'an old server copy');
});
