/* Static content for the progress and motivation mocks (q27–q29): MATH 251's insights as the real
   `Insights` payload would carry them on Tue Dec 8 (exam Dec 20), plus the weekly and heat-grid figures the
   new options draw. */

import type { ActivityPoint, CalibrationBin, ForecastPoint, Mistake, WeakObjective } from '#lib/api/bindings.ts';
import { COURSE, UNITS } from '../data.ts';

const day = (y: number, m: number, d: number) => {
	const t = new Date(y, m - 1, d);
	return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
};
const at = (m: number, d: number, h = 19) => new Date(2026, m - 1, d, h).getTime();

export const TARGET = 0.9;

/** Recall from today (Dec 8) to the exam (Dec 20) without more review. */
const DECAY = [0.71, 0.695, 0.681, 0.667, 0.654, 0.641, 0.629, 0.617, 0.606, 0.595, 0.584, 0.574, 0.564];
export const FORECAST: ForecastPoint[] = DECAY.map((recall, i) => ({ day: day(2026, 12, 8 + i), recall }));

export const CALIBRATION: CalibrationBin[] = [
	{ confidence: 'guess', total: 14, correct: 6 },
	{ confidence: 'unsure', total: 31, correct: 17 },
	{ confidence: 'sure', total: 58, correct: 47 }
];

export const WEAK: WeakObjective[] = [
	{ unitId: 'u5', objective: 'Compute curvature with $\\kappa = |r′ \\times r″| / |r′|^3$', score: 0.42, attempts: 6 },
	{ unitId: 'u7', objective: 'Apply the multivariable chain rule with a tree diagram', score: 0.55, attempts: 9 },
	{ unitId: 'u6', objective: 'Interpret a partial derivative as a slope', score: 0.63, attempts: 5 }
];

export const MISTAKES: Mistake[] = [
	{ unitId: 'u7', prompt: 'If $z = f(x, y)$ with $x = x(t)$ and $y = y(t)$, what is $dz/dt$?', response: '$f_x \\, x′(t)$', correct: '$f_x \\, x′(t) + f_y \\, y′(t)$', confident: true, at: at(12, 6), cardId: 'k1', questionId: null, note: '' },
	{ unitId: 'u5', prompt: 'What is the curvature of a circle of radius 3?', response: '3', correct: '$1/3$', confident: true, at: at(12, 5), cardId: null, questionId: 'q1', note: '' },
	{ unitId: 'u2', prompt: 'Is the cross product commutative?', response: 'Yes', correct: 'No: $a \\times b = -(b \\times a)$', confident: false, at: at(12, 1), cardId: 'k2', questionId: null, note: '' }
];

/** Reviews per day, Nov 9 – Dec 8: studied Dec 3 – 8 (a six-day run), off Dec 2. */
const REVIEWS = [12, 0, 18, 25, 0, 0, 9, 31, 22, 0, 14, 40, 8, 0, 0, 27, 35, 19, 0, 12, 44, 20, 30, 0, 15, 22, 38, 10, 26, 33];
export const ACTIVITY: ActivityPoint[] = REVIEWS.map((reviews, i) => ({ day: day(2026, 11, 9 + i), reviews, minutes: Math.round(reviews * 1.3) }));

export const unitTitle = (id: string) => UNITS.find((u) => u.id === id)?.title ?? 'a unit';

/** The week Mon Dec 7 – Sun Dec 13 on Tuesday: `done` days studied, `today` marks Tuesday. */
export const WEEK = [
	{ d: 'M', done: true, today: false },
	{ d: 'T', done: true, today: true },
	{ d: 'W', done: false, today: false },
	{ d: 'T', done: false, today: false },
	{ d: 'F', done: false, today: false },
	{ d: 'S', done: false, today: false },
	{ d: 'S', done: false, today: false }
];
export const STREAK = 6;

/** The weekly minutes goal (q28 C). */
export const GOAL = { done: 180, goal: 300 };

/** Minutes studied this week, you and your friends (q28 B), by person id. */
export const WEEK_MINUTES: Record<string, number> = { me: 180, priya: 245, marcus: 95, ana: 150, jordan: 0 };

/** How ready each course is for its exam (q29 C): recall over the 90% target, by course id. */
export const READY: Record<string, number> = { m251: 0.79, e214: 0.93, c107: 0.69 };

/** Weeks across the heat grid (q27 C), Mondays, oldest first; the last is this week. */
export const WEEKS = ['Oct 19', 'Oct 26', 'Nov 2', 'Nov 9', 'Nov 16', 'Nov 23', 'Nov 30', 'Dec 7'];

/** Recall per unit per week; null before the unit was started. */
export const HEAT: Record<string, (number | null)[]> = {
	u1: [0.62, 0.76, 0.85, 0.9, 0.88, 0.92, 0.94, 0.95],
	u2: [null, 0.55, 0.7, 0.82, 0.86, 0.9, 0.91, 0.93],
	u3: [null, null, 0.5, 0.68, 0.8, 0.85, 0.89, 0.92],
	u4: [null, null, null, 0.45, 0.6, 0.72, 0.66, 0.74],
	u5: [null, null, null, null, 0.5, 0.62, 0.55, 0.48],
	u6: [null, null, null, null, 0.4, 0.58, 0.68, 0.6],
	u7: [null, null, null, null, null, 0.42, 0.55, 0.63],
	u8: [null, null, null, null, null, null, null, 0.3],
	u9: [null, null, null, null, null, null, null, null],
	u10: [null, null, null, null, null, null, null, null]
};

/** The exam this course counts down to. */
export const EXAM = { label: COURSE.exam.split(' · ')[0], date: COURSE.exam.split(' · ')[1] };
