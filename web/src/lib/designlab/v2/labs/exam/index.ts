// Exam prep page: the course's Exam prep page laid out again around the road of topics, which he wants bigger and
// the main focus, with the readiness meter as an element of its own and the folded memory line gone. Every preview
// draws the real road (TopicRoad) and, where it shows, the real gauge, on MATH 151 as it stands on Dec 17.
import type { LabOption, LabSection } from '../../types.ts';
import Layout from './Layout.svelte';
import MemoryQ from './MemoryQ.svelte';
import MeterQ from './MeterQ.svelte';
import Size from './Size.svelte';

/** the whole page at desktop size */
const SCREEN = { width: 1400, height: 900 };

type Props = Record<string, unknown>;
/** options of a question drawn by one mock */
const opts = (preview: LabOption['preview'], list: [string, string, string, Props, boolean?][]): LabOption[] =>
	list.map(([id, name, why, props, recommended]) => ({ id, name, why, preview, props, ...(recommended ? { recommended } : {}) }));

const section: LabSection = {
	id: 'exam',
	title: 'Exam prep page',
	blurb: 'The road of topics as the main thing on the page, the meter on its own.',
	order: 7,
	questions: [
		{
			id: 'layout',
			title: 'Layout',
			ask: 'How should the whole Exam prep page be laid out? (Click stops in Look closer.)',
			layout: 'full',
			canvas: SCREEN,
			options: opts(Layout, [
				['A', 'Meter band on top', 'Gauge and today’s list in a strip above; the road gets the full width below.', { v: 'band-top' }, true],
				['B', 'Meter band below', 'The road first at full width; readiness is a bar after it.', { v: 'band-bottom' }],
				['C', 'Meter in the header', 'A small chip at the end of the title line; the rest of the page is road.', { v: 'header' }],
				['D', 'Road fills the screen', 'The road is all you see on arrival; scroll down for how ready you are.', { v: 'hero' }],
				['E', 'Meter rail on the right', 'The road in a wide column; gauge, status and today in a rail of their own.', { v: 'rail' }],
				['F', 'Vertical road', 'One stop per line, top to bottom, big names beside each stop.', { v: 'vertical' }],
				['G', 'Sideways road', 'One long road you scroll left to right, opened at you, details under it.', { v: 'sideways' }],
				['H', 'Details docked beside', 'Click a stop and its details fill a panel on the right.', { v: 'docked' }],
				['I', 'Road and Readiness tabs', 'The road on one tab, the meter on the other.', { v: 'tabs' }],
				['J', 'Chapter districts', 'Each chapter gets its own row and its own band along the road.', { v: 'districts' }],
				['K', 'The climb', 'The road climbs from the bottom; the exam is the summit.', { v: 'climb' }],
				['L', 'Meter docked at the bottom', 'A readiness bar stuck to the bottom edge while the road scrolls.', { v: 'dock-bottom' }],
				['M', 'Chapter index on the left', 'Readiness per chapter in a column on the left, the road beside it.', { v: 'index' }],
				['N', 'Meter in the app sidebar', 'The gauge sits under the course menu; the page is all road.', { v: 'sidebar' }]
			])
		},
		{
			id: 'road-size',
			title: 'Road size',
			ask: 'How big should the stops and their names be? (Today: 28px stops, 12px names.)',
			canvas: SCREEN,
			options: opts(Size, [
				['A', 'A notch up', 'Stops 40px, names 14px: still seven stops to a row.', { stopSize: 40, labelSize: 14 }],
				['B', 'Big', 'Stops 52px, names 16px: easy to read from back in your chair.', { stopSize: 52, labelSize: 16 }, true],
				['C', 'Bigger', 'Stops 64px, names 18px: fewer stops to a row, more rows.', { stopSize: 64, labelSize: 18 }],
				['D', 'Poster', 'Stops 80px, names 20px: the road takes the whole screen.', { stopSize: 80, labelSize: 20 }]
			])
		},
		{
			id: 'meter',
			title: 'The meter',
			ask: 'What should the readiness meter look like on its own?',
			canvas: { width: 1100, height: 700 },
			options: opts(MeterQ, [
				['A', 'Big gauge, set apart', 'Today’s dial, half again as big, on a card of its own.', { v: 'gauge' }],
				['B', 'One bar', 'A cell per unit in one long bar, the counts at its end.', { v: 'bar' }, true],
				['C', 'Numbers only', '19% and the three counts, large, nothing else.', { v: 'numbers' }],
				['D', 'Ring round you', 'The you stop wears a ring filled to how ready you are.', { v: 'ring' }],
				['E', 'By chapter', 'A row of cells per chapter, so you see which one lags.', { v: 'chapters' }],
				['F', 'Header chip', 'A small chip at the end of the title line.', { v: 'chip' }]
			])
		},
		{
			id: 'memory',
			title: 'Memory numbers',
			ask: 'Where should recall, reviews this week, calibration and the recall chart go?',
			canvas: SCREEN,
			options: opts(MemoryQ, [
				['A', 'Gone from this page', 'Exam prep shows only the road and the meter.', { v: 'gone' }],
				['B', 'On the Review page', 'Recall, reviews, calibration and the chart sit with your reviews.', { v: 'review' }, true],
				['C', 'One tiny line in the header', 'Recall and reviews as small text at the end of the title line.', { v: 'header' }],
				['D', 'Inside the meter card', 'Recall, reviews and a small chart share the meter’s card.', { v: 'meter' }]
			])
		}
	]
};

export default section;
