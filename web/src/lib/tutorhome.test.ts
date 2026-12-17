// node --test: the Tutor page's topics (tutorhome.ts): units with sessions in map order under their sections, the
// sessions tied to no unit under Whole course, newest first, where each stopped, and the filter
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Chat, LessonProgress, Unit } from './api/bindings.ts';
import { WHOLE_COURSE, filterHome, lastSession, lessonFinished, needsTopics, openTopic, tutorHome } from './tutorhome.ts';

const unit = (id: string, module: string, done: Partial<Pick<Unit, 'masteredAt' | 'testedOut'>> = {}) =>
	({ id, title: id, module, masteredAt: null, testedOut: false, ...done }) as Unit;
let made = 0;
const chat = (id: string, unitIds: string[], updatedAt: number, more: Partial<Chat> = {}) =>
	({ id, title: id, role: 'tutor', unitIds, parentId: null, status: 'idle', createdAt: ++made, updatedAt, ...more }) as Chat;

// map order: Vectors, then Limits (two units), then Derivatives
const UNITS = [unit('Vectors', '1. Vectors'), unit('One-sided', '2. Limits'), unit('Continuity', '2. Limits'), unit('Chain rule', '3. Derivatives')];
const ids = (xs: { id: string }[]) => xs.map((x) => x.id);

test('units with sessions sit in map order under their sections; units without any are left out', () => {
	const home = tutorHome(UNITS, [chat('a', ['Chain rule'], 5), chat('b', ['Continuity'], 1), chat('c', ['One-sided'], 2), chat('d', ['Continuity'], 9)], []);
	assert.deepEqual(
		home.sections.map((s) => [s.title, ids(s.topics)]),
		[
			['2. Limits', ['One-sided', 'Continuity']],
			['3. Derivatives', ['Chain rule']]
		]
	);
	const continuity = home.sections[0].topics[1];
	assert.deepEqual([continuity.title, continuity.unit?.id, continuity.sessions.length], ['Continuity', 'Continuity', 2]);
});

test('the topic list shows only when some session is on a unit; whole-course sessions alone need none', () => {
	const units = [unit('Vectors', ''), unit('Limits', '')];
	assert.equal(needsTopics(tutorHome(units, [], [])), false, 'no sessions yet');
	assert.equal(needsTopics(tutorHome(units, [chat('a', [], 1), chat('b', [], 2)], [])), false, 'all whole-course');
	assert.equal(needsTopics(tutorHome(units, [chat('a', [], 1), chat('c', ['Limits'], 3)], [])), true, 'one on a unit');
});

test('a course of one module has no section headings', () => {
	const home = tutorHome([unit('Loops', 'C++'), unit('Pointers', 'C++ ')], [chat('a', ['Pointers'], 1), chat('b', ['Loops'], 2)], []);
	assert.deepEqual(
		home.sections.map((s) => [s.title, ids(s.topics)]),
		[['', ['Loops', 'Pointers']]]
	);
	// …but a course with an unsorted unit beside a module has both
	const mixed = tutorHome([unit('Loops', 'C++'), unit('Pointers', '  ')], [chat('a', ['Pointers'], 1)], []);
	assert.deepEqual(
		mixed.sections.map((s) => s.title),
		['No module']
	);
});

test('sessions tied to no unit, or only to units since deleted, are the whole course’s', () => {
	const home = tutorHome(UNITS, [chat('free', [], 3), chat('gone', ['deleted'], 4), chat('a', ['Vectors'], 5)], []);
	assert.equal(home.course?.id, WHOLE_COURSE);
	assert.deepEqual(ids((home.course?.sessions ?? []).map((s) => s.chat)), ['gone', 'free']);
	assert.deepEqual(ids(home.sections.flatMap((s) => s.topics)), ['Vectors']);
	// the whole course is there to start from even with no session of its own
	assert.equal(tutorHome(UNITS, [], []).course?.sessions.length, 0);
});

test('a session on several units is under each; builder chats are not sessions', () => {
	const home = tutorHome(UNITS, [chat('both', ['Vectors', 'Chain rule'], 1), chat('build', [], 2, { role: 'builder' }), chat('map', ['Vectors'], 3, { role: 'builder' })], []);
	assert.deepEqual(
		home.sections.flatMap((s) => s.topics.map((t) => [t.id, ids(t.sessions.map((x) => x.chat))])),
		[
			['Vectors', ['both']],
			['Chain rule', ['both']]
		]
	);
	assert.equal(home.course?.sessions.length, 0);
});

test('the newest session comes first, and a topic knows when it was last used', () => {
	const home = tutorHome(UNITS, [chat('old', ['Vectors'], 10), chat('new', ['Vectors'], 30), chat('mid', ['Vectors'], 20), chat('branch', ['Vectors'], 25, { parentId: 'old' })], []);
	const t = home.sections[0].topics[0];
	assert.deepEqual(ids(t.sessions.map((s) => s.chat)), ['new', 'branch', 'mid', 'old']);
	assert.equal(t.last, 30);
	assert.equal(lastSession(home)?.chat.id, 'new');
	assert.equal(lastSession(tutorHome(UNITS, [], [])), undefined);
});

test('each session says where its lesson stopped and whether it is finished', () => {
	const progress: LessonProgress[] = [
		{ chatId: 'mid', current: 1, steps: 5 },
		{ chatId: 'end', current: 3, steps: 3 }
	];
	const units = [unit('Vectors', ''), unit('Mastered', '', { masteredAt: 1 }), unit('Tested', '', { testedOut: true })];
	const home = tutorHome(units, [chat('mid', ['Vectors'], 3), chat('end', ['Vectors'], 2), chat('none', ['Vectors'], 1), chat('known', ['Mastered', 'Tested'], 4), chat('ask', ['Mastered'], 5, { role: 'guide' })], progress);
	const by = new Map(home.sections.flatMap((s) => s.topics.flatMap((t) => t.sessions)).map((s) => [s.chat.id, s]));
	assert.deepEqual(by.get('mid')?.step, { current: 1, steps: 5 });
	assert.equal(by.get('mid')?.done, false);
	assert.equal(by.get('end')?.done, true);
	assert.equal(by.get('none')?.step, null);
	assert.equal(by.get('none')?.done, false);
	// a tutor whose units are all mastered or tested out is finished, as a passed checkpoint ends the lesson
	assert.equal(by.get('known')?.done, true);
	assert.equal(by.get('ask')?.done, false, 'only a tutor finishes with its units');
});

test('a lesson is finished once every step is done, never with an empty plan', () => {
	const tutor = chat('t', ['Vectors'], 1);
	assert.equal(lessonFinished({ current: 2, steps: 2 }, tutor, UNITS), true);
	assert.equal(lessonFinished({ current: 1, steps: 2 }, tutor, UNITS), false);
	assert.equal(lessonFinished({ current: 0, steps: 0 }, tutor, UNITS), false);
	assert.equal(lessonFinished(null, chat('free', [], 1), UNITS), false, 'a tutor on no unit is never finished by mastery');
});

test('the filter keeps topics whose name matches whole, else only the matching sessions', () => {
	const home = tutorHome(
		UNITS,
		[chat('Dot products', ['Vectors'], 1), chat('Projections', ['Vectors'], 2), chat('Squeeze theorem', ['One-sided'], 3), chat('Exam prep', [], 4), chat('Chain of functions', ['Chain rule'], 5)],
		[]
	);
	const shown = (q: string) => {
		const f = filterHome(home, q);
		return [...(f.course ? [[f.course.id, f.course.sessions.length]] : []), ...f.sections.flatMap((s) => s.topics.map((t) => [t.id, t.sessions.length]))];
	};
	assert.deepEqual(shown('  '), [
		[WHOLE_COURSE, 1],
		['Vectors', 2],
		['One-sided', 1],
		['Chain rule', 1]
	]);
	// a unit's name keeps all its sessions; a session's name keeps only it, in its topic
	assert.deepEqual(shown('vectors'), [['Vectors', 2]]);
	assert.deepEqual(shown('PROJ'), [['Vectors', 1]]);
	// a section's name matches its topics
	assert.deepEqual(shown('limits'), [['One-sided', 1]]);
	// every word has to match somewhere
	assert.deepEqual(shown('chain functions'), [['Chain rule', 1]]);
	assert.deepEqual(shown('exam'), [[WHOLE_COURSE, 1]]);
	assert.deepEqual(shown('nothing like it'), []);
	// emptied sections go
	assert.deepEqual(
		filterHome(home, 'squeeze').sections.map((s) => s.title),
		['2. Limits']
	);
	// the whole course matches its own name, even with no session
	assert.equal(filterHome(tutorHome(UNITS, [], []), 'whole').course?.id, WHOLE_COURSE);
	assert.equal(filterHome(home, 'vectors').course, null);
});

test('the topic open at first is the asked one, else the newest session’s', () => {
	const home = tutorHome(UNITS, [chat('a', ['Continuity'], 5), chat('b', ['Vectors'], 9), chat('c', [], 1)], []);
	assert.equal(openTopic(home, 'Continuity')?.id, 'Continuity');
	assert.equal(openTopic(home, WHOLE_COURSE)?.id, WHOLE_COURSE);
	assert.equal(openTopic(home, null)?.id, 'Vectors');
	assert.equal(openTopic(home, 'no such unit')?.id, 'Vectors');
	assert.equal(openTopic(tutorHome(UNITS, [], []), null)?.id, WHOLE_COURSE);
});
