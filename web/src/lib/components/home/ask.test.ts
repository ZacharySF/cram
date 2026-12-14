// node --test: Home's "What are we studying today?" field (ask.ts): which course or unit the text names, else a
// quick cram on it
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { routeAsk, type AskCourse } from './ask.ts';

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
