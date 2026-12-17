// node --test: the New quiz sheet's form state (quizform.ts): every option still reaches the request, the same choices
// make the same request the sheet always sent, a kind's defaults, what blocks Write, and the one-line summary
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Course, Effort, QuestionKind, QuizConfig, QuizKind } from './api/bindings.ts';
import { defaultQuizConfig, maxQuizCount, setQuizCount } from './model.ts';
import { blocker, quizForm, quizRequest, quizSummary, toggleQuestionKind, withKind, type QuizForm } from './quizform.ts';

const KINDS: QuizKind[] = ['checkpoint', 'pretest', 'placement', 'practice', 'mock'];
const course = (questionTypes: 'mixed' | 'multipleChoice', effort: Effort | null = null) =>
	({ settings: { questionTypes, masteryThreshold: 0.8, askConfidence: true, effort } }) as unknown as Course;
const title = (id: string) => `Unit ${id}`;

/** The sheet before the form moved into quizform.ts, kept verbatim: its state, its kind switch and its request. */
type Old = { cfg: QuizConfig; limited: boolean; limit: number; effort: Effort; fixed: number };
function oldOpen(start: QuizConfig): Old {
	return {
		cfg: structuredClone(start),
		limited: start.timeLimitMin !== null,
		limit: start.timeLimitMin ?? 20,
		effort: start.effort ?? 'normal',
		fixed: start.autoCount ? setQuizCount(start.kind) : start.count
	};
}
function oldSetKind(s: Old, k: QuizKind, c: Course): Old {
	const d = defaultQuizConfig(k, s.cfg.unitIds, c);
	return { ...s, cfg: { ...d, instructions: s.cfg.instructions }, fixed: setQuizCount(k), limited: d.timeLimitMin !== null, limit: d.timeLimitMin ?? s.limit };
}
function oldRequest(s: Old): QuizConfig {
	const count = s.cfg.autoCount ? maxQuizCount(s.cfg.kind) : s.fixed;
	return { ...structuredClone(s.cfg), count, effort: s.effort, timeLimitMin: s.limited ? Math.max(1, Math.round(s.limit)) : null };
}

/** One edit a person can make, applied the same way to the old state and the new form (both share the shape). */
type Edit = (s: QuizForm) => void;
const EDITS: Record<string, Edit> = {
	scope: (s) => (s.cfg.unitIds = ['a', 'b']),
	noPrereqs: (s) => (s.cfg.includePrereqs = false),
	prereqs: (s) => (s.cfg.includePrereqs = true),
	setCount: (s) => ((s.cfg.autoCount = false), (s.fixed = 17)),
	autoCount: (s) => (s.cfg.autoCount = true),
	types: (s) => (s.cfg.kinds = ['cloze', 'problem']),
	harder: (s) => (s.cfg.difficulty = 'harder'),
	weakSpots: (s) => (s.cfg.difficulty = 'adaptive'),
	atEnd: (s) => (s.cfg.feedback = 'end'),
	eachQuestion: (s) => (s.cfg.feedback = 'immediate'),
	timed: (s) => ((s.limited = true), (s.limit = 12.6)),
	timedZero: (s) => ((s.limited = true), (s.limit = 0)),
	untimed: (s) => (s.limited = false),
	passMark: (s) => (s.cfg.passMark = 0.65),
	noConfidence: (s) => (s.cfg.askConfidence = false),
	noShuffle: (s) => (s.cfg.shuffle = false),
	note: (s) => (s.cfg.instructions = 'Like the 2024 final.'),
	effort: (s) => (s.effort = 'max')
};

test('opening the sheet sends what it always sent, for every kind, course and scope', () => {
	for (const qt of ['mixed', 'multipleChoice'] as const)
		for (const k of KINDS)
			for (const scope of [[], ['u1'], ['u1', 'u2']]) {
				const start = defaultQuizConfig(k, scope, course(qt, 'low'));
				assert.deepEqual(quizRequest(quizForm(start)), oldRequest(oldOpen(start)), `${qt} ${k} ${scope.length}`);
			}
	// a prefilled sheet (the plan's mini mock: a set count and its own time limit)
	const mini: QuizConfig = { ...defaultQuizConfig('mock', [], course('mixed')), unitIds: ['u1'], count: 12, autoCount: false, timeLimitMin: 25 };
	assert.deepEqual(quizRequest(quizForm(mini)), oldRequest(oldOpen(mini)));
});

test('the same choices make the same request as before, in any order and across kind switches', () => {
	const c = course('mixed');
	const names = Object.keys(EDITS);
	for (const from of KINDS)
		for (const to of KINDS)
			for (let i = 0; i < names.length; i++) {
				// each edit alone, then a run of three, before and after switching kind
				const run = [names[i], names[(i + 5) % names.length], names[(i + 11) % names.length]];
				const start = defaultQuizConfig(from, ['u1'], c);
				let o = oldOpen(start);
				let n = quizForm(start);
				for (const e of run) {
					EDITS[e](o);
					EDITS[e](n);
				}
				o = oldSetKind(o, to, c);
				n = withKind(n, to, c);
				EDITS[run[0]](o);
				EDITS[run[0]](n);
				assert.deepEqual(quizRequest(n), oldRequest(o), `${from}→${to} ${run.join(',')}`);
			}
});

test('every option is settable and reaches the request', () => {
	const f = quizForm(defaultQuizConfig('practice', [], course('mixed')));
	const before = quizRequest(f);
	for (const e of Object.values(EDITS)) e(f);
	f.cfg.kind = 'checkpoint';
	const r = quizRequest(f);
	assert.equal(r.kind, 'checkpoint');
	assert.deepEqual(r.unitIds, ['a', 'b']);
	assert.equal(r.includePrereqs, true);
	assert.equal(r.autoCount, true);
	assert.equal(r.count, maxQuizCount('checkpoint'));
	assert.deepEqual(r.kinds, ['cloze', 'problem']);
	assert.equal(r.difficulty, 'adaptive');
	assert.equal(r.feedback, 'immediate');
	assert.equal(r.timeLimitMin, null);
	assert.equal(r.passMark, 0.65);
	assert.equal(r.askConfidence, false);
	assert.equal(r.shuffle, false);
	assert.equal(r.instructions, 'Like the 2024 final.');
	assert.equal(r.effort, 'max');
	// nothing the sheet sends is dropped or added
	assert.deepEqual(Object.keys(r).sort(), Object.keys(before).sort());

	f.cfg.autoCount = false;
	f.fixed = 9;
	f.limited = true;
	f.limit = 44;
	assert.equal(quizRequest(f).count, 9);
	assert.equal(quizRequest(f).timeLimitMin, 44);
});

test('a kind switch takes that kind’s defaults but keeps the scope, the note and the effort', () => {
	const c = course('mixed');
	const f = quizForm(defaultQuizConfig('practice', ['u1'], c));
	f.cfg.instructions = 'proofs';
	f.effort = 'extraHigh';
	f.cfg.difficulty = 'easier';
	const cp = withKind(f, 'checkpoint', c);
	assert.deepEqual(cp.cfg.unitIds, ['u1']);
	assert.equal(cp.cfg.instructions, 'proofs');
	assert.equal(cp.effort, 'extraHigh');
	assert.equal(cp.cfg.difficulty, 'mixed');
	assert.equal(cp.fixed, setQuizCount('checkpoint'));
	const mock = withKind(cp, 'mock', c);
	assert.deepEqual(mock.cfg.unitIds, [], 'a mock exam covers the whole course');
	assert.equal(mock.limited, true);
	// leaving a timed kind keeps the minutes for when the limit is turned back on
	const back = withKind(mock, 'practice', c);
	assert.equal(back.limited, false);
	assert.equal(back.limit, mock.limit);
	// the switch returns a new form; the old one is untouched
	assert.equal(f.cfg.difficulty, 'easier');
});

test('No timers: a mock exam and a planned mini mock start with no time limit, and switching kinds adds none', () => {
	const c = course('mixed');
	const mock = quizForm(defaultQuizConfig('mock', [], c), false);
	assert.equal(quizRequest(mock).timeLimitMin, null);
	const mini: QuizConfig = { ...defaultQuizConfig('mock', [], c), unitIds: ['u1'], count: 12, autoCount: false, timeLimitMin: 25 };
	assert.equal(quizRequest(quizForm(mini, false)).timeLimitMin, null);
	const switched = withKind(quizForm(defaultQuizConfig('practice', [], c), false), 'mock', c, false);
	assert.equal(quizRequest(switched).timeLimitMin, null);
	assert.equal(quizRequest(withKind(quizForm(defaultQuizConfig('practice', [], c)), 'mock', c)).timeLimitMin, 50, 'with timers, as before');
});

test('question types toggle on and off, keeping the rest in order', () => {
	const ks: QuestionKind[] = ['mcq', 'short'];
	assert.deepEqual(toggleQuestionKind(ks, 'short'), ['mcq']);
	assert.deepEqual(toggleQuestionKind(ks, 'cloze'), ['mcq', 'short', 'cloze']);
	assert.deepEqual(ks, ['mcq', 'short']);
});

test('Write waits for a unit on unit-bound kinds and for at least one question type', () => {
	const c = course('mixed');
	for (const k of ['checkpoint', 'placement', 'pretest'] as const) {
		assert.equal(blocker(defaultQuizConfig(k, [], c)), 'scope', k);
		assert.equal(blocker(defaultQuizConfig(k, ['u1'], c)), null, k);
	}
	for (const k of ['practice', 'mock'] as const) assert.equal(blocker(defaultQuizConfig(k, [], c)), null, k);
	assert.equal(blocker({ ...defaultQuizConfig('practice', [], c), kinds: [] }), 'kinds');
});

test('the summary is one line that follows the choices and says what blocks Write', () => {
	const c = course('mixed');
	const f = quizForm(defaultQuizConfig('practice', [], c));
	const base = quizSummary(f, title);
	assert.ok(base.length > 0 && !base.includes('\n'));
	const seen = new Set([base]);
	const steps: Edit[] = [
		(s) => (s.cfg.unitIds = ['x']),
		(s) => (s.cfg.autoCount = false),
		(s) => (s.fixed = 30),
		(s) => (s.cfg.difficulty = 'harder'),
		(s) => ((s.limited = true), (s.limit = 15)),
		(s) => (s.cfg.kinds = ['mcq'])
	];
	for (const step of steps) {
		step(f);
		const line = quizSummary(f, title);
		assert.ok(!seen.has(line), `changes with the choice: ${line}`);
		assert.ok(!line.includes('\n'));
		seen.add(line);
	}
	assert.ok(quizSummary(f, title).includes('Unit x'), 'one unit is named');
	f.cfg.unitIds = ['x', 'y', 'z'];
	assert.ok(!quizSummary(f, title).includes('Unit x'), 'several units are counted, not listed');

	const cp = withKind(quizForm(defaultQuizConfig('practice', [], c)), 'checkpoint', c);
	const unscoped = quizSummary(cp, title);
	cp.cfg.unitIds = ['x'];
	assert.notEqual(quizSummary(cp, title), unscoped);
	cp.cfg.kinds = [];
	assert.notEqual(quizSummary(cp, title), quizSummary({ ...cp, cfg: { ...cp.cfg, kinds: ['mcq'] } }, title));
});
