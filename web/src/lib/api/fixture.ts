/**
 * Development-only demo data behind the same `Api` interface as the server: a MATH 251 (Calculus III) course with
 * a unit map, prerequisites, cards with memory, chats (one asking an inline question, one branch), quizzes, a plan
 * and insights. Writes mutate it in memory and emit the same events the server would, with agent replies streamed
 * word by word, so every screen can be exercised and screenshotted without `cram` running. Loaded only when
 * `?fixture=1` or `VITE_FIXTURE=1` is set in a dev build; the UI labels it "Demo data".
 */
import type { Api, StreamState } from './client.ts';
import type {
	AgentInfo,
	Answer,
	Card,
	CardKind,
	Chat,
	ChatMessage,
	CheckResult,
	Course,
	CourseGraph,
	CourseSettings,
	Event,
	Insights,
	Memory,
	NextDue,
	Plan,
	PlanDay,
	PlanItem,
	Prereq,
	Question,
	Quiz,
	QuizConfig,
	Rating,
	ReviewItem,
	ReviewLog,
	Source,
	Unit,
	UnitState,
	UnitStatus
} from './bindings.ts';
import { DAY, HOUR, MIN, dayKey, startOfToday, weekdayIndex } from '../format.ts';
import { ancestors, clozeAnswers, sameAnswer, topoOrder } from '../model.ts';

const now = () => Date.now();
let seq = 0;
const id = (p: string) => `${p}_${(++seq).toString(36).padStart(4, '0')}${Math.random().toString(36).slice(2, 6)}`;
const clone = <T>(v: T): T => structuredClone(v);
const wait = (ms: number) => {
	const { promise, resolve } = Promise.withResolvers<void>();
	setTimeout(resolve, ms);
	return promise;
};

const SETTINGS: CourseSettings = {
	targetRetention: 0.9,
	dailyMinutes: [75, 75, 60, 75, 45, 120, 120],
	masteryThreshold: 0.8,
	gating: 'strict',
	newCardsPerDay: 20,
	sessionMinutes: 25,
	mockExamDaysBefore: 3,
	askConfidence: true,
	typedAnswers: false,
	model: ''
};

type UnitSeed = {
	key: string;
	title: string;
	module: string;
	summary: string;
	objectives: string[];
	est: number;
	weight: number;
	locator: string;
	/** days ago mastered; null = not mastered */
	mastered: number | null;
	started: number | null;
	cards: [CardKind, string, string, string][];
};

const UNITS: UnitSeed[] = [
	{
		key: 'vec',
		title: 'Vectors and the dot product',
		module: 'Vectors and space',
		summary: 'Vectors in $\\mathbb{R}^3$, length, and the dot product $\\mathbf a\\cdot\\mathbf b = |\\mathbf a||\\mathbf b|\\cos\\theta$ for angles and projections.',
		objectives: ['Compute lengths, unit vectors and dot products', 'Find the angle between two vectors', 'Project one vector onto another'],
		est: 40,
		weight: 2,
		locator: 'Stewart §12.2–12.3',
		mastered: 16,
		started: 20,
		cards: [
			['basic', 'What is $\\mathbf a\\cdot\\mathbf b$ in terms of lengths and angle?', '$|\\mathbf a||\\mathbf b|\\cos\\theta$', 'From the law of cosines on the triangle $\\mathbf a, \\mathbf b, \\mathbf a-\\mathbf b$.'],
			['basic', 'When are two nonzero vectors orthogonal?', 'When $\\mathbf a\\cdot\\mathbf b = 0$', '$\\cos\\theta = 0$ exactly when $\\theta = \\pi/2$.'],
			['cloze', 'The scalar projection of $\\mathbf b$ onto $\\mathbf a$ is {{$\\dfrac{\\mathbf a\\cdot\\mathbf b}{|\\mathbf a|}$}}.', '', 'Length of the shadow of $\\mathbf b$ on the line of $\\mathbf a$.']
		]
	},
	{
		key: 'cross',
		title: 'The cross product',
		module: 'Vectors and space',
		summary: 'A vector orthogonal to both factors with length equal to the parallelogram’s area; orientation by the right-hand rule.',
		objectives: ['Compute $\\mathbf a\\times\\mathbf b$ with a determinant', 'Use $|\\mathbf a\\times\\mathbf b|$ for areas and volumes'],
		est: 35,
		weight: 2,
		locator: 'Stewart §12.4',
		mastered: 14,
		started: 17,
		cards: [
			['basic', 'What is $|\\mathbf a\\times\\mathbf b|$?', '$|\\mathbf a||\\mathbf b|\\sin\\theta$, the area of the parallelogram they span', ''],
			['basic', 'Volume of the parallelepiped spanned by $\\mathbf a,\\mathbf b,\\mathbf c$?', '$|\\mathbf a\\cdot(\\mathbf b\\times\\mathbf c)|$', 'The scalar triple product.'],
			['explain', 'Explain why $\\mathbf a\\times\\mathbf a = \\mathbf 0$.', 'The angle is 0, so $\\sin\\theta=0$; also the determinant has two equal rows.', '']
		]
	},
	{
		key: 'planes',
		title: 'Lines and planes',
		module: 'Vectors and space',
		summary: 'Vector and symmetric equations of lines; planes from a point and a normal vector; distances.',
		objectives: ['Write the equation of a plane through a point with a given normal', 'Find where a line meets a plane', 'Compute the distance from a point to a plane'],
		est: 45,
		weight: 2,
		locator: 'Stewart §12.5',
		mastered: 12,
		started: 14,
		cards: [
			['basic', 'Equation of the plane through $(x_0,y_0,z_0)$ with normal $\\langle a,b,c\\rangle$?', '$a(x-x_0)+b(y-y_0)+c(z-z_0)=0$', ''],
			['problem', 'Distance from $(1,2,3)$ to the plane $2x - y + 2z = 1$.', '$\\dfrac{|2-2+6-1|}{\\sqrt{4+1+4}} = \\dfrac{5}{3}$', 'Use $D = |ax_0+by_0+cz_0-d|/\\sqrt{a^2+b^2+c^2}$.']
		]
	},
	{
		key: 'curves',
		title: 'Vector functions and space curves',
		module: 'Vector functions',
		summary: 'Curves $\\mathbf r(t)$, their derivatives as tangent vectors, arc length and curvature.',
		objectives: ['Differentiate and integrate vector functions', 'Compute arc length', 'Find the unit tangent vector'],
		est: 50,
		weight: 1,
		locator: 'Stewart §13.1–13.3',
		mastered: 9,
		started: 12,
		cards: [
			['basic', 'Arc length of $\\mathbf r(t)$ for $a\\le t\\le b$?', '$\\displaystyle\\int_a^b |\\mathbf r\'(t)|\\,dt$', ''],
			['basic', 'Unit tangent vector $\\mathbf T(t)$?', '$\\mathbf r\'(t)/|\\mathbf r\'(t)|$', '']
		]
	},
	{
		key: 'multi',
		title: 'Functions of several variables',
		module: 'Partial derivatives',
		summary: 'Domains, level curves and surfaces, and limits along paths: a limit exists only if every path agrees.',
		objectives: ['Sketch level curves', 'Show a limit does not exist with two paths'],
		est: 40,
		weight: 2,
		locator: 'Stewart §14.1–14.2',
		mastered: 6,
		started: 8,
		cards: [
			['basic', 'How do you show $\\lim_{(x,y)\\to(0,0)} f$ does not exist?', 'Find two paths into $(0,0)$ that give different limits', ''],
			['basic', 'What is a level curve of $f(x,y)$?', 'The set where $f(x,y)=k$ for a constant $k$', '']
		]
	},
	{
		key: 'partials',
		title: 'Partial derivatives',
		module: 'Partial derivatives',
		summary: 'Rates of change holding the other variables fixed; tangent planes and linear approximation.',
		objectives: ['Compute $f_x$, $f_y$ and second partials', 'Write the tangent plane to $z=f(x,y)$', 'Use the linearization to estimate values'],
		est: 55,
		weight: 3,
		locator: 'Stewart §14.3–14.4',
		mastered: null,
		started: 2,
		cards: [
			['basic', 'Tangent plane to $z=f(x,y)$ at $(a,b)$?', '$z = f(a,b) + f_x(a,b)(x-a) + f_y(a,b)(y-b)$', ''],
			['basic', 'Clairaut’s theorem says…', '$f_{xy} = f_{yx}$ when both are continuous', ''],
			['explain', 'Explain what $f_x(a,b)$ means geometrically.', 'The slope of the curve cut from the surface by the plane $y=b$, at $x=a$.', '']
		]
	},
	{
		key: 'gradient',
		title: 'Chain rule and the gradient',
		module: 'Partial derivatives',
		summary: 'The multivariable chain rule; directional derivatives $D_{\\mathbf u}f = \\nabla f\\cdot\\mathbf u$ and why $\\nabla f$ points uphill.',
		objectives: ['Apply the chain rule with tree diagrams', 'Compute directional derivatives', 'Explain why the gradient is normal to level sets'],
		est: 60,
		weight: 3,
		locator: 'Stewart §14.5–14.6',
		mastered: null,
		started: null,
		cards: []
	},
	{
		key: 'extrema',
		title: 'Extrema and Lagrange multipliers',
		module: 'Partial derivatives',
		summary: 'Critical points and the second-derivative test; constrained optimisation with $\\nabla f = \\lambda\\nabla g$.',
		objectives: ['Classify critical points', 'Solve constrained problems with Lagrange multipliers'],
		est: 70,
		weight: 3,
		locator: 'Stewart §14.7–14.8',
		mastered: null,
		started: null,
		cards: []
	},
	{
		key: 'double',
		title: 'Double integrals',
		module: 'Multiple integrals',
		summary: 'Iterated integrals over general regions, Fubini, and polar coordinates $dA = r\\,dr\\,d\\theta$.',
		objectives: ['Set up iterated integrals over type I and II regions', 'Switch to polar coordinates'],
		est: 60,
		weight: 3,
		locator: 'Stewart §15.1–15.3',
		mastered: null,
		started: null,
		cards: []
	},
	{
		key: 'triple',
		title: 'Triple integrals and coordinates',
		module: 'Multiple integrals',
		summary: 'Triple integrals in rectangular, cylindrical and spherical coordinates; Jacobians.',
		objectives: ['Choose coordinates that fit the region', 'Use $dV=\\rho^2\\sin\\varphi\\,d\\rho\\,d\\varphi\\,d\\theta$'],
		est: 70,
		weight: 2,
		locator: 'Stewart §15.6–15.9',
		mastered: null,
		started: null,
		cards: []
	},
	{
		key: 'line',
		title: 'Line integrals and Green’s theorem',
		module: 'Vector calculus',
		summary: 'Work along a curve, conservative fields and potential functions, and Green’s theorem in the plane.',
		objectives: ['Evaluate line integrals', 'Test whether a field is conservative', 'Apply Green’s theorem'],
		est: 65,
		weight: 3,
		locator: 'Stewart §16.2–16.4',
		mastered: null,
		started: null,
		cards: []
	},
	{
		key: 'curl',
		title: 'Curl and divergence',
		module: 'Vector calculus',
		summary: '$\\nabla\\times\\mathbf F$ measures rotation, $\\nabla\\cdot\\mathbf F$ measures outflow per unit volume.',
		objectives: ['Compute curl and divergence', 'Interpret them physically'],
		est: 40,
		weight: 2,
		locator: 'Stewart §16.5',
		mastered: null,
		started: null,
		cards: []
	},
	{
		key: 'div',
		title: 'Divergence theorem',
		module: 'Vector calculus',
		summary: 'Flux out of a closed surface equals the integral of the divergence inside: $\\iint_S \\mathbf F\\cdot d\\mathbf S = \\iiint_E \\nabla\\cdot\\mathbf F\\,dV$.',
		objectives: ['Compute flux with the divergence theorem', 'Recognise when it simplifies a surface integral'],
		est: 55,
		weight: 3,
		locator: 'Stewart §16.9',
		mastered: null,
		started: null,
		cards: []
	}
];

const EDGES: [string, string][] = [
	['vec', 'cross'],
	['vec', 'planes'],
	['cross', 'planes'],
	['vec', 'curves'],
	['curves', 'multi'],
	['multi', 'partials'],
	['partials', 'gradient'],
	['gradient', 'extrema'],
	['multi', 'double'],
	['double', 'triple'],
	['gradient', 'line'],
	['double', 'line'],
	['partials', 'curl'],
	['curl', 'div'],
	['triple', 'div']
];

/** FSRS-6-shaped forgetting curve, for demo recall numbers. */
const recall = (m: Memory, at: number) =>
	m.phase === 'new' || m.lastReview === null ? 1 : Math.pow(1 + (19 / 81) * ((at - m.lastReview) / DAY / Math.max(0.1, m.stability)), -0.5);

type Db = {
	agent: AgentInfo;
	courses: Course[];
	sources: Source[];
	units: Unit[];
	prereqs: Prereq[];
	cards: Card[];
	chats: Chat[];
	messages: ChatMessage[];
	quizzes: Quiz[];
	logs: ReviewLog[];
	overrides: Map<string, Map<string, number>>;
	checkpoints: { unitId: string; score: number; passed: boolean; at: number }[];
};

function seed(): Db {
	const t = now();
	const today = startOfToday(t);
	const course: Course = {
		id: 'math251',
		title: 'MATH 251',
		subject: 'Calculus III, Engineering Mathematics',
		examAt: today + 11 * DAY + 8 * HOUR,
		examLabel: 'Final exam',
		settings: clone(SETTINGS),
		createdAt: t - 22 * DAY
	};
	const other: Course = {
		id: 'phys206',
		title: 'PHYS 206',
		subject: 'Newtonian mechanics for engineers',
		examAt: today + 17 * DAY + 13 * HOUR,
		examLabel: 'Final exam',
		settings: { ...clone(SETTINGS), dailyMinutes: [45, 45, 45, 45, 30, 60, 60] },
		createdAt: t - 30 * DAY
	};
	const sources: Source[] = [
		['MATH251-Fall26-syllabus.pdf', 'syllabus', 182_000],
		['Stewart-Calculus-9e-ch12-16.pdf', 'textbook', 24_800_000],
		['Lecture slides 18–24.pdf', 'slides', 6_200_000],
		['Final-2024.pdf', 'pastExam', 410_000]
	].map(([name, kind, bytes], i) => ({
		id: `src${i}`,
		courseId: course.id,
		name: name as string,
		kind: kind as Source['kind'],
		path: `/home/learner/.local/share/cram/courses/math251/sources/${name}`,
		bytes: bytes as number,
		addedAt: t - 22 * DAY + i * MIN
	}));
	const byKey = new Map<string, string>();
	const units: Unit[] = UNITS.map((s, i) => {
		const uid = `u_${s.key}`;
		byKey.set(s.key, uid);
		return {
			id: uid,
			courseId: course.id,
			title: s.title,
			summary: s.summary,
			objectives: s.objectives,
			estMinutes: s.est,
			weight: s.weight,
			sourceRefs: [{ sourceId: 'src1', locator: s.locator }],
			module: s.module,
			pos: null,
			testedOut: false,
			masteredAt: s.mastered === null ? null : t - s.mastered * DAY,
			startedAt: s.started === null ? null : t - s.started * DAY,
			createdAt: t - 22 * DAY + i * 1000
		};
	});
	const prereqs = EDGES.map(([a, b]) => ({ from: byKey.get(a)!, to: byKey.get(b)! }));
	const cards: Card[] = [];
	UNITS.forEach((s, ui) => {
		s.cards.forEach(([kind, front, back, explanation], ci) => {
			const learned = s.mastered !== null;
			const ageDays = s.started ?? 0;
			const stability = learned ? 3 + ((ui * 7 + ci * 3) % 9) : 0.8;
			// "planes" fades: reviewed long ago with short stability
			const lastReview = learned ? t - (s.key === 'planes' ? 9 * DAY : Math.min(ageDays, 2 + ((ui + ci) % 5)) * DAY) : s.started !== null && ci === 0 ? t - DAY : null;
			const phase = lastReview === null ? 'new' : 'review';
			const st = s.key === 'planes' ? 2.2 : stability;
			const mem: Memory = {
				phase,
				stability: phase === 'new' ? 0 : st,
				difficulty: phase === 'new' ? 0 : 4 + ((ci + ui) % 4),
				due: phase === 'new' ? t : (lastReview ?? t) + Math.round(st * 0.9) * DAY - (ui % 3 === 0 ? 2 * DAY : 0),
				lastReview,
				reps: phase === 'new' ? 0 : 3 + (ci % 3),
				lapses: ci === 1 && ui === 2 ? 2 : 0
			};
			cards.push({
				id: `c_${s.key}_${ci}`,
				unitId: byKey.get(s.key)!,
				kind,
				front,
				back,
				explanation,
				hint: '',
				sourceLocator: s.locator,
				memory: mem,
				suspended: false,
				leech: false,
				origin: 'agent',
				createdAt: t - (s.started ?? 0) * DAY
			});
		});
	});

	const builder: Chat = {
		id: 'chat_builder',
		courseId: course.id,
		title: 'Built the map',
		role: 'builder',
		unitIds: [],
		parentId: null,
		excerpt: '',
		branchMessageId: null,
		status: 'idle',
		error: '',
		createdAt: t - 22 * DAY,
		updatedAt: t - 22 * DAY
	};
	const tutor: Chat = {
		id: 'chat_tutor',
		courseId: course.id,
		title: 'Partial derivatives',
		role: 'tutor',
		unitIds: ['u_partials'],
		parentId: null,
		excerpt: '',
		branchMessageId: null,
		status: 'asking',
		error: '',
		createdAt: t - 2 * DAY,
		updatedAt: t - 20 * MIN
	};
	const branch: Chat = {
		id: 'chat_branch',
		courseId: course.id,
		title: 'Why hold y fixed?',
		role: 'tutor',
		unitIds: ['u_partials'],
		parentId: 'chat_tutor',
		excerpt: 'hold $y$ fixed and differentiate in $x$ alone',
		branchMessageId: 'm_t2',
		status: 'idle',
		error: '',
		createdAt: t - 40 * MIN,
		updatedAt: t - 35 * MIN
	};
	const m = (mid: string, chatId: string, author: ChatMessage['author'], text: string, ago: number, extra: Partial<ChatMessage> = {}): ChatMessage => ({
		id: mid,
		chatId,
		author,
		text,
		tool: null,
		widget: null,
		at: t - ago,
		entryId: `e_${mid}`,
		...extra
	});
	const messages: ChatMessage[] = [
		m('m_b0', 'chat_builder', 'learner', 'Only chapters 12–16 are on the final.', 22 * DAY),
		m('m_b1', 'chat_builder', 'system', '', 22 * DAY - MIN, { tool: { name: 'read', summary: 'Read the syllabus and Stewart ch. 12–16', ok: true } }),
		m('m_b2', 'chat_builder', 'system', '', 22 * DAY - 2 * MIN, { tool: { name: 'create_units', summary: 'Created 13 units in 5 modules with 15 prerequisites', ok: true } }),
		m(
			'm_b3',
			'chat_builder',
			'agent',
			'The map follows the syllabus: **vectors** first, then **vector functions**, **partial derivatives**, **multiple integrals**, and the **vector calculus** theorems at the end. The 2024 final leans hard on Lagrange multipliers and the divergence theorem, so those carry weight 3.\n\n```mermaid\ngraph LR\n  V[Vectors] --> P[Partials] --> G[Gradient] --> L[Line integrals]\n  P --> D[Double integrals] --> L\n```',
			22 * DAY - 3 * MIN
		),
		m('m_t0', 'chat_tutor', 'learner', 'Let’s learn partial derivatives.', 2 * DAY),
		m(
			'm_t1',
			'chat_tutor',
			'agent',
			'Before I explain anything, a prediction. Take $f(x,y) = x^2y + \\sin y$.',
			2 * DAY - MIN,
			{
				widget: {
					id: 'w_pred',
					kind: 'predict',
					prompt: 'What do you think $\\partial f/\\partial x$ is?',
					choices: [],
					askConfidence: true,
					askThinking: true,
					reply: { answer: '$2xy$', confidence: 'unsure', thinking: 'Treat y like a number, so sin y disappears?' }
				}
			}
		),
		m(
			'm_t2',
			'chat_tutor',
			'agent',
			'Right, and your thinking is exactly the move: to get $f_x$ you **hold $y$ fixed and differentiate in $x$ alone**. So $\\sin y$ is a constant and vanishes, and $x^2y$ gives $2xy$.\n\nGeometrically, $f_x(a,b)$ is the slope of the curve you get by slicing the surface with the plane $y=b$:\n\n$$f_x(a,b) = \\lim_{h\\to 0}\\frac{f(a+h,b)-f(a,b)}{h}$$',
			2 * DAY - 3 * MIN
		),
		m('m_t3', 'chat_tutor', 'system', '', 2 * DAY - 4 * MIN, { tool: { name: 'add_cards', summary: 'Added 3 cards to Partial derivatives', ok: true } }),
		m('m_t4', 'chat_tutor', 'agent', 'Now one for you, no hints.', 20 * MIN, {
			widget: {
				id: 'w_choice',
				kind: 'choice',
				prompt: 'For $g(x,y) = e^{xy}$, which is $g_y$?',
				choices: ['$e^{xy}$', '$xe^{xy}$', '$ye^{xy}$', '$xy\\,e^{xy-1}$'],
				askConfidence: true,
				askThinking: true,
				reply: null
			}
		}),
		m('m_r0', 'chat_branch', 'learner', '> hold $y$ fixed and differentiate in $x$ alone\n\nWhy is it allowed to just freeze $y$?', 40 * MIN),
		m(
			'm_r1',
			'chat_branch',
			'agent',
			'Because $f_x$ is *defined* that way: it asks how $f$ changes when only $x$ moves. Freezing $y=b$ turns $f$ into a one-variable function $g(x) = f(x,b)$, and $f_x(a,b) = g\'(a)$.',
			38 * MIN
		)
	];

	const qCfg: QuizConfig = {
		kind: 'checkpoint',
		unitIds: ['u_multi'],
		includePrereqs: true,
		count: 4,
		kinds: ['mcq', 'numeric', 'short', 'explain'],
		difficulty: 'mixed',
		timeLimitMin: null,
		passMark: 0.8,
		feedback: 'end',
		askConfidence: true,
		shuffle: true,
		instructions: ''
	};
	const doneQs: Question[] = [
		{
			id: 'q1',
			unitId: 'u_multi',
			kind: 'mcq',
			prompt: 'Along $y = mx$, $\\dfrac{xy}{x^2+y^2}$ tends to…',
			choices: ['$0$', '$\\dfrac{m}{1+m^2}$', '$m$', '$1$'],
			answer: '1',
			tolerance: 0,
			explanation: 'Substitute $y=mx$: $\\dfrac{mx^2}{x^2(1+m^2)} = \\dfrac{m}{1+m^2}$, which depends on $m$, so the limit does not exist.',
			objective: 'Show a limit does not exist with two paths',
			difficulty: 2
		},
		{
			id: 'q2',
			unitId: 'u_multi',
			kind: 'short',
			prompt: 'Name the level curves of $f(x,y)=x^2+y^2$.',
			choices: [],
			answer: 'circles centred at the origin',
			tolerance: 0,
			explanation: '$x^2+y^2=k$ is a circle of radius $\\sqrt k$.',
			objective: 'Sketch level curves',
			difficulty: 1
		},
		{
			id: 'q3',
			unitId: 'u_curves',
			kind: 'numeric',
			prompt: 'Arc length of $\\mathbf r(t)=\\langle 3t, 4t\\rangle$ for $0\\le t\\le 2$?',
			choices: [],
			answer: '10',
			tolerance: 0.01,
			explanation: '$|\\mathbf r\'(t)| = 5$, over an interval of length 2.',
			objective: 'Compute arc length',
			difficulty: 1
		},
		{
			id: 'q4',
			unitId: 'u_multi',
			kind: 'explain',
			prompt: 'Explain why checking the limit along every straight line is not enough.',
			choices: [],
			answer: 'Some functions agree on every line but differ along a curve such as $y=x^2$; a limit must agree along every path, not only lines.',
			tolerance: 0,
			explanation: 'Classic example: $\\dfrac{x^2y}{x^4+y^2}$ is 0 along lines but $1/2$ along $y=x^2$.',
			objective: 'Show a limit does not exist with two paths',
			difficulty: 3
		}
	];
	const done: Quiz = {
		id: 'quiz_done',
		courseId: course.id,
		title: 'Checkpoint: Functions of several variables',
		config: qCfg,
		status: 'done',
		questions: doneQs,
		answers: [
			{ questionId: 'q1', response: '1', confidence: 'sure', score: 1, feedback: '', gradedBy: 'auto', elapsedMs: 41_000 },
			{ questionId: 'q2', response: 'circles', confidence: 'sure', score: 1, feedback: '', gradedBy: 'auto', elapsedMs: 18_000 },
			{ questionId: 'q3', response: '5', confidence: 'sure', score: 0, feedback: '', gradedBy: 'auto', elapsedMs: 30_000 },
			{
				questionId: 'q4',
				response: 'Because a curve like y = x^2 can give a different value than all the lines.',
				confidence: 'unsure',
				score: 1,
				feedback: 'Exactly the point: a parabola can disagree with every line.',
				gradedBy: 'agent',
				elapsedMs: 95_000
			}
		],
		score: 0.75,
		passed: false,
		createdAt: t - 7 * DAY,
		startedAt: t - 7 * DAY + MIN,
		finishedAt: t - 7 * DAY + 6 * MIN,
		error: ''
	};
	const passed: Quiz = {
		...clone(done),
		id: 'quiz_passed',
		answers: done.answers.map((a) => ({ ...a, score: 1, response: a.questionId === 'q3' ? '10' : a.response })),
		score: 1,
		passed: true,
		createdAt: t - 6 * DAY,
		startedAt: t - 6 * DAY + MIN,
		finishedAt: t - 6 * DAY + 5 * MIN
	};
	const ready: Quiz = {
		id: 'quiz_ready',
		courseId: course.id,
		title: 'Checkpoint: Partial derivatives',
		config: { ...qCfg, unitIds: ['u_partials'], count: 5, feedback: 'immediate', timeLimitMin: 15 },
		status: 'ready',
		questions: [
			{
				id: 'p1',
				unitId: 'u_partials',
				kind: 'mcq',
				prompt: 'If $f(x,y) = x^3y^2$, what is $f_{xy}$?',
				choices: ['$6x^2y$', '$3x^2y^2$', '$6xy^2$', '$2x^3y$'],
				answer: '0',
				tolerance: 0,
				explanation: '$f_x = 3x^2y^2$, then differentiate in $y$: $6x^2y$.',
				objective: 'Compute $f_x$, $f_y$ and second partials',
				difficulty: 1
			},
			{
				id: 'p2',
				unitId: 'u_partials',
				kind: 'numeric',
				prompt: 'For $f(x,y) = x^2 + 3xy$, compute $f_y(2,1)$.',
				choices: [],
				answer: '6',
				tolerance: 0.001,
				explanation: '$f_y = 3x$, so $f_y(2,1) = 6$.',
				objective: 'Compute $f_x$, $f_y$ and second partials',
				difficulty: 1
			},
			{
				id: 'p3',
				unitId: 'u_partials',
				kind: 'trueFalse',
				prompt: 'If $f_{xy}$ and $f_{yx}$ are continuous, they are equal.',
				choices: ['True', 'False'],
				answer: '0',
				tolerance: 0,
				explanation: 'Clairaut’s theorem.',
				objective: 'Compute $f_x$, $f_y$ and second partials',
				difficulty: 1
			},
			{
				id: 'p4',
				unitId: 'u_partials',
				kind: 'multiSelect',
				prompt: 'Which are equations of the tangent plane to $z = x^2+y^2$ at $(1,1,2)$?',
				choices: ['$z = 2x + 2y - 2$', '$2x + 2y - z = 2$', '$z = x + y$', '$z - 2 = 2(x-1) + 2(y-1)$'],
				answer: '0,1,3',
				tolerance: 0,
				explanation: '$f_x = 2x$, $f_y = 2y$, both 2 at $(1,1)$; the three forms are rearrangements.',
				objective: 'Write the tangent plane to $z=f(x,y)$',
				difficulty: 2
			},
			{
				id: 'p5',
				unitId: 'u_partials',
				kind: 'explain',
				prompt: 'Use the linearization of $f(x,y)=\\sqrt{x^2+y^2}$ at $(3,4)$ to estimate $f(3.1, 3.9)$, and say why it is close.',
				choices: [],
				answer: '$L = 5 + \\tfrac35(0.1) + \\tfrac45(-0.1) = 4.98$; close because the step is small and $f$ is differentiable there.',
				tolerance: 0,
				explanation: 'The linearization is the tangent plane; near the point it hugs the surface.',
				objective: 'Use the linearization to estimate values',
				difficulty: 2
			}
		],
		answers: [],
		score: null,
		passed: null,
		createdAt: t - 30 * MIN,
		startedAt: null,
		finishedAt: null,
		error: ''
	};

	const logs: ReviewLog[] = [];
	for (let d = 29; d >= 0; d--) {
		const n = d % 7 === 3 ? 0 : 6 + ((d * 13) % 17);
		for (let k = 0; k < n; k++) {
			const c = cards[(d * 5 + k) % cards.length];
			const confidence = (['guess', 'unsure', 'sure'] as const)[(d + k) % 3];
			const right = confidence === 'sure' ? (d + k) % 11 !== 0 : confidence === 'unsure' ? (d + k) % 3 !== 0 : (d + k) % 2 === 0;
			logs.push({
				id: id('log'),
				cardId: c.id,
				unitId: c.unitId,
				at: today - d * DAY + 19 * HOUR + k * MIN,
				rating: right ? 'good' : 'again',
				confidence,
				response: '',
				predicted: 0.88,
				elapsedMs: 9000,
				confidentError: confidence === 'sure' && !right
			});
		}
	}

	return {
		agent: { available: true, version: '14.2.0', models: ['anthropic/claude-sonnet-5', 'openai/gpt-6'], running: 1, error: '' },
		courses: [course, other],
		sources,
		units,
		prereqs,
		cards,
		chats: [builder, tutor, branch],
		messages,
		quizzes: [ready, passed, done],
		logs,
		overrides: new Map(),
		checkpoints: [
			{ unitId: 'u_multi', score: 1, passed: true, at: t - 6 * DAY },
			...['u_vec', 'u_cross', 'u_planes', 'u_curves'].map((u, i) => ({ unitId: u, score: 0.85 + i * 0.03, passed: true, at: t - (16 - i * 2) * DAY }))
		]
	};
}

export function createFixture(): Api {
	const db = seed();
	const listeners = new Set<(e: Event) => void>();
	const emit = (e: Event) => {
		for (const l of listeners) l(clone(e));
	};
	const course = (cid: string) => {
		const c = db.courses.find((x) => x.id === cid);
		if (!c) throw new Error('That course no longer exists.');
		return c;
	};
	const unitsOf = (cid: string) => db.units.filter((u) => u.courseId === cid);
	const prereqsOf = (cid: string) => {
		const ids = new Set(unitsOf(cid).map((u) => u.id));
		return db.prereqs.filter((p) => ids.has(p.from) && ids.has(p.to));
	};

	function states(cid: string): UnitState[] {
		const c = course(cid);
		const t = now();
		const us = unitsOf(cid);
		const pre = prereqsOf(cid);
		const target = c.settings.targetRetention;
		const base = new Map<string, UnitStatus>();
		const out: UnitState[] = [];
		const order = topoOrder(us, pre);
		for (const uid of order) {
			const u = us.find((x) => x.id === uid)!;
			const cs = db.cards.filter((x) => x.unitId === uid && !x.suspended);
			const reviewed = cs.filter((x) => x.memory.phase !== 'new');
			const r = reviewed.length ? reviewed.reduce((s, x) => s + recall(x.memory, t), 0) / reviewed.length : null;
			const rExam = c.examAt && reviewed.length ? reviewed.reduce((s, x) => s + recall(x.memory, c.examAt!), 0) / reviewed.length : null;
			const best = Math.max(0, ...db.checkpoints.filter((k) => k.unitId === uid).map((k) => k.score));
			const blockedBy = pre.filter((p) => p.to === uid && !['mastered', 'fading'].includes(base.get(p.from) ?? 'locked')).map((p) => p.from);
			let status: UnitStatus;
			if (u.masteredAt !== null || u.testedOut) status = r !== null && r < target - 0.1 ? 'fading' : 'mastered';
			else if (blockedBy.length && c.settings.gating === 'strict') status = 'locked';
			else if (u.startedAt !== null || reviewed.length) status = 'learning';
			else status = 'ready';
			base.set(uid, status);
			const mastery = status === 'mastered' && !reviewed.length ? best : 0.6 * best + 0.4 * (r ?? 0);
			out.push({
				unitId: uid,
				status,
				mastery,
				recall: r,
				recallAtExam: rExam,
				cardsTotal: cs.length,
				cardsDue: cs.filter((x) => x.memory.phase !== 'new' && x.memory.due <= t).length,
				cardsNew: cs.filter((x) => x.memory.phase === 'new').length,
				blockedBy,
				bestCheckpoint: db.checkpoints.some((k) => k.unitId === uid) ? best : null
			});
		}
		return us.map((u) => out.find((s) => s.unitId === u.id)!);
	}

	function graph(cid: string): CourseGraph {
		return clone({
			course: course(cid),
			sources: db.sources.filter((s) => s.courseId === cid),
			units: unitsOf(cid),
			prereqs: prereqsOf(cid),
			states: states(cid),
			chats: db.chats.filter((x) => x.courseId === cid)
		});
	}

	function nextDue(c: Card, t: number): NextDue {
		const s = Math.max(1, c.memory.stability || 1);
		return { again: t + 10 * MIN, hard: t + Math.round(s * 1.2) * DAY, good: t + Math.round(s * 2.5) * DAY, easy: t + Math.round(s * 4) * DAY };
	}

	function plan(cid: string): Plan {
		const c = course(cid);
		const t = now();
		const today = startOfToday(t);
		const st = states(cid);
		const us = unitsOf(cid);
		const order = topoOrder(us, prereqsOf(cid)).filter((u) => !['mastered', 'fading'].includes(st.find((s) => s.unitId === u)!.status));
		const ov = db.overrides.get(cid) ?? new Map<string, number>();
		const last = c.examAt ? startOfToday(c.examAt) : today + 13 * DAY;
		const days: PlanDay[] = [];
		const queue = order.map((u) => ({ id: u, left: us.find((x) => x.id === u)!.estMinutes, part: 0, parts: 0 }));
		for (const q of queue) q.parts = 1;
		let short = 0;
		let used = 0;
		let avail = 0;
		for (let d = today, i = 0; d <= last; d += DAY, i++) {
			const key = dayKey(d);
			const isExam = c.examAt !== null && d === last;
			const available = isExam ? 0 : (ov.get(key) ?? c.settings.dailyMinutes[weekdayIndex(d)]);
			avail += available;
			const items: PlanItem[] = [];
			let room = available;
			const daysLeft = Math.round((last - d) / DAY);
			if (!isExam && available > 0) {
				const rev = Math.max(5, 22 - i * 2 + (i % 3) * 4);
				const dueNow = st.reduce((s, x) => s + x.cardsDue, 0);
				items.push({ kind: 'review', unitId: null, title: i === 0 ? `Review ${dueNow} cards` : 'Review', minutes: Math.min(room, rev), done: i === 0 && dueNow === 0 });
				room -= Math.min(room, rev);
				if (c.examAt && daysLeft === c.settings.mockExamDaysBefore && room >= 45) {
					items.push({ kind: 'mock', unitId: null, title: 'Mock exam', minutes: 45, done: false });
					room -= 45;
				}
				if (c.examAt && daysLeft === 1) {
					items.push({ kind: 'consolidate', unitId: null, title: 'Consolidate fading units', minutes: Math.min(room, 40), done: false });
					room = 0;
				}
				if (!c.examAt || daysLeft > 2) {
					while (room >= 15 && queue.length) {
						const q = queue[0];
						const u = us.find((x) => x.id === q.id)!;
						const take = Math.min(room, q.left);
						q.part++;
						const split = take < q.left || q.part > 1;
						if (split && q.parts < q.part) q.parts = q.part;
						items.push({ kind: 'learn', unitId: q.id, title: `Learn: ${u.title}${split ? ` (${q.part})` : ''}`, minutes: take, done: false });
						q.left -= take;
						room -= take;
						if (q.left <= 0) {
							queue.shift();
							if (room >= 10) {
								items.push({ kind: 'checkpoint', unitId: q.id, title: `Checkpoint: ${u.title}`, minutes: 10, done: false });
								room -= 10;
							}
						}
					}
				}
			} else if (!isExam) items.push({ kind: 'rest', unitId: null, title: 'Rest', minutes: 0, done: false });
			used += available - room;
			days.push({ day: key, available, items, isExamDay: isExam });
		}
		for (const q of queue) short += q.left;
		const fit: Plan['fit'] = !c.examAt ? { kind: 'open' } : short > 0 ? { kind: 'over', shortMinutes: short } : used >= avail * 0.85 ? { kind: 'tight' } : { kind: 'comfortable' };
		const notes: string[] = [];
		const mock = days.find((d) => d.items.some((x) => x.kind === 'mock'));
		if (mock) notes.push(`Mock exam on ${new Date(dayStartOf(mock.day)).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}, three days out, so there is time to fix what it finds.`);
		if (c.examAt) notes.push('No new units in the last two days: only review and consolidation.');
		if (fit.kind === 'over') notes.push('Lower-weight units are scheduled last; they are the ones that would be dropped.');
		return { courseId: cid, generatedAt: t, days, fit, notes };
	}
	const dayStartOf = (day: string) => {
		const [y, m, d] = day.split('-').map(Number);
		return new Date(y, m - 1, d).getTime();
	};

	function insights(cid: string): Insights {
		const c = course(cid);
		const t = now();
		const today = startOfToday(t);
		const end = c.examAt ? startOfToday(c.examAt) : today + 30 * DAY;
		const reviewed = db.cards.filter((x) => unitsOf(cid).some((u) => u.id === x.unitId) && x.memory.phase !== 'new');
		const forecast = [];
		for (let d = today; d <= end; d += DAY) {
			const at = d + 12 * HOUR;
			forecast.push({ day: dayKey(d), recall: reviewed.length ? reviewed.reduce((s, x) => s + recall(x.memory, at), 0) / reviewed.length : 1 });
		}
		const logs = db.logs.filter((l) => unitsOf(cid).some((u) => u.id === l.unitId));
		const calibration = (['guess', 'unsure', 'sure'] as const).map((conf) => {
			const ls = logs.filter((l) => l.confidence === conf);
			return { confidence: conf, total: ls.length, correct: ls.filter((l) => l.rating !== 'again').length };
		});
		const activity = [];
		for (let d = today - 29 * DAY; d <= today; d += DAY) {
			const n = logs.filter((l) => l.at >= d && l.at < d + DAY).length;
			activity.push({ day: dayKey(d), reviews: n, minutes: Math.round(n * 0.4) });
		}
		return {
			forecast,
			calibration,
			mistakes: [
				{
					unitId: 'u_curves',
					prompt: 'Arc length of $\\mathbf r(t)=\\langle 3t, 4t\\rangle$ for $0\\le t\\le 2$?',
					response: '5',
					correct: '10',
					confident: true,
					at: t - 7 * DAY,
					cardId: null,
					questionId: 'q3'
				},
				{
					unitId: 'u_planes',
					prompt: 'Equation of the plane through $(x_0,y_0,z_0)$ with normal $\\langle a,b,c\\rangle$?',
					response: '$ax + by + cz = 0$',
					correct: '$a(x-x_0)+b(y-y_0)+c(z-z_0)=0$',
					confident: true,
					at: t - 2 * DAY,
					cardId: 'c_planes_0',
					questionId: null
				},
				{
					unitId: 'u_cross',
					prompt: 'Volume of the parallelepiped spanned by $\\mathbf a,\\mathbf b,\\mathbf c$?',
					response: '$|\\mathbf a\\times\\mathbf b|$',
					correct: '$|\\mathbf a\\cdot(\\mathbf b\\times\\mathbf c)|$',
					confident: false,
					at: t - 3 * DAY,
					cardId: 'c_cross_1',
					questionId: null
				}
			],
			weakObjectives: [
				{ unitId: 'u_curves', objective: 'Compute arc length', score: 0.5, attempts: 2 },
				{ unitId: 'u_planes', objective: 'Compute the distance from a point to a plane', score: 0.62, attempts: 4 },
				{ unitId: 'u_multi', objective: 'Show a limit does not exist with two paths', score: 0.75, attempts: 4 }
			],
			activity
		};
	}

	/** Streams an agent reply into a chat, then stores it: the same events the server sends. */
	async function reply(chat: Chat, text: string, extra: Partial<ChatMessage> = {}) {
		chat.status = 'working';
		emit({ type: 'chatStatus', chatId: chat.id, status: 'working', error: '' });
		const mid = id('m');
		const words = text.split(/(?<=\s)/);
		for (const w of words) {
			if (chat.status !== 'working') return;
			await wait(28);
			emit({ type: 'chatDelta', chatId: chat.id, messageId: mid, delta: w });
		}
		const msg: ChatMessage = { id: mid, chatId: chat.id, author: 'agent', text, tool: null, widget: null, at: now(), entryId: `e_${mid}`, ...extra };
		db.messages.push(msg);
		emit({ type: 'chatMessage', message: msg });
		chat.status = msg.widget && !msg.widget.reply ? 'asking' : 'ready';
		chat.updatedAt = now();
		emit({ type: 'chatStatus', chatId: chat.id, status: chat.status, error: '' });
	}

	function note(chat: Chat, summary: string, name = 'tool') {
		const msg: ChatMessage = { id: id('m'), chatId: chat.id, author: 'system', text: '', tool: { name, summary, ok: true }, widget: null, at: now(), entryId: '' };
		db.messages.push(msg);
		emit({ type: 'chatMessage', message: msg });
	}

	function learner(chat: Chat, text: string) {
		const msg: ChatMessage = { id: id('m'), chatId: chat.id, author: 'learner', text, tool: null, widget: null, at: now(), entryId: '' };
		db.messages.push(msg);
		emit({ type: 'chatMessage', message: msg });
	}

	function cannedReply(chat: Chat, said: string): string {
		const unit = db.units.find((u) => chat.unitIds.includes(u.id));
		if (chat.role === 'builder') return 'Done. I re-read the sources and kept the map as it is; nothing in them contradicts the current prerequisites.';
		if (/why|how/i.test(said))
			return `Good question. Think of it this way: ${unit ? `in **${unit.title}**, ` : ''}every step is a one-variable idea applied while everything else stands still. For example $\\dfrac{\\partial}{\\partial y}\\big(x^2y\\big) = x^2$, because $x^2$ is just a coefficient when only $y$ moves.`;
		return `Here’s the core of ${unit ? `**${unit.title}**` : 'it'} in one line: $f_x(a,b) = \\lim_{h\\to0}\\frac{f(a+h,b)-f(a,b)}{h}$. Try the next widget when you’re ready, or select any sentence to branch off with a side question.`;
	}

	/** A new course's map grows unit by unit while the builder "reads". */
	async function buildMap(cid: string, chat: Chat) {
		await wait(500);
		note(chat, `Read ${db.sources.filter((s) => s.courseId === cid).length || 'no'} source files`, 'read');
		const seeds = UNITS.slice(0, 7);
		const made: string[] = [];
		for (const s of seeds) {
			await wait(650);
			const uid = id('u');
			made.push(uid);
			db.units.push({
				id: uid,
				courseId: cid,
				title: s.title,
				summary: s.summary,
				objectives: s.objectives,
				estMinutes: s.est,
				weight: s.weight,
				sourceRefs: [],
				module: s.module,
				pos: null,
				testedOut: false,
				masteredAt: null,
				startedAt: null,
				createdAt: now()
			});
			const k = made.length - 1;
			if (k > 0) db.prereqs.push({ from: made[k === 2 ? 0 : k - 1], to: uid });
			emit({ type: 'graphChanged', courseId: cid });
		}
		note(chat, `Created ${seeds.length} units with ${seeds.length - 1} prerequisites`, 'create_units');
		await reply(chat, 'The map is ready: start at the left. Each unit unlocks once its checkpoint is passed. Press **Begin** for today’s first step.');
		emit({ type: 'planChanged', courseId: cid });
	}

	function questionsFor(cid: string, cfg: QuizConfig): Question[] {
		const scope = cfg.unitIds.length ? cfg.unitIds : unitsOf(cid).map((u) => u.id);
		const withPre = cfg.includePrereqs ? [...new Set([...scope, ...scope.flatMap((u) => ancestors(prereqsOf(cid), u).slice(0, 2))])] : scope;
		const pool = db.cards.filter((c) => withPre.includes(c.unitId));
		const units = withPre.map((u) => db.units.find((x) => x.id === u)!).filter(Boolean);
		const qs: Question[] = [];
		for (let i = 0; i < cfg.count; i++) {
			const c = pool[i % Math.max(1, pool.length)];
			const u = c ? db.units.find((x) => x.id === c.unitId)! : units[i % units.length];
			if (c && cfg.kinds.includes('mcq') && i % 2 === 0) {
				const others = pool.filter((x) => x.id !== c.id && x.back).slice(i, i + 3).map((x) => x.back);
				const right = c.back || clozeAnswers(c.front)[0] || 'None of these';
				const choices = [right, ...others].slice(0, 4);
				const at = i % choices.length;
				[choices[0], choices[at]] = [choices[at], choices[0]];
				qs.push({ id: id('q'), unitId: u.id, kind: 'mcq', prompt: c.front.replace(/\{\{[^}]+\}\}/g, '\\_\\_\\_'), choices, answer: String(at), tolerance: 0, explanation: c.explanation || 'From the unit summary.', objective: u.objectives[0] ?? u.title, difficulty: 2 });
			} else {
				qs.push({
					id: id('q'),
					unitId: u.id,
					kind: 'explain',
					prompt: `In two sentences: what is the key idea of **${u.title}**, and when would you use it?`,
					choices: [],
					answer: u.summary,
					tolerance: 0,
					explanation: u.summary,
					objective: u.objectives[i % Math.max(1, u.objectives.length)] ?? u.title,
					difficulty: 2
				});
			}
		}
		return qs;
	}

	function autoGrade(q: Question, response: string): number | null {
		switch (q.kind) {
			case 'mcq':
			case 'trueFalse':
				return response.trim() === q.answer ? 1 : 0;
			case 'multiSelect': {
				const norm = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean).sort().join(',');
				return norm(response) === norm(q.answer) ? 1 : 0;
			}
			case 'numeric': {
				const a = Number(q.answer);
				const r = Number(response.replace(/,/g, ''));
				if (!Number.isFinite(r)) return 0;
				return Math.abs(r - a) <= Math.abs(a) * Math.max(q.tolerance, 1e-9) + 1e-9 ? 1 : 0;
			}
			case 'short':
			case 'cloze':
				return sameAnswer(q.answer, response) ? 1 : null;
			default:
				return null;
		}
	}

	function finalize(q: Quiz) {
		const graded = q.answers.filter((a) => a.score !== null);
		const pending = q.answers.some((a) => a.gradedBy === 'pending');
		const total = q.questions.length;
		q.score = graded.length ? graded.reduce((s, a) => s + (a.score ?? 0), 0) / total : 0;
		if (!pending && (q.status === 'grading' || q.status === 'done')) {
			q.status = 'done';
			q.passed = q.score >= q.config.passMark;
			if (q.passed && (q.config.kind === 'checkpoint' || q.config.kind === 'placement')) {
				for (const uid of q.config.unitIds) {
					const u = db.units.find((x) => x.id === uid);
					if (!u) continue;
					if (q.config.kind === 'checkpoint') u.masteredAt = now();
					else u.testedOut = true;
					db.checkpoints.push({ unitId: uid, score: q.score, passed: true, at: now() });
				}
				emit({ type: 'graphChanged', courseId: q.courseId });
				emit({ type: 'planChanged', courseId: q.courseId });
			}
		}
	}

	const chat = (cid: string) => {
		const c = db.chats.find((x) => x.id === cid);
		if (!c) throw new Error('That chat no longer exists.');
		return c;
	};
	const quiz = (qid: string) => {
		const q = db.quizzes.find((x) => x.id === qid);
		if (!q) throw new Error('That quiz no longer exists.');
		return q;
	};
	const tick = async () => wait(120);

	const api: Api = {
		async agent() {
			await tick();
			return clone(db.agent);
		},
		async courses() {
			await tick();
			return clone(db.courses);
		},
		async createCourse(b) {
			await tick();
			const c: Course = { id: id('course'), title: b.title, subject: b.subject, examAt: b.examAt, examLabel: b.examLabel || 'Final exam', settings: b.settings ?? clone(SETTINGS), createdAt: now() };
			db.courses.push(c);
			return clone(c);
		},
		async patchCourse(cid, b) {
			await tick();
			const c = course(cid);
			if (b.title != null) c.title = b.title;
			if (b.subject != null) c.subject = b.subject;
			if (b.examAt != null) c.examAt = b.examAt;
			if (b.clearExam) c.examAt = null;
			if (b.examLabel != null) c.examLabel = b.examLabel;
			if (b.settings != null) c.settings = clone(b.settings);
			emit({ type: 'courseChanged', courseId: cid });
			emit({ type: 'planChanged', courseId: cid });
			return clone(c);
		},
		async deleteCourse(cid) {
			await tick();
			db.courses = db.courses.filter((c) => c.id !== cid);
		},
		async graph(cid) {
			await tick();
			return graph(cid);
		},
		async uploadSources(cid, files) {
			await wait(400);
			const out = files.map(
				(f): Source => ({ id: id('src'), courseId: cid, name: f.file.name, kind: f.kind, path: `/demo/${f.file.name}`, bytes: f.file.size, addedAt: now() })
			);
			db.sources.push(...out);
			emit({ type: 'graphChanged', courseId: cid });
			return clone(out);
		},
		sourceUrl: (sid) => `data:text/plain;charset=utf-8,${encodeURIComponent(`Demo data: ${db.sources.find((s) => s.id === sid)?.name ?? 'source'} would open here.`)}`,
		async deleteSource(sid) {
			await tick();
			const s = db.sources.find((x) => x.id === sid);
			db.sources = db.sources.filter((x) => x.id !== sid);
			if (s) emit({ type: 'graphChanged', courseId: s.courseId });
		},
		async build(cid, instructions) {
			await tick();
			const c: Chat = {
				id: id('chat'),
				courseId: cid,
				title: 'Building the map',
				role: 'builder',
				unitIds: [],
				parentId: null,
				excerpt: '',
				branchMessageId: null,
				status: 'working',
				error: '',
				createdAt: now(),
				updatedAt: now()
			};
			db.chats.push(c);
			emit({ type: 'chatCreated', chat: clone(c) });
			if (instructions) learner(c, instructions);
			if (unitsOf(cid).length === 0) void buildMap(cid, c);
			else void reply(c, cannedReply(c, instructions));
			return clone(c);
		},
		async createUnit(cid, b) {
			await tick();
			const u: Unit = { id: id('u'), courseId: cid, ...b, pos: null, testedOut: false, masteredAt: null, startedAt: null, createdAt: now() };
			db.units.push(u);
			emit({ type: 'graphChanged', courseId: cid });
			emit({ type: 'planChanged', courseId: cid });
			return clone(u);
		},
		async patchUnit(uid, b) {
			await tick();
			const u = db.units.find((x) => x.id === uid);
			if (!u) throw new Error('That unit no longer exists.');
			for (const k of ['title', 'summary', 'objectives', 'estMinutes', 'weight', 'module', 'sourceRefs', 'pos'] as const) if (b[k] != null) Object.assign(u, { [k]: b[k] });
			if (b.clearPos) u.pos = null;
			emit({ type: 'graphChanged', courseId: u.courseId });
			return clone(u);
		},
		async deleteUnit(uid) {
			await tick();
			const u = db.units.find((x) => x.id === uid);
			db.units = db.units.filter((x) => x.id !== uid);
			db.prereqs = db.prereqs.filter((p) => p.from !== uid && p.to !== uid);
			db.cards = db.cards.filter((c) => c.unitId !== uid);
			for (const c of db.chats) c.unitIds = c.unitIds.filter((x) => x !== uid);
			if (u) {
				emit({ type: 'graphChanged', courseId: u.courseId });
				emit({ type: 'planChanged', courseId: u.courseId });
			}
		},
		async startUnit(uid) {
			await tick();
			const u = db.units.find((x) => x.id === uid);
			if (!u) throw new Error('That unit no longer exists.');
			u.startedAt ??= now();
			emit({ type: 'graphChanged', courseId: u.courseId });
			return clone(u);
		},
		async addPrereq(p) {
			await tick();
			const u = db.units.find((x) => x.id === p.to);
			if (!u) throw new Error('That unit no longer exists.');
			if (p.from === p.to || ancestors(db.prereqs, p.from).includes(p.to)) throw new Error('That would make a loop: the second unit already comes before the first.');
			if (!db.prereqs.some((x) => x.from === p.from && x.to === p.to)) db.prereqs.push(clone(p));
			emit({ type: 'graphChanged', courseId: u.courseId });
			emit({ type: 'planChanged', courseId: u.courseId });
		},
		async removePrereq(p) {
			await tick();
			db.prereqs = db.prereqs.filter((x) => !(x.from === p.from && x.to === p.to));
			const u = db.units.find((x) => x.id === p.to);
			if (u) {
				emit({ type: 'graphChanged', courseId: u.courseId });
				emit({ type: 'planChanged', courseId: u.courseId });
			}
		},
		async cards(cid, uid) {
			await tick();
			return clone(db.cards.filter((c) => (uid ? c.unitId === uid : unitsOf(cid).some((u) => u.id === c.unitId))));
		},
		async createCard(b) {
			await tick();
			const c: Card = {
				id: id('card'),
				...b,
				memory: { phase: 'new', stability: 0, difficulty: 0, due: now(), lastReview: null, reps: 0, lapses: 0 },
				suspended: false,
				leech: false,
				origin: 'user',
				createdAt: now()
			};
			db.cards.push(c);
			const u = db.units.find((x) => x.id === b.unitId);
			if (u) emit({ type: 'cardsChanged', courseId: u.courseId, unitId: u.id });
			return clone(c);
		},
		async patchCard(cid, b) {
			await tick();
			const c = db.cards.find((x) => x.id === cid);
			if (!c) throw new Error('That card no longer exists.');
			for (const k of ['front', 'back', 'explanation', 'hint', 'kind', 'suspended'] as const) if (b[k] != null) Object.assign(c, { [k]: b[k] });
			const u = db.units.find((x) => x.id === c.unitId);
			if (u) emit({ type: 'cardsChanged', courseId: u.courseId, unitId: u.id });
			return clone(c);
		},
		async deleteCard(cid) {
			await tick();
			const c = db.cards.find((x) => x.id === cid);
			db.cards = db.cards.filter((x) => x.id !== cid);
			const u = c && db.units.find((x) => x.id === c.unitId);
			if (u) emit({ type: 'cardsChanged', courseId: u.courseId, unitId: u.id });
		},
		async reviewQueue(q) {
			await wait(200);
			const t = now();
			const scope = new Set(q.unitIds.length ? q.unitIds : unitsOf(q.courseId).map((u) => u.id));
			const st = states(q.courseId);
			const pool = db.cards.filter((c) => scope.has(c.unitId) && !c.suspended);
			const due = pool.filter((c) => c.memory.phase !== 'new' && c.memory.due <= t).sort((a, b) => recall(a.memory, t) - recall(b.memory, t));
			const learning = new Set(st.filter((s) => s.status === 'learning').map((s) => s.unitId));
			const fresh = pool.filter((c) => c.memory.phase === 'new' && learning.has(c.unitId)).slice(0, 6);
			let picked: { c: Card; reason: ReviewItem['reason'] }[] = [...due.map((c) => ({ c, reason: 'due' as const })), ...fresh.map((c) => ({ c, reason: 'new' as const }))];
			if (!picked.length && q.extra)
				picked = pool
					.filter((c) => c.memory.phase !== 'new')
					.sort((a, b) => recall(a.memory, t) - recall(b.memory, t))
					.slice(0, 8)
					.map((c) => ({ c, reason: 'extra' as const }));
			const items: ReviewItem[] = picked.slice(0, 14).map(({ c, reason }) => ({
				card: clone(c),
				unitTitle: db.units.find((u) => u.id === c.unitId)?.title ?? '',
				reason,
				recall: recall(c.memory, t),
				next: nextDue(c, t)
			}));
			const minutes = Math.max(1, Math.round(items.reduce((s, i) => s + (i.card.kind === 'explain' || i.card.kind === 'problem' ? 60 : i.reason === 'new' ? 30 : 15), 0) / 60));
			return { items, minutes, moreDue: Math.max(0, due.length - items.length) };
		},
		async grade(g) {
			await tick();
			const c = db.cards.find((x) => x.id === g.cardId);
			if (!c) throw new Error('That card no longer exists.');
			const t = now();
			const nd = nextDue(c, t);
			const rating: Rating = g.rating;
			c.memory = {
				phase: rating === 'again' ? 'relearning' : 'review',
				stability: rating === 'again' ? Math.max(0.5, c.memory.stability * 0.4) : Math.max(1, (c.memory.stability || 1) * (rating === 'hard' ? 1.2 : rating === 'good' ? 2.5 : 4)),
				difficulty: Math.min(10, Math.max(1, (c.memory.difficulty || 5) + (rating === 'again' ? 1 : rating === 'easy' ? -0.5 : 0))),
				due: nd[rating],
				lastReview: t,
				reps: c.memory.reps + 1,
				lapses: c.memory.lapses + (rating === 'again' ? 1 : 0)
			};
			db.logs.push({
				id: id('log'),
				cardId: c.id,
				unitId: c.unitId,
				at: t,
				rating,
				confidence: g.confidence,
				response: g.response,
				predicted: 0.88,
				elapsedMs: g.elapsedMs,
				confidentError: g.confidence === 'sure' && rating === 'again'
			});
			const leech = c.memory.lapses >= 6 && !c.leech;
			c.leech ||= leech;
			const u = db.units.find((x) => x.id === c.unitId);
			if (u) {
				u.startedAt ??= t;
				emit({ type: 'cardsChanged', courseId: u.courseId, unitId: u.id });
			}
			return { card: clone(c), requeue: rating === 'again', becameLeech: leech };
		},
		async check(r): Promise<CheckResult> {
			await wait(900);
			const c = db.cards.find((x) => x.id === r.cardId);
			if (!c) throw new Error('That card no longer exists.');
			const words = (s: string) => new Set(s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 3));
			const want = words(c.back);
			const got = words(r.response);
			const hit = [...want].filter((w) => got.has(w)).length / Math.max(1, want.size);
			if (hit > 0.5) return { verdict: 'correct', feedback: 'That covers the key idea, in your own words.', suggested: 'good' };
			if (hit > 0.2) return { verdict: 'partial', feedback: 'Part of it is there; the worked answer adds the reason it holds.', suggested: 'hard' };
			return { verdict: 'incorrect', feedback: 'This misses the main point; compare with the answer below.', suggested: 'again' };
		},
		async quizzes(cid) {
			await tick();
			return clone(db.quizzes.filter((q) => q.courseId === cid).sort((a, b) => b.createdAt - a.createdAt));
		},
		async createQuiz(cid, cfg) {
			await tick();
			const units = cfg.unitIds.map((u) => db.units.find((x) => x.id === u)?.title).filter(Boolean);
			const label = cfg.kind === 'mock' ? 'Mock exam' : `${cfg.kind[0].toUpperCase()}${cfg.kind.slice(1)}`;
			const q: Quiz = {
				id: id('quiz'),
				courseId: cid,
				title: `${label}${units.length ? `: ${units.length > 2 ? `${units[0]} and ${units.length - 1} more` : units.join(', ')}` : ''}`,
				config: clone(cfg),
				status: 'writing',
				questions: [],
				answers: [],
				score: null,
				passed: null,
				createdAt: now(),
				startedAt: null,
				finishedAt: null,
				error: ''
			};
			db.quizzes.push(q);
			void wait(1800).then(() => {
				q.questions = questionsFor(cid, cfg);
				q.status = 'ready';
				emit({ type: 'quizChanged', courseId: cid, quizId: q.id });
			});
			return clone(q);
		},
		async quiz(qid) {
			await tick();
			return clone(quiz(qid));
		},
		async startQuiz(qid) {
			await tick();
			const q = quiz(qid);
			q.status = 'inProgress';
			q.startedAt ??= now();
			return clone(q);
		},
		async answer(qid, b) {
			await wait(150);
			const q = quiz(qid);
			const question = q.questions.find((x) => x.id === b.questionId);
			if (!question) throw new Error('That question is not in this quiz.');
			const score = autoGrade(question, b.response);
			const a: Answer = {
				questionId: b.questionId,
				response: b.response,
				confidence: b.confidence,
				score,
				feedback: '',
				gradedBy: score === null ? 'pending' : 'auto',
				elapsedMs: b.elapsedMs
			};
			q.answers = [...q.answers.filter((x) => x.questionId !== b.questionId), a];
			if (score === null)
				void wait(2200).then(() => {
					const stored = q.answers.find((x) => x.questionId === b.questionId);
					if (!stored) return;
					const long = b.response.trim().split(/\s+/).length;
					stored.score = long > 12 ? 1 : long > 5 ? 0.5 : 0;
					stored.gradedBy = 'agent';
					stored.feedback =
						stored.score === 1 ? 'Clear and complete: the reason is stated, not just the result.' : stored.score > 0 ? 'Right direction; say why it holds, not only what.' : 'Too short to show the idea; see the model answer.';
					finalize(q);
					emit({ type: 'quizChanged', courseId: q.courseId, quizId: q.id });
				});
			return clone(a);
		},
		async finishQuiz(qid) {
			await wait(200);
			const q = quiz(qid);
			q.finishedAt = now();
			q.status = 'grading';
			finalize(q);
			return clone(q);
		},
		async deleteQuiz(qid) {
			await tick();
			db.quizzes = db.quizzes.filter((q) => q.id !== qid);
		},
		async plan(cid) {
			await tick();
			return plan(cid);
		},
		async setOverrides(cid, list) {
			await tick();
			db.overrides.set(cid, new Map(list.map((o) => [o.day, o.minutes])));
			return plan(cid);
		},
		async insights(cid) {
			await wait(200);
			return insights(cid);
		},
		async chats(cid) {
			await tick();
			return clone(db.chats.filter((c) => c.courseId === cid));
		},
		async createChat(b) {
			await tick();
			const units = b.unitIds.map((u) => db.units.find((x) => x.id === u)?.title).filter(Boolean);
			const c: Chat = {
				id: id('chat'),
				courseId: b.courseId,
				title: units[0] ?? (b.role === 'guide' ? 'Ask anything' : 'New chat'),
				role: b.role,
				unitIds: b.unitIds,
				parentId: null,
				excerpt: '',
				branchMessageId: null,
				status: 'ready',
				error: '',
				createdAt: now(),
				updatedAt: now()
			};
			db.chats.push(c);
			emit({ type: 'chatCreated', chat: clone(c) });
			if (b.message) {
				learner(c, b.message);
				void reply(c, cannedReply(c, b.message));
			} else if (b.role === 'tutor') void reply(c, cannedReply(c, ''));
			return clone(c);
		},
		async patchChat(cid, b) {
			await tick();
			const c = chat(cid);
			if (b.title != null) c.title = b.title;
			if (b.unitIds != null) c.unitIds = b.unitIds;
			emit({ type: 'graphChanged', courseId: c.courseId });
			return clone(c);
		},
		async deleteChat(cid) {
			await tick();
			const c = chat(cid);
			db.chats = db.chats.filter((x) => x.id !== cid);
			emit({ type: 'graphChanged', courseId: c.courseId });
		},
		async messages(cid) {
			await tick();
			return clone(db.messages.filter((m) => m.chatId === cid));
		},
		async send(cid, b) {
			await tick();
			const c = chat(cid);
			learner(c, b.text);
			void reply(c, cannedReply(c, b.text));
		},
		async stop(cid) {
			await tick();
			const c = chat(cid);
			c.status = 'ready';
			emit({ type: 'chatStatus', chatId: cid, status: 'ready', error: '' });
		},
		async branch(cid, b) {
			await tick();
			const parent = chat(cid);
			const c: Chat = {
				id: id('chat'),
				courseId: parent.courseId,
				title: b.message ? b.message.slice(0, 40) : 'Side question',
				role: parent.role,
				unitIds: [...parent.unitIds],
				parentId: parent.id,
				excerpt: b.excerpt,
				branchMessageId: b.messageId,
				status: 'ready',
				error: '',
				createdAt: now(),
				updatedAt: now()
			};
			db.chats.push(c);
			emit({ type: 'chatCreated', chat: clone(c) });
			const text = `> ${b.excerpt.replace(/\n/g, '\n> ')}\n\n${b.message || 'Can you say more about this?'}`;
			learner(c, text);
			void reply(c, cannedReply(c, b.message || 'why'));
			return clone(c);
		},
		async replyWidget(wid, b) {
			await tick();
			const m = db.messages.find((x) => x.widget?.id === wid);
			if (!m || !m.widget) throw new Error('That question was already closed.');
			m.widget.reply = clone(b);
			emit({ type: 'chatMessage', message: clone(m) });
			const c = chat(m.chatId);
			const right = m.widget.kind === 'choice' ? b.answer === m.widget.choices[1] : null;
			void reply(
				c,
				right === null
					? 'Thanks — that’s a good start. Notice which variable you held fixed; that choice is the whole idea.'
					: right
						? 'Yes: with $x$ frozen, $\\dfrac{\\partial}{\\partial y}e^{xy} = x\\,e^{xy}$ by the ordinary chain rule.'
						: 'Not quite. Freeze $x$: then $e^{xy}$ is $e^{(\\text{const})\\cdot y}$, whose derivative in $y$ is $x\\,e^{xy}$.'
			);
		},
		subscribe(onEvent: (e: Event) => void, onState: (s: StreamState) => void) {
			listeners.add(onEvent);
			queueMicrotask(() => onState('open'));
			return () => listeners.delete(onEvent);
		}
	};
	return api;
}
