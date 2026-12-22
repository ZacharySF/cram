/*
 * One Sources page as the mocks draw it: where its parts sit (`layout`) and how each part looks. Each question is
 * named for the part of BASE it changes (BASE is the page with the recommended parts in today's look), so its options
 * differ only where it asks. Kept free of components so node can check it (spec.test.ts); index.ts hands it the mock.
 */
import type { Component } from 'svelte';
import type { LabOption, LabSection } from '../../types.ts';

/** where the list, adding and rebuilding sit */
export type Layout = 'column' | 'rail' | 'tabs' | 'sheet' | 'top';
/** a source's row and where its actions live */
export type RowStyle = 'line' | 'hover' | 'menu' | 'icons' | 'open';
/** how the sources are organised (`shelves`: a box per type) */
export type Grouping = 'flat' | 'type' | 'shelves' | 'day';
/** how a run of numbered photos shows */
export type Photos = 'rows' | 'stack' | 'strip' | 'tiles';
/** how adding files, a link and pasted text is laid out */
export type AddStyle = 'stacked' | 'one' | 'tabs' | 'menu' | 'anywhere';
/** where Rebuild the map lives and how it looks */
export type RebuildStyle = 'block' | 'card' | 'header' | 'bar' | 'split';
/** the page's visual treatment */
export type Look = 'icons' | 'badges' | 'thumbs' | 'term' | 'quiet';

export type Spec = { layout: Layout; row: RowStyle; group: Grouping; photos: Photos; add: AddStyle; rebuild: RebuildStyle; look: Look };

/** the page the part questions start from: the recommended parts, in today's look */
export const BASE: Spec = { layout: 'rail', row: 'menu', group: 'type', photos: 'stack', add: 'one', rebuild: 'card', look: 'icons' };

const SCREEN = { width: 1400, height: 900 };

type Opt<K extends keyof Spec> = [id: string, name: string, why: string, value: Spec[K], recommended?: boolean];

export function sourcesSection(preview: Component<any>): LabSection {
	/** a question's options, each BASE with `part` set to its value; `demo` tells the mock which part is asked about */
	const opts = <K extends keyof Spec>(part: K, list: Opt<K>[]): LabOption[] =>
		list.map(([id, name, why, value, recommended]) => ({ id, name, why, preview, props: { ...BASE, [part]: value, demo: part }, ...(recommended ? { recommended } : {}) }));

	return {
		id: 'sources',
		title: 'Sources page',
		blurb: 'The course’s files, links and notes: prettier and better organised.',
		order: 10,
		questions: [
			{
				id: 'layout',
				title: 'Layout',
				ask: 'How should the whole Sources page be laid out?',
				layout: 'full',
				canvas: SCREEN,
				options: opts('layout', [
					['A', 'One column, in sections', 'Your sources, Add and Rebuild as three titled sections, top to bottom.', 'column'],
					['B', 'List and a side rail', 'Your sources on the left; adding and rebuilding in a rail on the right.', 'rail', true],
					['C', 'Tabs', 'Sources, Add, Rebuild the map: one tab at a time.', 'tabs'],
					['D', 'Add in a sheet', 'The list fills the page; + Add slides a sheet in from the right.', 'sheet'],
					['E', 'Add and map on top', 'Adding and the map side by side above; the list at full width under them.', 'top']
				])
			},
			{
				id: 'row',
				title: 'A source’s row',
				ask: 'Where should Prioritize, Comment, Voice, the type and Remove live on a row?',
				layout: 'wide',
				canvas: SCREEN,
				options: opts('row', [
					['A', 'All in a line, tidied', 'Today’s buttons lined up in columns; Remove as a bin.', 'line'],
					['B', 'Show on hover', 'Name, size and type; the buttons appear when you point at the row.', 'hover'],
					['C', 'Flag and a ⋯ menu', 'The type and a priority flag; everything else in a ⋯ menu.', 'menu', true],
					['D', 'Icon buttons', 'Small icons with a tooltip each: flag, comment, feather, bin.', 'icons'],
					['E', 'Click to open', 'A row is just its name; click it and its options open under it.', 'open']
				])
			},
			{
				id: 'group',
				title: 'Grouping',
				ask: 'How should the sources be organised?',
				layout: 'wide',
				canvas: SCREEN,
				options: opts('group', [
					['A', 'One list', 'Today: one list, newest first, filter chips above.', 'flat'],
					['B', 'By type', 'Textbook, Syllabus, Past exams, Other: a heading each.', 'type', true],
					['C', 'A box per type', 'Four boxes, two by two, each with its sources as small cards.', 'shelves'],
					['D', 'By day added', 'Fri, Dec 11 and Tue, Dec 8 as headings.', 'day']
				])
			},
			{
				id: 'photos',
				title: 'Photos',
				ask: 'How should four photos taken together (1000027401–1000027404) show?',
				layout: 'wide',
				canvas: SCREEN,
				options: opts('photos', [
					['A', 'A row each', 'Today: four rows that look alike.', 'rows'],
					['B', 'One row that opens', 'The four fold into one row; click it to see each.', 'stack', true],
					['C', 'One row, small pictures', 'One row with the four pictures in it.', 'strip'],
					['D', 'Picture tiles', 'Four bigger tiles under their heading.', 'tiles']
				])
			},
			{
				id: 'add',
				title: 'Adding sources',
				ask: 'How should adding files, a link and pasted text be laid out?',
				layout: 'wide',
				canvas: SCREEN,
				options: opts('add', [
					['A', 'Three blocks, tighter', 'Today’s link field, drop zone and Paste text, smaller.', 'stacked'],
					['B', 'One box for all', 'Drop files, or paste a link or text into one box; it works out which.', 'one', true],
					['C', 'Files · Link · Text tabs', 'One card, a tab for each way in.', 'tabs'],
					['D', 'An Add button', 'One button; Files, Link or Paste text from its menu.', 'menu'],
					['E', 'Drop anywhere', 'Drop files anywhere on the page; link and text in a slim bar.', 'anywhere']
				])
			},
			{
				id: 'rebuild',
				title: 'Rebuild the map',
				ask: 'Where should Rebuild the map live, and how should it look?',
				layout: 'wide',
				canvas: SCREEN,
				options: opts('rebuild', [
					['A', 'A section, as today', 'Its own block: a note box, the Effort meter, the button.', 'block'],
					['B', 'Map card', 'When the map was built and what’s new since, then Effort and the button.', 'card', true],
					['C', 'By the title', 'A button beside Sources; the note and Effort in its pop-over.', 'header'],
					['D', 'Bar at the foot', 'A bar along the bottom once sources change since the last build.', 'bar'],
					['E', 'One button, options folded', 'Rebuild the map ▾: the note and Effort behind the arrow.', 'split']
				])
			},
			{
				id: 'look',
				title: 'Look',
				ask: 'Which look should the page have?',
				layout: 'wide',
				canvas: SCREEN,
				options: opts('look', [
					['A', 'Line icons', 'Today: a thin icon per file, mono chips.', 'icons'],
					['B', 'File badges', 'PDF and JPG badges; each type’s chip in its own colour.', 'badges'],
					['C', 'Thumbnails', 'A tiny first page or photo in front of each source.', 'thumbs'],
					['D', 'Terminal', 'Mono type, a listing like ls, [p] [c] keys, a prompt to add.', 'term', true],
					['E', 'Quiet', 'No icons; bigger names, the type as a small word.', 'quiet']
				])
			}
		]
	};
}
