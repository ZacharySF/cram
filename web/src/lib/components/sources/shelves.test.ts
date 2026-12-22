// node --test: the Sources page's boxes, one per kind, each previewing its most recent sources; numbered photos
// folded into one row; what the add bar was given; which picture stands in front of a source (shelves.ts)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PREVIEW, addedSince, foldPhotos, isRun, pageLines, readTyped, rowIds, shelves, thumbOf, tileLabel, type Row } from './shelves.ts';
import { sortSources } from './arrange.ts';
import type { Source, SourceKind } from '../../api/bindings.ts';

const day = (d: number, h = 12) => new Date(2026, 11, d, h).getTime();
let n = 0;
const src = (name: string, over: Partial<Source> = {}): Source => ({
	id: over.id ?? `s${++n}`,
	courseId: 'c',
	name,
	kind: 'other' as SourceKind,
	path: `/data/${name}`,
	bytes: 1000,
	addedAt: day(8),
	...over
});
const names = (rows: readonly Row[]) => rows.map((r) => r.name);

// his MATH 151 as it is: the Stewart textbook still labelled Other, a syllabus, four photos and a past exam
const stewart = src('Stewart-Calculus-Early-Transcendentals.pdf', { bytes: 46_853_871, addedAt: day(8, 2) });
const syllabus = src('Syllabus.pdf', { kind: 'syllabus', bytes: 3_536_942, addedAt: day(8, 2) });
const p403 = src('1000027403.jpeg', { bytes: 511_403, addedAt: day(11, 6) });
const p401 = src('1000027401.jpeg', { bytes: 461_058, addedAt: day(11, 6) });
const p404 = src('1000027404.jpeg', { bytes: 416_309, addedAt: day(11, 6) });
const p402 = src('1000027402.jpeg', { bytes: 552_621, addedAt: day(11, 6) });
const kang = src('kang final.pdf', { kind: 'pastExam', bytes: 31_050, addedAt: day(11, 6, ) + 1000 });
const MATH151 = [syllabus, stewart, p403, p401, p404, p402, kang];

test('his four numbered photos fold into one row, numbered in order, where the first of them is listed', () => {
	const rows = foldPhotos(sortSources(MATH151, 'newest'));
	assert.deepEqual(names(rows), ['kang final.pdf', '1000027401–1000027404.jpeg', 'Stewart-Calculus-Early-Transcendentals.pdf', 'Syllabus.pdf']);
	const run = rows[1];
	assert.ok(isRun(run));
	assert.deepEqual(
		run.items.map((s) => s.name),
		['1000027401.jpeg', '1000027402.jpeg', '1000027403.jpeg', '1000027404.jpeg']
	);
	assert.equal(run.bytes, 461_058 + 552_621 + 511_403 + 416_309);
	assert.equal(run.addedAt, day(11, 6));
	assert.deepEqual(rowIds(run), [p401.id, p402.id, p403.id, p404.id], 'selecting the row selects each photo');
});

test('a run folds whatever the order: sorted by size the photos are apart in the list and still one row', () => {
	const rows = foldPhotos(sortSources(MATH151, 'size'));
	assert.deepEqual(names(rows), ['Stewart-Calculus-Early-Transcendentals.pdf', 'Syllabus.pdf', '1000027401–1000027404.jpeg', 'kang final.pdf']);
});

test('only pictures numbered one after another fold: a gap splits a run, other extensions and other files stay', () => {
	const rows = foldPhotos([
		src('1000027401.jpeg'),
		src('1000027402.JPEG'),
		src('1000027404.jpeg'),
		src('1000027405.png'),
		src('IMG_7.jpeg'),
		src('1.pdf'),
		src('2.pdf'),
		src('0099.jpg'),
		src('0100.jpg')
	]);
	assert.deepEqual(names(rows), ['1000027401–1000027402.jpeg', '1000027404.jpeg', '1000027405.png', 'IMG_7.jpeg', '1.pdf', '2.pdf', '0099–0100.jpg']);
	assert.equal(rows.filter(isRun).length, 2);
	assert.deepEqual(rowIds(rows[1]), [rows[1].id], 'a source is its own row');
});

test('one box per kind that has sources, the textbook first and Other last', () => {
	const link = src('learncpp', { kind: 'link', path: 'https://www.learncpp.com/', bytes: 0, addedAt: day(12) });
	const boxes = shelves(sortSources([...MATH151, link], 'newest'));
	assert.deepEqual(
		boxes.map((b) => [b.kind, b.label, b.sources, b.rows.length]),
		[
			['syllabus', 'Syllabus', 1, 1],
			['pastExam', 'Past exams', 1, 1],
			['link', 'Links', 1, 1],
			['other', 'Other', 5, 2]
		]
	);
	assert.equal(boxes[3].bytes, 46_853_871 + 461_058 + 552_621 + 511_403 + 416_309);
	const all: SourceKind[] = ['syllabus', 'textbook', 'slides', 'notes', 'pastExam', 'other', 'link'];
	assert.deepEqual(
		shelves(all.map((kind) => src(`${kind}.pdf`, { kind }))).map((b) => b.kind),
		['textbook', 'syllabus', 'slides', 'notes', 'pastExam', 'link', 'other']
	);
	assert.deepEqual(shelves([]), []);
});

test('a box previews its most recently added rows in the list’s order; the rest wait behind Show all', () => {
	const notes = [1, 2, 3, 4, 5, 6].map((d) => src(`Lecture ${d}.md`, { kind: 'notes', addedAt: day(d) }));
	const [box] = shelves(sortSources(notes, 'name'));
	assert.equal(PREVIEW, 3);
	assert.deepEqual(names(box.rows), ['Lecture 1.md', 'Lecture 2.md', 'Lecture 3.md', 'Lecture 4.md', 'Lecture 5.md', 'Lecture 6.md'], 'all of them, as sorted');
	assert.deepEqual(names(box.preview), ['Lecture 4.md', 'Lecture 5.md', 'Lecture 6.md'], 'the three newest, still by name');
	assert.deepEqual(names(shelves(notes, 2)[0].preview), ['Lecture 5.md', 'Lecture 6.md']);
	// a priority is always in the preview, however old
	const flagged = notes.map((s) => (s.name === 'Lecture 1.md' ? { ...s, priority: true } : s));
	assert.deepEqual(names(shelves(sortSources(flagged, 'newest'))[0].preview), ['Lecture 1.md', 'Lecture 6.md', 'Lecture 5.md']);
	// a short box shows everything
	const [small] = shelves([notes[0], notes[1]]);
	assert.equal(small.preview.length, small.rows.length);
});

test('a run of photos is one row of a box’s preview, dated by its newest photo', () => {
	const older = [1, 2, 3].map((d) => src(`Old ${d}.pdf`, { addedAt: day(d) }));
	const other = shelves(sortSources([...older, p401, p402, p403, p404], 'newest'))[0];
	assert.deepEqual(names(other.preview), ['1000027401–1000027404.jpeg', 'Old 3.pdf', 'Old 2.pdf']);
	assert.equal(other.sources, 7);
});

test('what was added since the map was built: nothing said while that is not known', () => {
	assert.equal(addedSince(MATH151, null), null);
	assert.deepEqual(
		addedSince(MATH151, day(9))?.map((s) => s.name),
		['1000027403.jpeg', '1000027401.jpeg', '1000027404.jpeg', '1000027402.jpeg', 'kang final.pdf']
	);
	assert.deepEqual(addedSince(MATH151, day(12)), []);
});

test('the add bar takes a link (with or without https://) or text to keep as a note', () => {
	assert.equal(readTyped('   '), null);
	assert.deepEqual(readTyped(' https://www.youtube.com/watch?v=gSubXB3HUgc '), { kind: 'link', url: 'https://www.youtube.com/watch?v=gSubXB3HUgc' });
	assert.deepEqual(readTyped('learncpp.com/cpp-tutorial/'), { kind: 'link', url: 'https://learncpp.com/cpp-tutorial/' });
	assert.deepEqual(readTyped('HTTP://Example.edu'), { kind: 'link', url: 'HTTP://Example.edu' });
	for (const text of ['The chain rule: (f∘g)′ = f′(g)·g′', 'notes', 'see https://example.com for more', 'e.g.', 'a.b\nc.d', '3.14'])
		assert.deepEqual(readTyped(text), { kind: 'text', text }, text);
});

test('the picture in front of a source: a PDF’s first page, a photo, a small text’s page, else a tile', () => {
	assert.equal(thumbOf(src('kang final.pdf')), 'pdf');
	assert.equal(thumbOf(src('1000027401.jpeg')), 'image');
	assert.equal(thumbOf(src('Pasted notes.md', { kind: 'notes', bytes: 99 })), 'text');
	assert.equal(thumbOf(src('dump.csv', { bytes: 5_000_000 })), 'tile', 'too big to fetch for a picture');
	assert.equal(thumbOf(src('learncpp', { kind: 'link', path: 'https://www.learncpp.com/', bytes: 0 })), 'tile');
	assert.equal(thumbOf(src('Lecture.pdf', { kind: 'link', path: 'https://example.edu/Lecture.pdf', bytes: 0 })), 'tile', 'never another site');
	assert.equal(thumbOf(src('slides.pptx')), 'tile');
});

test('a tile says what the file is', () => {
	assert.equal(tileLabel(src('kang final.pdf')), 'PDF');
	assert.equal(tileLabel(src('1000027401.jpeg')), 'JPEG');
	assert.equal(tileLabel(src('Lecture 7.pptx')), 'PPTX');
	assert.equal(tileLabel(src('archive.verylongext')), 'FILE');
	assert.equal(tileLabel(src('README')), 'FILE');
	assert.equal(tileLabel(src('learncpp', { kind: 'link', path: 'https://www.learncpp.com/', bytes: 0 })), 'WEB');
	assert.equal(tileLabel(src('Limits', { kind: 'link', path: 'https://www.youtube.com/watch?v=x', bytes: 0 })), 'VIDEO');
	assert.equal(tileLabel(src('lecture.mp4')), 'VIDEO');
});

test('a text’s little page: its first lines, headings marked and their hashes gone', () => {
	const text = '# Week 3\n\n\nThe derivative is a limit.\n## Rules\n- power rule\n   chain rule   \n' + 'more\n'.repeat(20);
	const lines = pageLines(text, 6);
	assert.deepEqual(lines, [
		{ text: 'Week 3', head: true },
		{ text: 'The derivative is a limit.', head: false },
		{ text: 'Rules', head: true },
		{ text: '- power rule', head: false },
		{ text: 'chain rule', head: false },
		{ text: 'more', head: false }
	]);
	assert.deepEqual(pageLines('', 4), []);
});
