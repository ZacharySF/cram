// Fake but realistic content for the content section's mocks: MATH 151 "Implicit differentiation" from Stewart §3.5.

export type Form = 'detailed' | 'summary' | 'interactive';
export const FORMS: { id: Form; label: string }[] = [
	{ id: 'detailed', label: 'Detailed' },
	{ id: 'summary', label: 'Summary' },
	{ id: 'interactive', label: 'Interactive' }
];

export type Step = { math: string; why: string };
export type NoteSection = {
	id: string;
	title: string;
	page: string;
	/** Detailed prose (one or two sentences). */
	body?: string;
	/** Summary line. */
	short: string;
	formulas?: string[];
	steps?: Step[];
	traps?: { wrong: string; right: string; why: string }[];
	check: { q: string; a: string };
};

export const unit = {
	course: 'MATH 151 · Calculus 1',
	title: 'Implicit differentiation',
	meta: '3. Derivatives (§3.5) · 35 min · important on the exam',
	coverage: 'Covers 3/3 goals · Stewart §3.5, pp. 209–211'
};

export const notes: NoteSection[] = [
	{
		id: 'idea',
		title: 'The idea',
		page: 'p. 209',
		body: 'When y is tangled up with x and you cannot solve for it, differentiate both sides with respect to x and treat y as a function of x. Every y-term then picks up a factor y′ from the chain rule.',
		short: 'Differentiate both sides; every y-term picks up y′.',
		formulas: ['d/dx [yⁿ] = n·yⁿ⁻¹·y′', 'd/dx [x·y] = y + x·y′'],
		check: { q: 'd/dx (sin y) = ?', a: 'cos y · y′' }
	},
	{
		id: 'method',
		title: 'The method',
		page: 'pp. 209–210',
		short: 'Differentiate → collect y′ → factor → divide.',
		steps: [
			{ math: 'Differentiate both sides with respect to x', why: 'Chain rule on y-terms, product rule on xy.' },
			{ math: 'Move every y′ term to the left', why: 'Everything else goes right.' },
			{ math: 'Factor out y′', why: 'One y′ left to solve for.' },
			{ math: 'Divide', why: 'y′ is usually in terms of x and y.' }
		],
		check: { q: 'After differentiating, what do you collect first?', a: 'Every term with y′, on one side.' }
	},
	{
		id: 'example',
		title: 'Example: x³ + y³ = 6xy',
		page: 'Example 2, p. 210',
		short: 'y′ = (2y − x²)/(y² − 2x); at (3, 3) the slope is −1.',
		steps: [
			{ math: '3x² + 3y²·y′ = 6y + 6x·y′', why: 'Chain rule on y³, product rule on 6xy.' },
			{ math: '3y²·y′ − 6x·y′ = 6y − 3x²', why: 'y′ terms left.' },
			{ math: 'y′(y² − 2x) = 2y − x²', why: 'Factor, divide by 3.' },
			{ math: 'y′ = (2y − x²)/(y² − 2x)', why: 'At (3, 3): (6 − 9)/(9 − 6) = −1.' }
		],
		check: { q: 'Slope of x³ + y³ = 6xy at (3, 3)?', a: '−1' }
	},
	{
		id: 'tangent',
		title: 'Tangent line at a point',
		page: 'Example 1, p. 209',
		body: 'Find y′, put the point in, then use point-slope form. For the circle x² + y² = 25 at (3, 4):',
		short: 'Find y′, plug the point in last, use point-slope.',
		steps: [
			{ math: '2x + 2y·y′ = 0', why: 'Differentiate both sides.' },
			{ math: 'y′ = −x/y', why: 'Solve for y′.' },
			{ math: 'y′ = −3/4 at (3, 4)', why: 'Plug the point in now.' },
			{ math: 'y − 4 = −¾(x − 3)', why: 'Point-slope form.' }
		],
		check: { q: 'Slope of x² + y² = 25 at (−3, 4)?', a: '3/4' }
	},
	{
		id: 'traps',
		title: 'Common mistakes',
		page: 'p. 211',
		short: 'Never drop y′; product rule on xy; plug in last.',
		traps: [
			{ wrong: 'd/dx (y²) = 2y', right: '2y·y′', why: 'The chain rule’s y′.' },
			{ wrong: 'd/dx (6xy) = 6y′', right: '6y + 6x·y′', why: 'xy needs the product rule.' },
			{ wrong: 'Put (3, 4) in, then differentiate', right: 'Differentiate, then put it in', why: 'A number’s derivative is 0.' }
		],
		check: { q: 'd/dx (x·y²) = ?', a: 'y² + 2xy·y′' }
	}
];

export const cards = [
	{ q: 'How do you find dy/dx implicitly?', s: 'due now' },
	{ q: 'Tangent line to x² + y² = 25 at (3, 4).', s: 'due now' },
	{ q: 'Find y′ for x³ + y³ = 6xy.', s: 'due now' },
	{ q: 'Find y″ for x² + y² = 25.', s: 'paused' },
	{ q: 'For 9x² − y² = 1, find y′ implicitly, then check explicitly.', s: 'new' },
	{ q: 'Find dy/dx for x² − 4xy + y² = 4.', s: 'new' }
];

export const levels = [
	{ n: 1, name: 'Know it' },
	{ n: 2, name: 'Do it' },
	{ n: 3, name: 'Twist it' },
	{ n: 4, name: 'Combine it' },
	{ n: 5, name: 'Exam it' }
];

export type Q = { q: string; choices: string[]; right: number; twin?: Q };

/** A Level 2 quiz; each question carries the fresh twin that fixes a miss. */
export const quiz: Q[] = [
	{
		q: 'Find y′ for x² + xy + y² = 7.',
		choices: ['−2x/(2y)', '−(2x + y)/(x + 2y)', '(2x + y)/(x + 2y)'],
		right: 1,
		twin: { q: 'Find y′ for x² + 2xy + 3y² = 9.', choices: ['−(x + y)/(x + 3y)', '−x/(3y)', '(x + y)/(x + 3y)'], right: 0 }
	},
	{
		q: 'd/dx (x·y) = ?',
		choices: ['y′', 'x·y′', 'y + x·y′'],
		right: 2,
		twin: { q: 'd/dx (x·y²) = ?', choices: ['2y·y′', 'y² + 2xy·y′', 'y² + 2xy'], right: 1 }
	},
	{
		q: 'Slope of x² + y² = 25 at (3, 4)?',
		choices: ['−3/4', '3/4', '−4/3'],
		right: 0,
		twin: { q: 'Slope of x² + y² = 169 at (5, 12)?', choices: ['12/5', '−5/12', '5/12'], right: 1 }
	}
];

/** The first question of Level 3 (Twist it). */
export const nextLevelQ: Q = {
	q: 'x² + kxy + y² = 9 passes through (1, 2). What is its slope there?',
	choices: ['1', '−1', '0'],
	right: 1
};

export const likeThis = {
	base: 'Find y′ for x² + xy + y² = 7.',
	same: ['Find y′ for x² + 2xy + 3y² = 9.', 'Find y′ for 2x² − xy + y² = 8.', 'Find y′ for x³ + xy = y² + 3.'],
	harder: [
		'x² + kxy + y² = 9 passes through (1, 2). Find its slope there.',
		'Where does x² + xy + y² = 3 have a horizontal tangent?',
		'x² + y² = 25 and dx/dt = 2 at (3, 4). Find dy/dt.'
	]
};

/** Where the notes-then-quiz path is. */
export type Stage = 'notes' | 'quiz' | 'result' | 'fix' | 'up';
