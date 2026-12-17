/*
 * MATH 151 as the Exam prep page gets it, in the app's own shapes (CourseGraph, Plan, Insights), copied from his
 * course on Dec 17: 16 units in 5 chapters (1 strong, 5 shaky, 10 not started, 19% ready), the plan behind by one
 * unit with 6 things today, you on "Increasing/decreasing, concavity, and the First Derivative Test", the final on
 * Jan 18. `STORE` holds them the way the page's course store does, so the real road and gauge draw them as they
 * would on the page. Its course id is made up: nothing here can reach a real course.
 */
import { CourseStore } from '#lib/api/events.svelte.ts';
import { roadmap } from '#lib/components/exam/roadmap.ts';
import type { CourseGraph, Insights, Plan, PlanItem, ReadinessBand, UnitState, UnitStatus } from '#lib/api/bindings.ts';
import { bandCounts } from '#lib/exam.ts';
import { examLine, status } from '#lib/plan.ts';

const COURSE_ID = 'lab-math-151';
/** today, for every countdown in the mocks */
export const NOW = new Date(2026, 11, 17, 12).getTime();
const EXAM_AT = 1800280800000;
const CREATED = 1796717763559;

type Row = [id: string, chapter: string, title: string, weight: number, minutes: number, band: ReadinessBand, score: number, status: UnitStatus, mastery: number, cards: number, due: number];
const V = '1. Vectors (§12.2–12.3)';
const L = '2. Limits & continuity (§2.2–2.6)';
const D = '3. Derivatives (§2.7–3.6)';
const A = '4. Applications of derivatives (§4.1, 4.3)';
const I = '5. Integrals (§4.9, 5.2, 5.3, 5.5)';
const ROWS: Row[] = [
	['01M9ABJPZ74S481A6MAS9SS0FN', V, 'Vectors, dot product, and projections', 2, 45, 'strong', 1, 'mastered', 1, 18, 0],
	['01M9ABJPZ7RCM8RJKZZDJ0KATZ', L, 'Computing limits: graphs, algebra, one-sided limits', 3, 60, 'shaky', 0.431, 'ready', 0.259, 23, 5],
	['01M9ABJPZ7RMMJ13X1WT28790N', L, 'Continuity and the Intermediate Value Theorem', 2, 40, 'shaky', 0.4, 'ready', 0.24, 9, 6],
	['01M9ABJPZ70VBCGMJ62AC8YDK0', L, 'Limits at infinity and asymptotes', 2, 30, 'shaky', 0.355, 'ready', 0.359, 15, 5],
	['01M9ABJPZ7G017K5RYEKPAMAQB', D, 'The derivative: definition, tangent lines, differentiability', 3, 55, 'notStarted', 0, 'ready', 0, 15, 6],
	['01M9ABJPZ7CSEVQ86F8Z003V8G', D, 'Power, exponential, product, and quotient rules', 3, 50, 'notStarted', 0, 'ready', 0, 12, 6],
	['01M9ABJPZ7VBXYZVD5QTPC3VXE', D, 'Derivatives of trigonometric functions', 2, 35, 'shaky', 0, 'ready', 0, 11, 5],
	['01M9ABJPZ78E5SA7EK3SXERQM3', D, 'The chain rule', 3, 50, 'notStarted', 0, 'ready', 0, 15, 6],
	['01M9ABJPZ7QCKS9V17FXZGSGSE', D, 'Implicit differentiation', 2, 35, 'notStarted', 0, 'ready', 0, 9, 3],
	['01M9ABJPZ7ZH79JK2VZ1NV3HRM', D, 'Derivatives of logarithms and logarithmic differentiation', 2, 40, 'notStarted', 0, 'ready', 0, 12, 5],
	['01M9ABJPZ7F4RFVKH4DCG5FM4H', A, 'Critical numbers and absolute extrema', 3, 45, 'notStarted', 0, 'ready', 0, 18, 0],
	['01M9ABJPZ78C2QH14Z498P28B3', A, 'Increasing/decreasing, concavity, and the First Derivative Test', 3, 50, 'shaky', 0.964, 'learning', 0.386, 13, 0],
	['01M9ABJPZ7HZ7HM61N4Z8YB1V3', I, 'Antiderivatives and initial value problems', 3, 45, 'notStarted', 0, 'ready', 0, 14, 5],
	['01M9ABJPZ7DKZWFSWTJPDB2738', I, 'The definite integral: signed area and properties', 2, 40, 'notStarted', 0, 'ready', 0, 13, 0],
	['01M9ABJPZ7YZ5B0FTQ5H74J571', I, 'The Fundamental Theorem of Calculus', 3, 30, 'notStarted', 0, 'locked', 0, 11, 0],
	['01M9ABJPZ7PHZ9W0Q6QD3S7FMD', I, 'u-Substitution', 3, 45, 'notStarted', 0, 'locked', 0, 12, 0]
];
const id = (i: number) => ROWS[i][0];
/** the unit you are on: the plan's first Learn today */
const YOU = 11;

export const GRAPH: CourseGraph = {
	course: {
		id: COURSE_ID,
		title: 'MATH 151',
		subject: 'Calculus 1',
		examAt: EXAM_AT,
		examLabel: 'Final exam',
		settings: {
			targetRetention: 0.9,
			masteryThreshold: 0.8,
			gating: 'auto',
			newCardsPerDay: 20,
			sessionMinutes: 20,
			mockExamDaysBefore: 2,
			askConfidence: true,
			typedAnswers: false,
			model: '',
			effort: 'normal',
			questionTypes: 'multipleChoice',
			bedtime: '23:30',
			wake: '07:30',
			look: null,
			flashcards: true,
			pretest: true
		},
		createdAt: CREATED,
		origin: null,
		share: null,
		priming: 'inProgress',
		visibility: 'private',
		quick: false
	},
	sources: [],
	units: ROWS.map(([uid, module, title, weight, estMinutes, band]) => ({
		id: uid,
		courseId: COURSE_ID,
		title,
		summary: '',
		objectives: [],
		estMinutes,
		weight,
		sourceRefs: [],
		module,
		pos: null,
		testedOut: false,
		masteredAt: band === 'strong' ? 1796888218008 : null,
		startedAt: band === 'notStarted' ? null : 1796902503456,
		prior: null,
		createdAt: CREATED
	})),
	prereqs: [
		[1, 2], [1, 3], [2, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [5, 10], [9, 12], [12, 14], [13, 14], [14, 15], [5, 11]
	].map(([a, b]) => ({ from: id(a), to: id(b) })),
	states: ROWS.map(([unitId, , , , , , , st, mastery, cardsTotal, cardsDue], i): UnitState => ({
		unitId,
		status: st,
		mastery,
		recall: i === 3 ? 0.448 : i === YOU ? 0.964 : null,
		recallAtExam: null,
		cardsTotal,
		cardsDue,
		cardsNew: cardsTotal - cardsDue,
		blockedBy: i === 14 ? [id(13)] : i === 15 ? [id(14)] : [],
		bestCheckpoint: i === 0 ? 1 : null
	})),
	readiness: {
		ready: 0.1877302348170602,
		unitsTotal: ROWS.length,
		unitsStrong: 1,
		units: ROWS.map(([unitId, , , , , band, score]) => ({ unitId, band, score }))
	},
	chats: []
};

const item = (kind: PlanItem['kind'], unit: number | null, title: string, minutes: number, difficulty: PlanItem['difficulty'] = null): PlanItem => ({
	kind,
	unitId: unit === null ? null : id(unit),
	title,
	minutes,
	done: false,
	depth: null,
	difficulty
});
const review = () => item('practice', null, 'Review quiz', 10, 'adaptive');
/** a unit's day: notes, a quiz, learn the misses, a re-quiz */
const learn = (u: number, minutes: number) => {
	const t = ROWS[u][2];
	return [item('notes', u, `Notes: ${t}`, 15), item('practice', u, `Quiz: ${t}`, 10, 'mixed'), item('learn', u, `Learn the misses: ${t}`, minutes), item('checkpoint', u, `Re-quiz: ${t}`, 10)];
};
/** `d` days from today (`base` 17: Dec 17), as the API writes a day */
const day = (d: number, base = 17) => {
	const at = new Date(2026, 11, base + d);
	return `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`;
};
/** what each of the 33 days to the exam holds, from today */
const DAYS: PlanItem[][] = [
	[review(), item('proveIt', null, 'Prove it: 10 units', 50), ...learn(YOU, 10)],
	learn(10, 10),
	[review(), ...learn(13, 20)],
	learn(14, 15),
	[review(), ...learn(15, 22)],
	...Array.from({ length: 25 }, (_, i) => (i % 2 ? [review()] : [])),
	[review(), item('mock', null, 'Mock exam', 45)],
	[],
	[]
];

export const PLAN: Plan = {
	courseId: COURSE_ID,
	generatedAt: 1797524330667,
	days: DAYS.map((items, d) => ({ day: day(d), items, isExamDay: d === DAYS.length - 1 })),
	pace: { kind: 'behind', units: 1 },
	notes: [
		'Mock exam on 2027-01-16, 2 days before the exam.',
		'2027-01-17 is a light consolidation day; no new learning in the last 2 days before the exam.',
		'Prove it today checks the 10 units you already know.',
		'All 5 units are learned by 2026-12-21.'
	],
	mode: 'full',
	usableMinutes: 7740,
	coverage: 1,
	headline: '',
	oneMoreHour: null
};

const RECALL = [
	0.62, 0.615, 0.611, 0.607, 0.604, 0.601, 0.598, 0.596, 0.593, 0.591, 0.589, 0.587, 0.585, 0.583, 0.581, 0.58, 0.578, 0.577, 0.575, 0.574, 0.572, 0.571, 0.57,
	0.569, 0.567, 0.566, 0.565, 0.564, 0.563, 0.562, 0.561, 0.56, 0.559
];
export const INSIGHTS: Insights = {
	forecast: RECALL.map((recall, d) => ({ day: day(d), recall })),
	dueWeek: 52,
	calibration: [
		{ confidence: 'guess', total: 0, correct: 0 },
		{ confidence: 'unsure', total: 0, correct: 0 },
		{ confidence: 'sure', total: 1, correct: 1 }
	],
	mistakes: [],
	weakObjectives: [
		{ unitId: id(3), objective: 'Find the horizontal and vertical asymptotes of a rational function (2.6 #49)', score: 0, attempts: 2 },
		{ unitId: id(2), objective: 'Check IVT hypotheses and use it to show an equation has a root in an interval', score: 0, attempts: 2 },
		{ unitId: id(1), objective: 'Apply the Squeeze Theorem (e.g. x^2 sin(1/x))', score: 0, attempts: 1 }
	],
	activity: Array.from({ length: 30 }, (_, d) => ({ day: day(d, -12), reviews: d === 23 ? 1 : 0, minutes: 0 }))
};

/** the course store the page reads, filled with MATH 151; it never loads (every resource already has its value) */
export const STORE = new CourseStore(COURSE_ID);
STORE.graph.value = GRAPH;
STORE.plan.value = PLAN;
STORE.insights.value = INSIGHTS;

/** the page's header and status line, worked out the way the page does */
export const EXAM_LINE = examLine(EXAM_AT, 'Final exam', NOW);
export const STATUS = status(PLAN, false)!;
export const COUNTS = bandCounts(GRAPH.readiness.units);
/** each unit's band, and the road's stops as TopicRoad works them out (so a mock can describe the picked stop) */
export const BANDS = new Map(GRAPH.readiness.units.map((u) => [u.unitId, u.band]));
export const ROAD = roadmap(GRAPH.units, BANDS, id(YOU));
export const READY = Math.round(GRAPH.readiness.ready * 100);
/** memory, as the folded line on today's page says it */
export const RECALL_NOW = Math.round(RECALL[0] * 100);
export const RECALL_EXAM = Math.round(RECALL[RECALL.length - 1] * 100);
export const TARGET = Math.round(GRAPH.course.settings.targetRetention * 100);
