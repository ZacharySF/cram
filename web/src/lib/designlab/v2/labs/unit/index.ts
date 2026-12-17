// Unit page: a unit's page laid out again so it is calmer and easier to find your way around, and goals that do
// something when clicked. Every preview draws the real notes, outline, staircase and cards on MATH 151 "Computing
// limits" as it stands on Dec 17 (data.ts); one question changes one thing on today's page (Base) at a time.
import type { LabOption, LabSection } from '../../types.ts';
import Base from './Base.svelte';
import Layout from './Layout.svelte';

/** the whole page at desktop size; the top of it (head and staircase); the top two thirds (head and the start of the notes) */
const SCREEN = { width: 1400, height: 900 };
const TOP = { width: 1400, height: 560 };
const UPPER = { width: 1400, height: 700 };

type Props = Record<string, unknown>;
/** options of a question drawn by one mock */
const opts = (preview: LabOption['preview'], list: [string, string, string, Props, boolean?][]): LabOption[] =>
	list.map(([id, name, why, props, recommended]) => ({ id, name, why, preview, props, ...(recommended ? { recommended } : {}) }));

const section: LabSection = {
	id: 'unit',
	title: 'Unit page',
	blurb: 'A calmer unit page that is easy to find your way around, and goals that work.',
	order: 8,
	questions: [
		{
			id: 'layout',
			title: 'Layout',
			ask: 'How should the whole unit page be laid out? (Tabs, folds and links work in Look closer.)',
			layout: 'full',
			canvas: SCREEN,
			options: opts(Layout, [
				['A', 'Tabs', 'Notes, Cards, Goals, Level and About each on a tab under a short head.', { v: 'tabs' }],
				['B', 'One button', 'Only the next step is a button; the staircase is one thin line.', { v: 'one' }],
				['C', 'Compact head', 'Title, a level chip and one step on two short lines; the notes start right away.', { v: 'compact' }, true],
				['D', 'Section bar', 'A bar under the title that stays on top: Notes, Cards, Goals, Level, About.', { v: 'sticky' }],
				['E', 'Rail is the menu', 'Everything you go to sits in the left rail; the right is only the notes.', { v: 'railnav' }],
				['F', 'Study | reference', 'Notes on the left; level, goals and cards in their own column on the right.', { v: 'split' }],
				['G', 'Cards on their own page', 'Just the notes here; Cards · 24 opens the cards as a page of their own.', { v: 'cardsaway' }],
				['H', 'What to do next first', 'One sentence and one button first, then three tiles: Notes, Cards, Level.', { v: 'next' }],
				['I', 'Outline first', 'The parts of the notes as a contents list, with how well you know each.', { v: 'outline' }],
				['J', 'Reading mode', 'Just the notes, centred; the rest in a drawer behind Unit.', { v: 'reader' }],
				['K', 'Overview tiles', 'Notes, goals, level and cards as tiles; Read opens the notes.', { v: 'tiles' }],
				['L', 'Progress on the right', 'Parts on the left, notes in the middle, your level and goals on the right.', { v: 'panel' }],
				['M', 'Folded sections', 'Notes, Cards, Goals, Level and About as five lines; open the one you want.', { v: 'folds' }]
			])
		},
		{
			id: 'goals',
			title: 'Goals',
			ask: 'What should the goals show, and what should clicking one do? (Pick several to mix.)',
			multi: true,
			layout: 'wide',
			canvas: UPPER,
			options: opts(Base, [
				['A', 'Tick it yourself', 'A box you tick when you can do it. Needs a new saved tick per goal (server).', { goals: 'tick', level: 'chip', goalsFirst: true, start: 'cols' }],
				['B', 'How well you know it', 'Strong, shaky or new from your quiz answers, like the Exam prep road; already saved.', { goals: 'strength', level: 'chip', goalsFirst: true, start: 'cols' }, true],
				['C', 'Jump to its part', 'Plain links that jump to the part and flash it; a goal with no part says so.', { goals: 'jump', level: 'chip', goalsFirst: true, start: 'cols' }],
				['D', 'Quiz me on it', 'Click: a short quiz on just that goal. Needs one-goal quizzes (server).', { goals: 'quiz', level: 'chip', goalsFirst: true, start: 'cols' }],
				['E', 'Learn it with the tutor', 'Click: a lesson on just that goal in the dock.', { goals: 'tutor', level: 'chip', goalsFirst: true, start: 'cols' }],
				['F', 'Read, quiz or learn', 'Click: a small menu with all three. Quiz needs one-goal quizzes (server).', { goals: 'menu', level: 'chip', goalsFirst: true, start: 'cols' }],
				['G', 'Checklist at the top', 'The goals under the title, two columns, how well you know each.', { goals: 'top', level: 'chip' }],
				['H', 'Tucked away', 'One line, Goals · 6, that opens the list.', { goals: 'tucked', level: 'chip', goalsFirst: true, start: 'cols' }]
			])
		},
		{
			id: 'actions',
			title: 'Top buttons',
			ask: 'What should Review, Prove it, Learn and the Study and Edit menus become?',
			layout: 'wide',
			canvas: TOP,
			options: opts(Base, [
				['A', 'As today', 'Three big buttons; Study and Edit menus above them.', { acts: 'today' }],
				['B', 'One button and More', 'The next step as the one button; everything else in More.', { acts: 'one' }, true],
				['C', 'Split button', 'The next step with a ⋯ beside it holding the rest.', { acts: 'split' }],
				['D', 'Small, in the top bar', 'Three small buttons beside ← Map; the head is just the title.', { acts: 'bar' }],
				['E', 'Stuck to the bottom', 'The three buttons in a bar at the bottom edge while you scroll.', { acts: 'bottom' }],
				['F', 'One menu', 'The three buttons stay; Study and Edit become one More menu.', { acts: 'merged' }]
			])
		},
		{
			id: 'level',
			title: 'Levels staircase',
			ask: 'Where should the staircase go, and how big?',
			layout: 'wide',
			canvas: UPPER,
			options: opts(Base, [
				['A', 'As today', 'Full size under the head.', { level: 'today' }],
				['B', 'Chip in the head', 'A small Level 0 chip; click it for the staircase.', { level: 'chip' }, true],
				['C', 'One thin line', 'Five small steps, what the next needs and Quiz me on one line.', { level: 'slim' }],
				['D', 'Top of the rail', 'Small steps above the outline on the left.', { level: 'rail' }],
				['E', 'After the cards', 'Full size at the end, where you finish studying (shown scrolled there).', { level: 'end', start: 'level' }]
			])
		},
		{
			id: 'parts',
			title: 'Finding a part of the notes',
			ask: 'How should you get to a part of the notes?',
			layout: 'wide',
			canvas: UPPER,
			options: opts(Base, [
				['A', 'Left rail', 'The list stays on the left as you scroll (today).', { parts: 'rail', level: 'chip' }, true],
				['B', 'Jump to menu', 'One Jump to button over the notes that stays on top.', { parts: 'jump', level: 'chip' }],
				['C', 'Numbered pills', 'Every part as a pill over the notes, staying on top.', { parts: 'pills', level: 'chip' }],
				['D', 'Right margin', 'The list on the right, like a book’s contents.', { parts: 'right', level: 'chip' }],
				['E', 'Folded parts', 'No list: each part is one heading you open.', { parts: 'fold', level: 'chip' }]
			])
		},
		{
			id: 'summary',
			title: 'Summary paragraph',
			ask: 'What should happen to the long summary above the notes?',
			layout: 'wide',
			canvas: UPPER,
			options: opts(Base, [
				['A', 'As today', 'In full above the notes.', { summary: 'today', level: 'chip' }],
				['B', 'Two lines and More', 'Cut to two lines; More shows the rest.', { summary: 'clamp', level: 'chip' }, true],
				['C', 'Inside the notes', 'Becomes the notes’ first lines, under the form switch.', { summary: 'notes', level: 'chip' }],
				['D', 'Behind About', 'An About button by the title shows it.', { summary: 'hover', level: 'chip' }],
				['E', 'Gone', 'Only in Edit details; the notes say it anyway.', { summary: 'gone', level: 'chip' }]
			])
		}
	]
};

export default section;
