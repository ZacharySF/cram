/*
 * Fake but realistic MATH 152 data for the Plan & progress mocks: 30 units (4 strong, 6 shaky, 20 not started), a
 * final exam on Mon Feb 1, today Wed Dec 16, and the adaptive plan in two states: Tuesday missed (its step rolled to
 * today, the rest spread out) and two steps done early (ahead by 2, finishing sooner). Counts only, never hours.
 */

export type Level = 'strong' | 'shaky' | 'new';
export type Unit = { name: string; level: Level };
export type Chapter = { name: string; short: string; units: Unit[] };

const u = (name: string, level: Level = 'new'): Unit => ({ name, level });

export const COURSE = { code: 'MATH 152', title: 'Calculus II', exam: 'Final exam' };
const DAY = 86_400_000;
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const START = new Date(2026, 11, 14);
export const TODAY = new Date(2026, 11, 16);
export const EXAM = new Date(2027, 1, 1);
export const DAYS_LEFT = Math.round((EXAM.getTime() - TODAY.getTime()) / DAY);
export const dow = (d: Date) => d.toLocaleDateString('en-US', { weekday: 'short' });
export const md = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export const CHAPTERS: Chapter[] = [
	{
		name: 'Techniques of integration',
		short: 'Integration',
		units: [u('Integration by parts', 'strong'), u('Trigonometric integrals', 'strong'), u('Trigonometric substitution', 'shaky'), u('Partial fractions', 'shaky'), u('Improper integrals', 'shaky'), u('Numerical integration')]
	},
	{
		name: 'Applications of integration',
		short: 'Applications',
		units: [u('Area between curves', 'strong'), u('Volumes by disks & washers', 'strong'), u('Volumes by shells', 'shaky'), u('Arc length', 'shaky'), u('Surface area'), u('Work & fluid force')]
	},
	{
		name: 'Differential equations',
		short: 'Diff. equations',
		units: [u('Separable equations', 'shaky'), u('Direction fields'), u('Exponential growth & decay'), u('Logistic models')]
	},
	{
		name: 'Sequences & series',
		short: 'Series',
		units: [u('Sequences'), u('Series & the divergence test'), u('Integral test'), u('Comparison tests'), u('Alternating series'), u('Ratio & root tests'), u('Power series'), u('Taylor & Maclaurin series')]
	},
	{
		name: 'Parametric & polar',
		short: 'Polar',
		units: [u('Parametric curves'), u('Calculus with parametric curves'), u('Polar coordinates'), u('Areas in polar'), u('Conic sections'), u('Polar conics')]
	}
];

export const UNITS = CHAPTERS.flatMap((c) => c.units);
export const COUNT = {
	strong: UNITS.filter((x) => x.level === 'strong').length,
	shaky: UNITS.filter((x) => x.level === 'shaky').length,
	new: UNITS.filter((x) => x.level === 'new').length,
	all: UNITS.length
};
export const LEVEL_WORD: Record<Level, string> = { strong: 'Strong', shaky: 'Shaky', new: 'Not started' };
/** A chapter's share of the way to strong: strong counts 1, shaky ½. */
export const chapterPct = (c: Chapter) => c.units.reduce((s, x) => s + (x.level === 'strong' ? 1 : x.level === 'shaky' ? 0.5 : 0), 0) / c.units.length;
export const pctLevel = (p: number): Level => (p >= 0.75 ? 'strong' : p > 0 ? 'shaky' : 'new');

/** Objectives per unit; only Trigonometric substitution's are named in the mocks. */
export const OBJ_NAMES: Record<string, string[]> = {
	'Trigonometric substitution': ['Pick the substitution from the root', 'Simplify with the identity', 'Switch back with a triangle', 'Change the limits of a definite integral']
};
const OBJ_LEVELS: Record<Level, Level[]> = { strong: ['strong', 'strong', 'strong', 'shaky'], shaky: ['strong', 'shaky', 'shaky', 'new'], new: ['new', 'new', 'new', 'new'] };
export const objectives = (x: Unit) =>
	OBJ_LEVELS[x.level].map((level, i) => ({ name: OBJ_NAMES[x.name]?.[i] ?? `${x.name}: objective ${i + 1}`, level }));

/* Readiness: the share of the exam you would likely get right, with an honest band. */
export const READY = { now: { lo: 17, mid: 23, hi: 30 }, onPlan: { lo: 76, mid: 84, hi: 90 }, seen: 10, answers: 142, goal: 'B' };
export const GRADES = [
	{ g: 'A', min: 90, strong: 27 },
	{ g: 'B', min: 80, strong: 23 },
	{ g: 'C', min: 70, strong: 19 },
	{ g: 'D', min: 60, strong: 15 },
	{ g: 'F', min: 0, strong: 0 }
];
export const gradeOf = (score: number) => GRADES.find((x) => score >= x.min)!.g;
/** A course with too little evidence to say anything. */
export const THIN = { name: 'C++ & OS', seen: 2, of: 26, answers: 9 };
/** What would raise the projected grade most, best first. */
export const RAISE = [
	{ what: 'Series convergence tests', detail: '5 units · not started', pts: 12 },
	{ what: 'Partial fractions', detail: 'shaky', pts: 4 },
	{ what: 'Trigonometric substitution', detail: 'shaky', pts: 4 },
	{ what: 'Volumes by shells', detail: 'shaky', pts: 3 },
	{ what: 'Areas in polar', detail: 'not started', pts: 3 }
];
/** Readiness so far, by date (the trend before today). */
export const HISTORY: [Date, number][] = [
	[new Date(2026, 11, 1), 0],
	[new Date(2026, 11, 4), 4],
	[new Date(2026, 11, 7), 9],
	[new Date(2026, 11, 10), 14],
	[new Date(2026, 11, 13), 19],
	[TODAY, 23]
];

/* The plan. */
export type Kind = 'learn' | 'revisit' | 'check' | 'practice';
export type Step = { kind: Kind; name: string; tag?: 'rolled' | 'early' };
export type Day = { date: Date; d: number; steps: Step[]; cards: number; past: boolean; missed: boolean };
export type PlanState = 'behind' | 'ahead';
export const KIND_WORD: Record<Kind, string> = { learn: 'Learn', revisit: 'Revisit', check: 'Checkpoint', practice: 'Practice' };
export const TODAY_D = 2;

/** New units in chapter order, a shaky one revisited after every third, a checkpoint closing each chapter. */
function queue(): Step[] {
	const shaky = UNITS.filter((x) => x.level === 'shaky').map((x) => x.name);
	const out: Step[] = [];
	let n = 0;
	for (const c of CHAPTERS) {
		const fresh = c.units.filter((x) => x.level === 'new');
		for (const x of fresh) {
			out.push({ kind: 'learn', name: x.name });
			if (++n % 3 === 0 && shaky.length) out.push({ kind: 'revisit', name: shaky.shift()! });
		}
		if (fresh.length) out.push({ kind: 'check', name: c.short });
	}
	for (const name of shaky) out.push({ kind: 'revisit', name });
	return out;
}

const ALL = queue();
const N = ALL.length;
/** Learning days in the base plan, Dec 14 to Jan 24; practice after. */
const SPAN = 42;
const at = (d: number) => Math.min(N, Math.ceil((d * N) / SPAN));

export type Plan = { days: Day[]; end: Date; today: Day; note: string; badge: string };

export function plan(state: PlanState): Plan {
	const total = Math.round((EXAM.getTime() - START.getTime()) / DAY);
	const days: Day[] = [];
	// behind: today takes Tuesday's step on top of its own, and what follows spreads over the days left
	const rest = N - at(TODAY_D + 1);
	const spread = (k: number) => at(TODAY_D + 1) + Math.min(rest, Math.ceil((k * rest) / (SPAN - TODAY_D - 1)));
	for (let d = 0; d < total; d++) {
		let steps: Step[];
		if (d < TODAY_D) {
			steps = ALL.slice(at(d), at(d + 1));
			if (state === 'ahead' && d === 1) steps = [...steps, ...ALL.slice(at(2), at(2) + 2).map((s) => ({ ...s, tag: 'early' as const }))];
		} else if (state === 'behind') {
			steps =
				d === TODAY_D
					? [...ALL.slice(at(1), at(2)).map((s) => ({ ...s, tag: 'rolled' as const })), ...ALL.slice(at(2), at(3))]
					: ALL.slice(spread(d - TODAY_D - 1), spread(d - TODAY_D));
		} else steps = ALL.slice(Math.min(N, at(d) + 2), Math.min(N, at(d + 1) + 2));
		days.push({ date: addDays(START, d), d, steps, cards: 10 + ((d * 7) % 11), past: d < TODAY_D, missed: state === 'behind' && d === 1 });
	}
	const last = days.reduce((m, x) => (x.steps.length ? x.d : m), 0);
	for (const x of days) if (x.d > last) x.steps = [{ kind: 'practice', name: (x.d - last) % 2 ? 'Practice exam' : 'Weak spots' }];
	const end = addDays(START, last);
	const baseEnd = addDays(START, SPAN - 2);
	const early = Math.round((baseEnd.getTime() - end.getTime()) / DAY);
	return {
		days,
		end,
		today: days[TODAY_D],
		badge: state === 'behind' ? 'Tue rolled to today' : 'Ahead by 2',
		note: state === 'behind' ? `Tuesday's step moved to today; the rest spread out. Still done by ${md(end)}.` : `2 steps done early. Done by ${md(end)}, ${early} days sooner.`
	};
}

export const stepLabel = (s: Step) => (s.kind === 'practice' ? s.name : `${KIND_WORD[s.kind]}: ${s.name}`);
/** A day's load in counts, never time: "2 steps · 14 cards", or just the cards on a review-only day. */
export const dayCount = (d: Day) => `${d.steps.length ? `${d.steps.length} ${d.steps.length === 1 ? 'step' : 'steps'} · ` : ''}${d.cards} cards`;
