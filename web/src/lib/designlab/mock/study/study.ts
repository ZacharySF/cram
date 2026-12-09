/* What the study mocks (q24–q26) draw: MATH 251's plan from today (Tue, Dec 8) to Exam 2 (Sun, Dec 20), its
   quizzes, and the practice quiz just finished. Unit names follow mock/data.ts. */

export type PlanKind = 'learn' | 'review' | 'checkpoint' | 'mock' | 'consolidate' | 'rest';
export type PlanItem = { kind: PlanKind; title: string; minutes: number; unit?: string; done?: boolean };
export type PlanDay = { date: number; wd: string; available: number; usual?: number; items: PlanItem[]; exam?: boolean };

export const EXAM = { label: 'Exam 2', day: 'Sun, Dec 20', time: '9:00 AM', daysLeft: 12 };
export const TODAY = 8;

/** Units planned before the exam, with the tone each wears as a calendar dot (the palette's three, their blend, ink). */
export const PLAN_UNITS: { id: string; title: string; tone: string }[] = [
	{ id: 'u7', title: 'Chain rule', tone: 'var(--dx-a1)' },
	{ id: 'u8', title: 'Gradient & directional derivative', tone: 'var(--dx-a2)' },
	{ id: 'u4', title: 'Vector functions', tone: 'var(--dx-a3)' },
	{ id: 'u9', title: 'Lagrange multipliers', tone: 'color-mix(in oklch, var(--dx-a1), var(--dx-a3))' },
	{ id: 'u10', title: 'Double integrals', tone: 'var(--dx-ink)' }
];

// Dec 7, 2026 is a Monday
const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const day = (date: number, available: number, items: PlanItem[], usual?: number): PlanDay => ({ date, wd: WD[(date - 7) % 7], available, usual, items });
const rv = (minutes: number, title = 'Review'): PlanItem => ({ kind: 'review', title, minutes });
const learn = (unit: string, title: string, minutes: number, part?: number, done = false): PlanItem => ({ kind: 'learn', unit, title: `Learn: ${title}${part ? ` (${part})` : ''}`, minutes, done });
const check = (unit: string, title: string): PlanItem => ({ kind: 'checkpoint', unit, title: `Checkpoint: ${title}`, minutes: 10 });

/** Today first; Dec 17 has its minutes raised for the mock exam (usually 45). */
export const PLAN: PlanDay[] = [
	day(8, 45, [learn('u7', 'Chain rule', 15, 2, true), rv(20, 'Review 38 cards'), check('u7', 'Chain rule')]),
	day(9, 45, [rv(15), learn('u8', 'Gradient & directional derivative', 30, 1)]),
	day(10, 45, [rv(10), learn('u8', 'Gradient & directional derivative', 25, 2), check('u8', 'Gradient & directional derivative')]),
	day(11, 45, [rv(15), learn('u4', 'Vector functions', 20), check('u4', 'Vector functions')]),
	day(12, 60, [rv(15), learn('u9', 'Lagrange multipliers', 45, 1)]),
	day(13, 30, [rv(10), learn('u9', 'Lagrange multipliers', 20, 2)]),
	day(14, 45, [rv(10), learn('u9', 'Lagrange multipliers', 25, 3), check('u9', 'Lagrange multipliers')]),
	day(15, 45, [rv(15), learn('u10', 'Double integrals', 30, 1)]),
	day(16, 45, [rv(10), learn('u10', 'Double integrals', 25, 2), check('u10', 'Double integrals')]),
	day(17, 60, [rv(15), { kind: 'mock', title: 'Mock exam', minutes: 45 }], 45),
	day(18, 45, [rv(30)]),
	day(19, 60, [rv(20), { kind: 'consolidate', title: 'Consolidate fading units', minutes: 40 }]),
	{ date: 20, wd: 'Sun', available: 0, items: [], exam: true }
];

export const FIT = {
	head: 'Tight',
	body: 'It fits, using most of your time. One lost day would push it over; 15 more minutes on weekends would give slack.',
	notes: ['Mock exam on Thursday, Dec 17, three days out, so there is time to fix what it finds.', 'No new units in the last two days: only review and consolidation.']
};

export const used = (d: PlanDay) => d.items.reduce((s, x) => s + x.minutes, 0);
export const unitsOf = (d: PlanDay) => [...new Set(d.items.map((x) => x.unit).filter((u): u is string => !!u))];
export const toneOf = (unit: string) => PLAN_UNITS.find((u) => u.id === unit)?.tone ?? 'var(--dx-ink-3)';

// ── quizzes ──

export type QuizState = 'ready' | 'passed' | 'notyet' | 'done';
export type MockQuiz = { id: string; kind: 'Checkpoint' | 'Practice'; title: string; units: string[]; count: number; date: string; ago: string; state: QuizState; score: number | null };

/** Newest first; the practice quiz taken this morning is the one q26 shows the results of. */
export const QUIZZES: MockQuiz[] = [
	{ id: 'z1', kind: 'Checkpoint', title: 'Checkpoint: Chain rule', units: ['Chain rule'], count: 5, date: 'Tue, Dec 8', ago: 'Made today', state: 'ready', score: null },
	{ id: 'z2', kind: 'Practice', title: 'Practice: Partial derivatives, Chain rule', units: ['Partial derivatives', 'Chain rule'], count: 8, date: 'Tue, Dec 8', ago: 'Today', state: 'done', score: 0.625 },
	{ id: 'z3', kind: 'Checkpoint', title: 'Checkpoint: Vector functions', units: ['Vector functions'], count: 5, date: 'Sun, Dec 6', ago: '2 days ago', state: 'notyet', score: 0.6 },
	{ id: 'z4', kind: 'Checkpoint', title: 'Checkpoint: Partial derivatives', units: ['Partial derivatives'], count: 5, date: 'Sat, Dec 5', ago: '3 days ago', state: 'passed', score: 0.9 },
	{ id: 'z5', kind: 'Practice', title: 'Practice: Vector functions, Arc length & curvature', units: ['Vector functions', 'Arc length & curvature'], count: 6, date: 'Thu, Dec 3', ago: '5 days ago', state: 'done', score: 0.67 },
	{ id: 'z6', kind: 'Checkpoint', title: 'Checkpoint: Lines & planes', units: ['Lines & planes'], count: 4, date: 'Sat, Nov 28', ago: '10 days ago', state: 'passed', score: 0.88 },
	{ id: 'z7', kind: 'Checkpoint', title: 'Checkpoint: Cross product', units: ['Cross product'], count: 4, date: 'Tue, Nov 24', ago: '2 weeks ago', state: 'passed', score: 0.92 },
	{ id: 'z8', kind: 'Checkpoint', title: 'Checkpoint: Vectors & the dot product', units: ['Vectors & the dot product'], count: 4, date: 'Sun, Nov 22', ago: '2 weeks ago', state: 'passed', score: 0.85 }
];

/** Today's state words (routes/c/[id]/(shell)/quizzes). */
export const STATE_LABEL: Record<QuizState, string> = { ready: 'Ready to take', passed: 'Passed', notyet: 'Not yet', done: 'Done' };
export const pct = (x: number) => `${Math.round(x * 100)}%`;

// ── the results of z2 ──

export type ResultQ = { unit: string; objective: string; prompt: string; you: string; answer: string; why: string; right: boolean; conf: number };

export const RESULT = {
	kind: 'Practice',
	title: 'Practice: Partial derivatives, Chain rule',
	score: 0.625,
	passMark: 0.7,
	right: 5,
	questions: [
		{ unit: 'Partial derivatives', objective: 'Compute $f_x$, $f_y$ and second partials', prompt: 'If $f(x,y) = x^2y + \\sin y$, what is $f_x$?', you: '$2xy$', answer: '$2xy$', why: 'Hold $y$ fixed: $\\sin y$ is a constant and vanishes, and $x^2y$ gives $2xy$.', right: true, conf: 9 },
		{ unit: 'Partial derivatives', objective: 'Compute $f_x$, $f_y$ and second partials', prompt: 'For $f(x,y) = 3xy$, find $f_y(2,1)$.', you: '$6$', answer: '$6$', why: '$f_y = 3x$, so $f_y(2,1) = 6$.', right: true, conf: 8 },
		{ unit: 'Partial derivatives', objective: 'Compute $f_x$, $f_y$ and second partials', prompt: 'When both are continuous, $f_{xy}$ equals…', you: '$f_{yx}$', answer: '$f_{yx}$', why: 'Clairaut’s theorem.', right: true, conf: 7 },
		{ unit: 'Partial derivatives', objective: 'Write the tangent plane to $z=f(x,y)$', prompt: 'The tangent plane to $z = x^2 + y^2$ at $(1, 1, 2)$?', you: '$z = x + y$', answer: '$z = 2x + 2y - 2$', why: '$f_x = 2x$ and $f_y = 2y$ are both $2$ at $(1,1)$, so $z = 2 + 2(x-1) + 2(y-1)$.', right: false, conf: 8 },
		{ unit: 'Chain rule', objective: 'Apply the chain rule with tree diagrams', prompt: 'If $z = f(x,y)$ with $x = x(t)$ and $y = y(t)$, what is $dz/dt$?', you: '$f_x\\,x\'(t) + f_y\\,y\'(t)$', answer: '$f_x\\,x\'(t) + f_y\\,y\'(t)$', why: '$z$ depends on $t$ through both $x$ and $y$; each path adds its own rate.', right: true, conf: 9 },
		{ unit: 'Chain rule', objective: 'Apply the chain rule with tree diagrams', prompt: '$z = x^2y$ with $x = \\cos t$, $y = \\sin t$. Find $dz/dt$ at $t = 0$.', you: '$0$', answer: '$1$', why: '$dz/dt = 2xy\\,(-\\sin t) + x^2\\cos t$. At $t = 0$ the first term is $0$ and the second is $1$.', right: false, conf: 5 },
		{ unit: 'Chain rule', objective: 'Apply the chain rule with tree diagrams', prompt: 'With $w = f(x,y)$, $x = s + t$, $y = st$: how many terms does $\\partial w/\\partial s$ have?', you: '$2$', answer: '$2$', why: 'One per path from $w$ to $s$: through $x$ and through $y$.', right: true, conf: 6 },
		{ unit: 'Partial derivatives', objective: 'Use the linearization to estimate values', prompt: 'Use the linearization of $\\sqrt{x^2+y^2}$ at $(3,4)$ to estimate $f(3.1,\\,3.9)$.', you: '$5.1$', answer: '$4.98$', why: '$L = 5 + \\tfrac35(0.1) + \\tfrac45(-0.1) = 4.98$.', right: false, conf: 3 }
	] satisfies ResultQ[]
};

/** Today's confidence words for a 1–10 feeling (routes/c/[id]/quiz/[qid] shows sure, unsure, guessing). */
export const confWord = (c: number) => (c >= 7 ? 'sure' : c >= 4 ? 'unsure' : 'guessing');

/** By objective, in question order, as today's results pane groups them. */
export const OBJECTIVES = [...new Set(RESULT.questions.map((q) => q.objective))].map((objective) => {
	const qs = RESULT.questions.filter((q) => q.objective === objective);
	return { objective, score: qs.filter((q) => q.right).length / qs.length };
});

export const MISSES = RESULT.questions.map((q, i) => ({ ...q, n: i + 1 })).filter((q) => !q.right);
