// node --test: the bell's inbox (inbox.ts): what it lists from courses, shares and friend requests, what is new,
// and how long read marks are kept
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { READ_KEEP_MS, buildInbox, markRead, pruneRead, unreadCount, type BellCourse } from './inbox.ts';
import type { FriendRequest, InboxItem } from '../../api/bindings.ts';

const NOW = new Date(2026, 11, 13, 10).getTime();
const DAY = 86_400_000;
const course = (over: Partial<BellCourse>): BellCourse => ({ id: 'x', title: 'X', examAt: null, examLabel: '', due: 0, update: null, ...over });
const priya = { id: 'u1', name: 'Priya Natarajan' };
const share: InboxItem = { id: 's1', from: priya, shareId: 'sh', code: 'CHEM 107', title: 'General Chemistry', at: NOW - 2 * 3_600_000 };
const request: FriendRequest = { id: 'r1', person: { id: 'u2', name: 'Sam Lee' }, at: NOW - DAY };

test('reviews ready per course, the most first, with about how long they take', () => {
	const items = buildInbox({
		courses: [course({ id: 'a', title: 'CSCE 121', due: 3 }), course({ id: 'b', title: 'MATH 251', due: 38 }), course({ id: 'c', due: 0 })],
		shares: [],
		requests: [],
		now: NOW
	});
	assert.deepEqual(
		items.map((i) => [i.kind, i.courseId, i.detail]),
		[
			['due', 'b', 'About 10 min'],
			['due', 'a', 'About 1 min']
		]
	);
	assert.match(items[0].title, /MATH 251/);
});

test('the inbox never says "due" nor counts cards: this is studying, not homework', () => {
	const items = buildInbox({ courses: [course({ id: 'a', title: 'MATH 151', due: 52, examAt: NOW + DAY, update: { latest: 3, from: 'Michael' } })], shares: [share], requests: [request], now: NOW });
	for (const i of items) assert.doesNotMatch(`${i.title} ${i.detail}`, /\b(due|overdue)\b|\b52\b|\bcards?\b/i);
});

test('a to-review item is new again each day; an exam item again when the date moves', () => {
	const c = course({ id: 'a', due: 5, examAt: NOW + DAY });
	const today = buildInbox({ courses: [c], shares: [], requests: [], now: NOW }).map((i) => i.id);
	const tonight = buildInbox({ courses: [c], shares: [], requests: [], now: NOW + 13 * 3_600_000 }).map((i) => i.id);
	assert.notEqual(today[0], buildInbox({ courses: [c], shares: [], requests: [], now: NOW + DAY }).map((i) => i.id)[0]);
	assert.deepEqual(today, tonight);
	const moved = buildInbox({ courses: [{ ...c, examAt: NOW + 2 * DAY }], shares: [], requests: [], now: NOW }).map((i) => i.id);
	assert.notEqual(today[1], moved[1]);
});

test('a newer revision of a shared course shows once per revision', () => {
	const at = (latest: number | null) =>
		buildInbox({ courses: [course({ id: 'a', title: 'MATH 151', update: latest === null ? null : { latest, from: 'Michael' } })], shares: [], requests: [], now: NOW });
	assert.deepEqual(at(null), [], 'up to date: nothing');
	const three = at(3);
	assert.deepEqual(
		three.map((i) => [i.kind, i.courseId]),
		[['update', 'a']]
	);
	assert.match(three[0].title, /MATH 151/);
	const read = markRead({}, three, NOW);
	assert.equal(unreadCount(at(3), read), 0, 'the same revision another day stays read');
	assert.equal(unreadCount(buildInbox({ courses: [course({ id: 'a', update: { latest: 3, from: 'Michael' } })], shares: [], requests: [], now: NOW + 5 * DAY }), read), 0);
	assert.equal(unreadCount(at(4), read), 1, 'a newer revision is new again');
});

test('shares and friend requests: who, what and when', () => {
	const items = buildInbox({ courses: [], shares: [share], requests: [request], now: NOW });
	assert.deepEqual(
		items.map((i) => [i.kind, i.title, i.detail]),
		[
			['share', 'Priya shared CHEM 107 with you', 'General Chemistry · 2 hours ago'],
			['friend', 'Sam Lee wants to be friends', 'Friend request · yesterday']
		]
	);
	const untitled = buildInbox({ courses: [], shares: [{ ...share, code: '' }], requests: [], now: NOW })[0];
	assert.equal(untitled.title, 'Priya shared General Chemistry with you');
	assert.equal(untitled.detail, '2 hours ago');
});

test('exams within three days, soonest first; none further out, past, or undated', () => {
	const items = buildInbox({
		courses: [
			course({ id: 'far', examAt: NOW + 4 * DAY }),
			course({ id: 'past', examAt: NOW - 3_600_000 }),
			course({ id: 'none' }),
			course({ id: 'b', title: 'MATH 251', examAt: NOW + 2 * DAY, examLabel: 'Exam 2' }),
			course({ id: 't', title: 'PHYS 218', examAt: NOW + 3_600_000 }),
			course({ id: 'm', title: 'CSCE 121', examAt: NOW + DAY, examLabel: 'Final' })
		],
		shares: [],
		requests: [],
		now: NOW
	});
	assert.deepEqual(
		items.map((i) => [i.kind, i.courseId, i.title]),
		[
			['exam', 't', 'PHYS 218 exam today'],
			['exam', 'm', 'CSCE 121 Final tomorrow'],
			['exam', 'b', 'MATH 251 Exam 2 in 2 days']
		]
	);
	assert.match(items[2].detail, /^Exam 2 · /);
	assert.match(items[0].detail, /^Exam · /);
});

test('order: to review, updates, then shares, friend requests and exams', () => {
	const items = buildInbox({ courses: [course({ id: 'a', due: 2, examAt: NOW + DAY, update: { latest: 2, from: '' } })], shares: [share], requests: [request], now: NOW });
	assert.deepEqual(
		items.map((i) => i.kind),
		['due', 'update', 'share', 'friend', 'exam']
	);
	assert.equal(new Set(items.map((i) => i.id)).size, items.length);
});

test('unread counts what has no read mark; marking all read clears it and keeps old marks', () => {
	const items = buildInbox({ courses: [course({ id: 'a', due: 2 })], shares: [share], requests: [request], now: NOW });
	assert.equal(unreadCount(items, {}), 3);
	const read = markRead({ old: NOW - DAY }, items, NOW);
	assert.equal(unreadCount(items, read), 0);
	assert.equal(read.old, NOW - DAY);
	assert.equal(read[items[0].id], NOW);
	assert.equal(unreadCount(items, { [items[1].id]: NOW }), 2);
});

test('read marks older than the keep window are dropped', () => {
	const read = { fresh: NOW - DAY, stale: NOW - READ_KEEP_MS - 1 };
	assert.deepEqual(pruneRead(read, NOW), { fresh: NOW - DAY });
});

test('Calm mode: an exam reminder says the day, not how many are left', () => {
	const items = buildInbox({ courses: [course({ id: 'a', title: 'MATH 151', examAt: NOW + 2 * DAY })], shares: [], requests: [], now: NOW, calm: true });
	const exam = items.find((i) => i.kind === 'exam');
	assert.ok(exam);
	assert.doesNotMatch(exam.title, /\bin \d+ days?\b/);
	const plain = buildInbox({ courses: [course({ id: 'a', title: 'MATH 151', examAt: NOW + 2 * DAY })], shares: [], requests: [], now: NOW });
	assert.match(plain.find((i) => i.kind === 'exam')?.title ?? '', /in 2 days/);
});
