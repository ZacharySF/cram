/* Extra static content for the sharing mocks (q17–q19): the course Priya shares (ECEN 214) as units on a map,
   what its import preview lists, and the figures the share sheet counts for MATH 251. */

import { SHARED } from '../people.ts';

/** A unit on a sharing map: grid place, status, and `mark` = what your probe answers said about it. */
export type MapUnit = { id: string; title: string; module: string; col: number; row: number; mark?: 'know' | 'shaky' | 'new' };

/** ECEN 214 as Priya built it: 9 units in 4 modules. */
export const ECEN_UNITS: MapUnit[] = [
	{ id: 'e1', title: 'Ohm’s law & power', module: 'Basics', col: 0, row: 0 },
	{ id: 'e2', title: 'Kirchhoff’s laws', module: 'Basics', col: 0, row: 1 },
	{ id: 'e3', title: 'Series & parallel', module: 'Basics', col: 1, row: 0 },
	{ id: 'e4', title: 'Node analysis', module: 'Analysis', col: 1, row: 1 },
	{ id: 'e5', title: 'Mesh analysis', module: 'Analysis', col: 2, row: 1 },
	{ id: 'e6', title: 'Thévenin & Norton', module: 'Analysis', col: 2, row: 0 },
	{ id: 'e7', title: 'Op amps', module: 'Op amps', col: 3, row: 0 },
	{ id: 'e8', title: 'Capacitors & inductors', module: 'Transients', col: 3, row: 1 },
	{ id: 'e9', title: 'First-order circuits', module: 'Transients', col: 4, row: 1 }
];

export const ECEN_EDGES: [string, string][] = [
	['e1', 'e3'], ['e2', 'e4'], ['e3', 'e6'], ['e4', 'e5'], ['e4', 'e6'], ['e6', 'e7'], ['e5', 'e8'], ['e8', 'e9']
];

/** Marks after two probe answers (q18 B): what you showed you know, what wobbled, the rest still open. */
export const PROBED: Record<string, MapUnit['mark']> = { e1: 'know', e2: 'know', e3: 'know', e4: 'shaky' };

export const MODULES = [...new Set(ECEN_UNITS.map((u) => u.module))];

/** ImportPreview fields the share carries beyond people.ts's SHARED. */
export const PREVIEW = {
	...SHARED,
	author: 'Priya Raman',
	revision: 3,
	exam: 'Final · Jan 2',
	quizzes: 4,
	size: '1.4 MB'
};

/** What the share sheet counts for MATH 251, whole course. */
export const SHARE_COUNTS = { units: 13, cards: 248 };
