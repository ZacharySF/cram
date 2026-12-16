// node --test: sorting, filtering and selecting the course's sources (arrange.ts)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addedOn, filterOptions, filterSources, fileType, parseArrangement, rangeSelect, sortSources, toggled, withAll } from './arrange.ts';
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
const names = (l: readonly Source[]) => l.map((s) => s.name);

// the user's MATH 151: a textbook and a syllabus on Dec 8, four photos and a past exam on Dec 11
const book = src('Stewart.pdf', {
	kind: 'textbook',
	bytes: 44_700_000,
	addedAt: day(8, 9)
});
const syllabus = src('Syllabus.pdf', {
	kind: 'syllabus',
	bytes: 3_400_000,
	addedAt: day(8, 10)
});
const p1 = src('1000027401.jpeg', { bytes: 450_000, addedAt: day(11, 14) });
const p2 = src('1000027402.jpeg', { bytes: 540_000, addedAt: day(11, 14) });
const p10 = src('1000027410.jpeg', { bytes: 407_000, addedAt: day(11, 14) });
const exam = src('kang final.pdf', {
	kind: 'pastExam',
	bytes: 30_000,
	addedAt: day(11, 15)
});
const video = src('Limits explained', {
	kind: 'link',
	path: 'https://www.youtube.com/watch?v=x',
	bytes: 0,
	addedAt: day(12)
});
const page = src('Paul’s notes', {
	kind: 'link',
	path: 'https://tutorial.math.lamar.edu/x',
	bytes: 0,
	addedAt: day(13)
});
const all = [book, syllabus, p1, p2, p10, exam, video, page];

test('a source’s file type comes from its file or its address', () => {
	assert.equal(fileType(book), 'pdf');
	assert.equal(fileType(src('scan.PDF')), 'pdf');
	assert.equal(fileType(p1), 'image');
	assert.equal(fileType(src('board.PNG')), 'image');
	assert.equal(fileType(src('Lecture 3.md', { kind: 'notes' })), 'text');
	assert.equal(fileType(src('lecture.mp4')), 'video');
	assert.equal(fileType(video), 'video');
	assert.equal(fileType(src('short', { kind: 'link', path: 'https://youtu.be/abc', bytes: 0 })), 'video');
	assert.equal(fileType(src('talk', { kind: 'link', path: 'https://vimeo.com/1', bytes: 0 })), 'video');
	assert.equal(fileType(page), 'link');
	// a page whose address merely mentions a video site is still a page
	assert.equal(
		fileType(
			src('fake', {
				kind: 'link',
				path: 'https://example.com/youtube.com',
				bytes: 0
			})
		),
		'link'
	);
	assert.equal(fileType(src('deck.pptx', { kind: 'slides' })), 'file');
});

test('newest first by default; the same moment goes by name', () => {
	assert.deepEqual(names(sortSources(all, 'newest')), [
		'Paul’s notes',
		'Limits explained',
		'kang final.pdf',
		'1000027401.jpeg',
		'1000027402.jpeg',
		'1000027410.jpeg',
		'Syllabus.pdf',
		'Stewart.pdf'
	]);
});

test('oldest first; the same moment still goes by name', () => {
	assert.deepEqual(names(sortSources(all, 'oldest')).slice(0, 6), [
		'Stewart.pdf',
		'Syllabus.pdf',
		'1000027401.jpeg',
		'1000027402.jpeg',
		'1000027410.jpeg',
		'kang final.pdf'
	]);
});

test('by name: numbers in order, case ignored, the same name newest first', () => {
	const older = src('notes.md', { addedAt: day(1) });
	const newer = src('Notes.md', { addedAt: day(2) });
	const l = sortSources([p10, newer, p2, older, p1, src('a.md')], 'name');
	assert.deepEqual(names(l), ['1000027401.jpeg', '1000027402.jpeg', '1000027410.jpeg', 'a.md', 'Notes.md', 'notes.md']);
	assert.deepEqual(names(sortSources([src('file 10.pdf'), src('file 9.pdf')], 'name')), ['file 9.pdf', 'file 10.pdf']);
});

test('by size: largest first, links (no size) last, the same size by name', () => {
	const twin = src('0 twin.jpeg', { bytes: 450_000, addedAt: day(1) });
	assert.deepEqual(names(sortSources([page, p1, book, twin, exam, video], 'size')), [
		'Stewart.pdf',
		'0 twin.jpeg',
		'1000027401.jpeg',
		'kang final.pdf',
		'Limits explained',
		'Paul’s notes'
	]);
});

test('by type: PDFs, images, text, videos, links, other files; within a type by label, then newest', () => {
	const md = src('a.md', { kind: 'notes' });
	const deck = src('deck.pptx', { kind: 'slides' });
	const otherPdf = src('worksheet.pdf', { addedAt: day(14) });
	const l = sortSources([deck, page, p1, md, video, exam, otherPdf, book, syllabus, p2], 'type');
	assert.deepEqual(names(l), [
		// PDFs in label order (Syllabus, Textbook, …, Past exam, Other)
		'Syllabus.pdf',
		'Stewart.pdf',
		'kang final.pdf',
		'worksheet.pdf',
		'1000027401.jpeg',
		'1000027402.jpeg',
		'a.md',
		'Limits explained',
		'Paul’s notes',
		'deck.pptx'
	]);
});

test('a priority stays on top in every order', () => {
	const flagged = { ...p10, priority: true };
	for (const order of ['newest', 'oldest', 'name', 'size', 'type'] as const) {
		const l = sortSources([book, syllabus, p1, flagged, exam], order);
		assert.equal(l[0].id, p10.id, order);
		assert.deepEqual(new Set(l.map((s) => s.id)).size, 5);
	}
});

test('sorting never touches the list it was given', () => {
	const l = [p1, book];
	sortSources(l, 'name');
	assert.deepEqual(l, [p1, book]);
});

test('filters by file type or by label; all shows everything', () => {
	assert.deepEqual(names(filterSources(all, 'type:image')), ['1000027401.jpeg', '1000027402.jpeg', '1000027410.jpeg']);
	assert.deepEqual(names(filterSources(all, 'type:video')), ['Limits explained']);
	assert.deepEqual(names(filterSources(all, 'label:pastExam')), ['kang final.pdf']);
	assert.deepEqual(names(filterSources(all, 'label:link')), ['Limits explained', 'Paul’s notes']);
	assert.equal(filterSources(all, 'all').length, all.length);
});

test('a filter that matches nothing any more shows everything', () => {
	assert.equal(filterSources([book, syllabus], 'type:image').length, 2);
	assert.equal(filterSources([], 'type:image').length, 0);
});

test('filter choices: only the types and labels present, in a fixed order, with counts', () => {
	const o = filterOptions([p1, exam, book, page, p2]);
	assert.deepEqual(
		o.map((x) => [x.value, x.count]),
		[
			['all', 5],
			['type:pdf', 2],
			['type:image', 2],
			['type:link', 1],
			['label:textbook', 1],
			['label:pastExam', 1],
			['label:other', 2],
			['label:link', 1]
		]
	);
	assert.deepEqual(new Set(o.slice(1).map((x) => x.group)), new Set(['Type', 'Label']));
});

test('a saved arrangement is read back, and anything unreadable falls back to newest, all', () => {
	assert.deepEqual(parseArrangement('{"sort":"size","filter":"type:image"}'), {
		sort: 'size',
		filter: 'type:image'
	});
	assert.deepEqual(parseArrangement('{"sort":"name","filter":"label:pastExam"}'), { sort: 'name', filter: 'label:pastExam' });
	const fallback = { sort: 'newest', filter: 'all' };
	assert.deepEqual(parseArrangement(null), fallback);
	assert.deepEqual(parseArrangement('not json'), fallback);
	assert.deepEqual(parseArrangement('{"sort":"color","filter":"type:gif"}'), fallback);
	assert.deepEqual(parseArrangement('{"sort":"oldest","filter":"label:poem"}'), { sort: 'oldest', filter: 'all' });
	assert.deepEqual(parseArrangement('[1]'), fallback);
});

test('a click toggles one; a shift-click sets everything from the last click to this one', () => {
	const order = ['a', 'b', 'c', 'd', 'e'];
	assert.deepEqual([...toggled(new Set(), 'b')], ['b']);
	assert.deepEqual([...toggled(new Set(['b']), 'b')], []);
	// from b down to d: all selected
	assert.deepEqual([...rangeSelect(order, new Set(['b']), 'b', 'd')].sort(), ['b', 'c', 'd']);
	// upwards works too
	assert.deepEqual([...rangeSelect(order, new Set(['d']), 'd', 'a')].sort(), ['a', 'b', 'c', 'd']);
	// shift-clicking a selected one clears the range instead
	assert.deepEqual([...rangeSelect(order, new Set(['a', 'b', 'c', 'd', 'e']), 'b', 'd')].sort(), ['a', 'e']);
	// what is outside the range stays as it was
	assert.deepEqual([...rangeSelect(order, new Set(['e']), 'a', 'b')].sort(), ['a', 'b', 'e']);
	// no anchor, or one no longer shown: just this one
	assert.deepEqual([...rangeSelect(order, new Set(), null, 'c')], ['c']);
	assert.deepEqual([...rangeSelect(order, new Set(), 'gone', 'c')], ['c']);
	// the input is left alone
	const before = new Set(['a']);
	rangeSelect(order, before, 'a', 'c');
	assert.deepEqual([...before], ['a']);
});

test('by date: on the day, before it, after it, by the local calendar day', () => {
	const ids = (l: string[]) => l.map((id) => all.find((s) => s.id === id)!.name);
	assert.deepEqual(ids(addedOn(all, 'on', '2026-12-11')), ['1000027401.jpeg', '1000027402.jpeg', '1000027410.jpeg', 'kang final.pdf']);
	// before and after leave the day itself out
	assert.deepEqual(ids(addedOn(all, 'before', '2026-12-11')), ['Stewart.pdf', 'Syllabus.pdf']);
	assert.deepEqual(ids(addedOn(all, 'after', '2026-12-11')), ['Limits explained', 'Paul’s notes']);
	// the day runs from local midnight to midnight
	const midnight = src('midnight.md', {
		addedAt: new Date(2026, 11, 11, 0, 0, 0).getTime()
	});
	const late = src('late.md', {
		addedAt: new Date(2026, 11, 11, 23, 59, 59).getTime()
	});
	const next = src('next.md', {
		addedAt: new Date(2026, 11, 12, 0, 0, 0).getTime()
	});
	assert.deepEqual(addedOn([midnight, late, next], 'on', '2026-12-11'), [midnight.id, late.id]);
	assert.deepEqual(addedOn([midnight, late, next], 'after', '2026-12-11'), [next.id]);
	assert.deepEqual(addedOn([midnight, late, next], 'before', '2026-12-12'), [midnight.id, late.id]);
	// no day picked: nothing
	assert.deepEqual(addedOn(all, 'on', ''), []);
});

test('selecting a batch adds it; selecting a batch already all selected takes it back out', () => {
	assert.deepEqual([...withAll(new Set(['x']), ['a', 'b'])].sort(), ['a', 'b', 'x']);
	assert.deepEqual([...withAll(new Set(['a', 'x']), ['a', 'b'])].sort(), ['a', 'b', 'x']);
	assert.deepEqual([...withAll(new Set(['a', 'b', 'x']), ['a', 'b'])], ['x']);
	// an empty batch changes nothing
	assert.deepEqual([...withAll(new Set(['x']), [])], ['x']);
});
