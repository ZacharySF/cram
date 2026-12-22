// node --test: how the Sources mocks group his sources and fold a run of numbered photos into one row
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SOURCES, groupBy, stackRuns, type Row, type Src } from './data.ts';

const names = (rows: Row[]) => rows.map((r) => r.name);

test('his four numbered photos fold into one row where the first one was, the PDFs stay as they are', () => {
	const rows = stackRuns(SOURCES);
	assert.deepEqual(names(rows), ['kang final.pdf', '1000027401–1000027404.jpeg', 'Stewart-Calculus-Early-Transcendentals.pdf', 'Syllabus.pdf']);
	const stack = rows[1];
	assert.ok('items' in stack);
	assert.equal(stack.items.length, 4);
	assert.equal(stack.size, '1.9 MB');
});

test('only consecutive numbers with the same extension make a run, and a lone photo stays a photo', () => {
	const at = (name: string): Src => ({ ...SOURCES[1], id: name, name });
	const rows = stackRuns([at('1000027401.jpeg'), at('1000027402.jpeg'), at('1000027404.jpeg'), at('1000027405.png'), at('IMG_7.jpeg')]);
	assert.deepEqual(names(rows), ['1000027401–1000027402.jpeg', '1000027404.jpeg', '1000027405.png', 'IMG_7.jpeg']);
});

test('by type: the textbook, the syllabus, past exams, then the rest, each with its sources in order', () => {
	const groups = groupBy(SOURCES, 'type');
	assert.deepEqual(
		groups.map((g) => [g.label, g.items.length]),
		[
			['Textbook', 1],
			['Syllabus', 1],
			['Past exams', 1],
			['Other', 4]
		]
	);
});

test('by day: newest day first', () => {
	assert.deepEqual(
		groupBy(SOURCES, 'day').map((g) => [g.label, g.items.length]),
		[
			['Fri, Dec 11', 5],
			['Tue, Dec 8', 2]
		]
	);
});
