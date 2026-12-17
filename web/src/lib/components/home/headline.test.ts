// node --test: what a course pane on Home leads with (headline.ts): the exam while it is ahead, else what is coming
// up in the plan, else the last result; never a date that has passed
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { headline, todayLeft, type HeadlineCourse } from './headline.ts';
import type { Plan, PlanDay, PlanItem, Quiz } from '../../api/bindings.ts';
import { dayKey } from '../../format.ts';

const NOW = new Date(2026, 11, 16, 10).getTime();
const DAY = 86_400_000;
const course = (over: Partial<HeadlineCourse> = {}): HeadlineCourse => ({ examAt: null, examLabel: 'Final exam', quick: false, createdAt: NOW - 30 * DAY, ...over });
const item = (over: Partial<PlanItem>): PlanItem => ({ kind: 'review', unitId: null, title: 'Review', minutes: 20, done: false, ...over });
const day = (offset: number, items: PlanItem[]): PlanDay => ({ day: dayKey(NOW + offset * DAY), items, isExamDay: false });
const plan = (days: PlanDay[]): Plan => ({ courseId: 'c', generatedAt: NOW, days, pace: { kind: 'onTrack' }, notes: [] });
const quiz = (over: Partial<Quiz>): Quiz =>
	({ id: 'q', courseId: 'c', title: 'Quiz', status: 'done', questions: [], answers: [], score: 0.8, passed: true, createdAt: NOW - 5 * DAY, startedAt: null, finishedAt: NOW - 5 * DAY, error: '', ...over }) as Quiz;

test('an exam still ahead is the headline, whatever else is planned', () => {
	const h = headline({ course: course({ examAt: NOW + 3 * DAY }), plan: plan([day(0, [item({ kind: 'checkpoint', title: 'Checkpoint: Limits' })])]), quizzes: [], now: NOW });
	assert.equal(h.kind, 'exam');
	assert.equal(h.label, 'Final exam');
	assert.ok(h.value);
	// later the same day still counts as ahead
	assert.equal(headline({ course: course({ examAt: NOW + 3_600_000 }), plan: undefined, quizzes: undefined, now: NOW }).kind, 'exam');
});

test('past the exam, the next thing coming up in the plan leads, skipping what is done and rest', () => {
	const h = headline({
		course: course({ examAt: NOW - 5 * DAY }),
		plan: plan([
			day(0, [item({ kind: 'review', title: 'Review', done: true }), item({ kind: 'rest', title: 'Rest' })]),
			day(1, [item({ kind: 'checkpoint', title: 'Checkpoint: Limits' }), item({ kind: 'learn', title: 'Learn: Series' })])
		]),
		quizzes: [quiz({})],
		now: NOW
	});
	assert.equal(h.kind, 'next');
	assert.equal(h.title, 'Checkpoint: Limits');
	assert.doesNotMatch(`${h.label} ${h.value}`, /was/i);
});

test('an exam earlier today has passed too', () => {
	const h = headline({ course: course({ examAt: NOW - 3_600_000 }), plan: plan([day(0, [item({ title: 'Review' })])]), quizzes: [], now: NOW });
	assert.equal(h.kind, 'next');
});

test('a plan day already gone is not coming up', () => {
	const h = headline({ course: course({ examAt: NOW - 5 * DAY }), plan: plan([day(-1, [item({ title: 'Old review' })])]), quizzes: [], now: NOW });
	assert.notEqual(h.kind, 'next');
});

test('with nothing coming up, the most recent finished quiz and its score', () => {
	const h = headline({
		course: course({ examAt: NOW - 5 * DAY }),
		plan: plan([day(0, [])]),
		quizzes: [
			quiz({ id: 'old', title: 'Limits checkpoint', finishedAt: NOW - 9 * DAY, score: 0.6 }),
			quiz({ id: 'new', title: 'Mock exam', finishedAt: NOW - 2 * DAY, score: 0.85 }),
			quiz({ id: 'open', title: 'Unfinished', status: 'inProgress', finishedAt: null, score: null })
		],
		now: NOW
	});
	assert.equal(h.kind, 'last');
	assert.equal(h.title, 'Mock exam');
	assert.match(h.value ?? '', /85%/);
});

test('without an exam date it is the same: what comes next, then the last result', () => {
	assert.equal(headline({ course: course(), plan: plan([day(0, [item({ title: 'Review' })])]), quizzes: [], now: NOW }).kind, 'next');
	assert.equal(headline({ course: course(), plan: plan([]), quizzes: [quiz({})], now: NOW }).kind, 'last');
});

test('nothing coming up and no results: never the passed date', () => {
	const past = headline({ course: course({ examAt: NOW - 5 * DAY }), plan: plan([]), quizzes: [], now: NOW });
	assert.equal(past.kind, 'none');
	assert.doesNotMatch(`${past.label} ${past.value}`, /was/i);
	assert.equal(headline({ course: course(), plan: plan([]), quizzes: [], now: NOW }).kind, 'none');
});

test('while the plan or the quizzes are loading it waits rather than guess', () => {
	assert.equal(headline({ course: course({ examAt: NOW - 5 * DAY }), plan: undefined, quizzes: [], now: NOW }).value, null);
	assert.equal(headline({ course: course({ examAt: NOW - 5 * DAY }), plan: plan([]), quizzes: undefined, now: NOW }).value, null);
	// a plan with something coming up needs no quizzes
	assert.equal(headline({ course: course({ examAt: NOW - 5 * DAY }), plan: plan([day(0, [item({})])]), quizzes: undefined, now: NOW }).kind, 'next');
});

test('a quick cram says when it started', () => {
	assert.equal(headline({ course: course({ quick: true, examAt: NOW - DAY }), plan: undefined, quizzes: undefined, now: NOW }).kind, 'quick');
});

test("today's line counts what is left to do, never time", () => {
	const today = day(0, [item({ kind: 'learn' }), item({ kind: 'review', done: true }), item({ kind: 'checkpoint' })]);
	assert.equal(todayLeft(plan([today]), NOW), '2 things');
	assert.equal(todayLeft(plan([day(0, [item({ kind: 'learn' })])]), NOW), '1 thing');
	assert.equal(todayLeft(plan([day(0, [item({ kind: 'learn', done: true })])]), NOW), 'Done for today');
	// nothing planned today (a later day only) is done too; a stale first day from yesterday is not today
	assert.equal(todayLeft(plan([day(1, [item({ kind: 'learn' })])]), NOW), 'Done for today');
	assert.equal(todayLeft(plan([day(-1, [item({ kind: 'learn' })])]), NOW), 'Done for today');
	assert.equal(todayLeft(undefined, NOW), null, 'still loading');
});

test('Calm mode: the exam headline is its date, never a count of days', () => {
	const h = headline({ course: course({ examAt: NOW + 10 * DAY }), plan: undefined, quizzes: undefined, now: NOW, calm: true });
	assert.equal(h.kind, 'exam');
	assert.ok(h.value);
	assert.doesNotMatch(h.value, /\bdays?\b/);
	assert.match(headline({ course: course({ examAt: NOW + 10 * DAY }), plan: undefined, quizzes: undefined, now: NOW }).value ?? '', /10 days/);
});
