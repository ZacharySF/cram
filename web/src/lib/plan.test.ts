// node --test: the plan page's arithmetic (plan.ts): which days are today, next and later, what is left to do, and
// the one status line's tone and count
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Plan, PlanDay, PlanItem, PlanItemKind } from './api/bindings.ts';
import { left, sections, status } from './plan.ts';

const it = (kind: PlanItemKind, done = false): PlanItem => ({ kind, unitId: null, title: kind, minutes: 30, done, depth: null });
const day = (d: string, items: PlanItem[], isExamDay = false): PlanDay => ({ day: d, items, isExamDay, bedtime: null });
const plan = (pace: Plan['pace'], days: PlanDay[], mode: Plan['mode'] = 'full'): Plan => ({
	courseId: 'c',
	generatedAt: 0,
	days,
	pace,
	notes: [],
	mode,
	usableMinutes: 0,
	coverage: 0,
	units: [],
	headline: '',
	oneMoreHour: null
});

test('what is left today counts open steps, not done ones or rest', () => {
	assert.equal(left(day('2026-12-16', [it('review', true), it('learn'), it('checkpoint'), it('learn', true)])), 2);
	assert.equal(left(day('2026-12-16', [it('rest')])), 0);
	assert.equal(left(undefined), 0);
});

test('today, next and later: next is the first later day with something on it', () => {
	const days = [day('d0', [it('learn')]), day('d1', []), day('d2', [it('review')]), day('d3', [it('learn')]), day('d4', [], true)];
	const s = sections(days);
	assert.equal(s.today?.day, 'd0');
	assert.equal(s.next?.day, 'd2');
	assert.deepEqual(
		s.later.map((d) => d.day),
		['d3', 'd4']
	);
	assert.deepEqual(sections([]), { today: undefined, next: undefined, later: [] });
});

test('the status line follows the pace and counts what is left today', () => {
	const today = [day('d0', [it('learn'), it('checkpoint'), it('review', true)])];
	const line = (pace: Plan['pace'], mode: Plan['mode'] = 'full', examPassed = false) => {
		const s = status(plan(pace, today, mode), examPassed);
		assert.ok(s);
		return s;
	};
	const on = line({ kind: 'onTrack' });
	assert.equal(on.tone, 'ok');
	assert.match(on.text, /\b2\b/);
	const behind = line({ kind: 'behind', units: 3 });
	assert.equal(behind.tone, 'behind');
	assert.match(behind.text, /\b3\b/);
	const ahead = line({ kind: 'ahead', units: 4 });
	assert.equal(ahead.tone, 'ahead');
	assert.match(ahead.text, /\b4\b/);
	assert.equal(line({ kind: 'done' }).tone, 'done');
	assert.equal(line({ kind: 'done' }, 'after', true).tone, 'done');
	// No hour or minute figures, whatever the items hold.
	for (const s of [on, behind, ahead]) assert.doesNotMatch(s.text, /\d+\s*(h|min|minutes|hours?)\b/);
	// The time-aware modes carry no pace: no line.
	assert.equal(status(plan(null, today, 'short'), false), null);
});
