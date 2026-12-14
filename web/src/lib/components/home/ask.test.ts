// node --test: Home's "What are we studying today?" field (ask.ts): which course or unit the text names, else a
// quick cram on it; and the prompt chips under it, built from the learner's courses
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { promptChips, routeAsk, type AskCourse, type ChipCourse } from './ask.ts';

const COURSES: AskCourse[] = [
	{
		id: 'cpp',
		title: 'CSCE 121',
		subject: 'Programming in C++',
		units: [
			{ id: 'ptr', title: 'Pointers and References' },
			{ id: 'rec', title: 'Recursion' },
			{ id: 'cls', title: 'Classes' },
			{ id: 'dyn', title: 'Dynamic Memory' }
		]
	},
	{
		id: 'calc',
		title: 'MATH 251',
		subject: 'Calculus III',
		units: [
			{ id: 'chain', title: 'Chain rule' },
			{ id: 'grad', title: 'Gradient and directional derivatives' },
			{ id: 'mem', title: 'Memory tricks for formulas' }
		]
	}
];

test('empty text goes nowhere', () => {
	assert.equal(routeAsk('', COURSES), null);
	assert.equal(routeAsk('   ', COURSES), null);
});

test('a course named by its title or subject opens it, any case and spacing', () => {
	assert.deepEqual(routeAsk('MATH 251', COURSES), { kind: 'course', courseId: 'calc' });
	assert.deepEqual(routeAsk('  math   251 ', COURSES), { kind: 'course', courseId: 'calc' });
	assert.deepEqual(routeAsk('open csce 121', COURSES), { kind: 'course', courseId: 'cpp' });
	assert.deepEqual(routeAsk('calculus iii', COURSES), { kind: 'course', courseId: 'calc' });
	assert.deepEqual(routeAsk('C++', COURSES), { kind: 'course', courseId: 'cpp' });
});

test('a unit named by its title learns it in its course', () => {
	assert.deepEqual(routeAsk('Recursion', COURSES), { kind: 'unit', courseId: 'cpp', unitId: 'rec' });
	assert.deepEqual(routeAsk('teach me the chain rule', COURSES), { kind: 'unit', courseId: 'calc', unitId: 'chain' });
	assert.deepEqual(routeAsk('pointers and references!', COURSES), { kind: 'unit', courseId: 'cpp', unitId: 'ptr' });
});

test('part of one unit’s title is enough when it names only that unit', () => {
	assert.deepEqual(routeAsk('pointers', COURSES), { kind: 'unit', courseId: 'cpp', unitId: 'ptr' });
	assert.deepEqual(routeAsk('gradient', COURSES), { kind: 'unit', courseId: 'calc', unitId: 'grad' });
});

test('a course and one of its units: the unit wins', () => {
	assert.deepEqual(routeAsk('CSCE 121 recursion', COURSES), { kind: 'unit', courseId: 'cpp', unitId: 'rec' });
});

test('a word several units share in one course opens that course; across courses it is a topic', () => {
	const two: AskCourse[] = [
		{ id: 'a', title: 'BIOL 111', subject: '', units: [{ id: 'a1', title: 'Cell membranes' }, { id: 'a2', title: 'Cell division' }] },
		{ id: 'b', title: 'CHEM 101', subject: '', units: [{ id: 'b1', title: 'Memory of water' }] }
	];
	assert.deepEqual(routeAsk('cell', two), { kind: 'course', courseId: 'a' });
	assert.deepEqual(routeAsk('memory', COURSES), { kind: 'quick', topic: 'memory' });
});

test('short words and fillers never match on their own', () => {
	assert.deepEqual(routeAsk('the', COURSES), { kind: 'quick', topic: 'the' });
	assert.deepEqual(routeAsk('and', COURSES), { kind: 'quick', topic: 'and' });
});

test('anything else is a quick cram on the text as typed', () => {
	assert.deepEqual(routeAsk('Eigenvalues, for tomorrow’s quiz', COURSES), { kind: 'quick', topic: 'Eigenvalues, for tomorrow’s quiz' });
	assert.deepEqual(routeAsk('  the french revolution ', COURSES), { kind: 'quick', topic: 'the french revolution' });
	assert.deepEqual(routeAsk('anything', []), { kind: 'quick', topic: 'anything' });
});

const NOW = new Date(2026, 11, 13, 10).getTime();
const DAY = 86_400_000;
const chipCourse = (over: Partial<ChipCourse>): ChipCourse => ({
	id: 'x',
	title: 'X',
	quick: false,
	examAt: null,
	examLabel: '',
	units: [],
	states: [],
	...over
});

test('chips: continue first, then the most due, the weakest unit and the nearest exam', () => {
	const courses = [
		chipCourse({
			id: 'cpp',
			title: 'CSCE 121',
			examAt: NOW + 9 * DAY,
			examLabel: 'Final',
			units: [
				{ id: 'ptr', title: 'Pointers' },
				{ id: 'rec', title: 'Recursion' }
			],
			states: [
				{ unitId: 'ptr', recall: 0.62, cardsDue: 4 },
				{ unitId: 'rec', recall: 0.91, cardsDue: 3 }
			]
		}),
		chipCourse({
			id: 'calc',
			title: 'MATH 251',
			examAt: NOW + 2 * DAY,
			examLabel: 'Exam 2',
			units: [{ id: 'chain', title: 'Chain rule' }],
			states: [{ unitId: 'chain', recall: 0.8, cardsDue: 38 }]
		})
	];
	assert.deepEqual(promptChips({ courses, resume: { courseId: 'cpp', label: 'Learn Recursion' }, now: NOW }), [
		{ kind: 'continue', courseId: 'cpp', label: 'Continue · Learn Recursion' },
		{ kind: 'review', courseId: 'calc', label: 'Review MATH 251 · 38 due' },
		{ kind: 'quiz', courseId: 'cpp', unitId: 'ptr', label: 'Quiz me on Pointers' },
		{ kind: 'plan', courseId: 'calc', label: 'Plan my week before MATH 251 Exam 2' }
	]);
});

test('chips: nothing due, nothing measured and no exam ahead leave only what applies', () => {
	const courses = [
		chipCourse({ id: 'a', title: 'A', examAt: NOW - DAY, units: [{ id: 'u', title: 'U' }], states: [{ unitId: 'u', recall: null, cardsDue: 0 }] }),
		chipCourse({ id: 'q', title: 'Quick thing', quick: true, examAt: NOW + DAY })
	];
	assert.deepEqual(promptChips({ courses, resume: null, now: NOW }), []);
});

test('chips: an exam without a label is “the … exam”; states still loading count as nothing', () => {
	const courses = [chipCourse({ id: 'a', title: 'PHYS 218', examAt: NOW + 5 * DAY, states: null })];
	assert.deepEqual(promptChips({ courses, resume: null, now: NOW }), [{ kind: 'plan', courseId: 'a', label: 'Plan my week before the PHYS 218 exam' }]);
});
