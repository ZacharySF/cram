// The fake chat every preview in this section draws: MATH 151 (Calculus 1) three weeks before the final, and a C++
// aside. Design-lab content only.
import katex from 'katex';

const tex = (s: string, display = true) => katex.renderToString(s, { displayMode: display, throwOnError: false });

export const COURSE = 'MATH 151';
export const UNIT = 'Derivatives';

export type Step = { what: string; chip: string; at: string };

/** what the guide did before answering */
export const STEPS: Step[] = [
	{ what: 'Read Stewart.pdf:1-400', chip: 'Stewart.pdf 1–400', at: '11:02' },
	{ what: 'Checked your progress', chip: 'Your progress', at: '11:02' },
	{ what: 'Read Unit 3 notes', chip: 'Unit 3 notes', at: '11:03' },
	{ what: 'Looked at your last quiz', chip: 'Last quiz', at: '11:03' }
];

/** what it is doing right now, while it works */
export const NOW = ['Checking your quizzes', 'Reading Quiz 4', 'Writing'];

export const PLAN = {
	head: ['Dates', 'Focus', 'Why'],
	rows: [
		['Dec 16–22', 'Limits, continuity, IVT', 'Most recent mistakes'],
		['Dec 23–29', 'Derivative rules, chain rule', 'Big exam weight'],
		['Dec 30–Jan 5', 'Implicit diff., extrema', 'Needs the rules first'],
		['Jan 6–11', 'Integrals, FTC, u-sub', 'New to you']
	]
};

export const CHAIN_RULE = tex(String.raw`\frac{d}{dx}\,f\big(g(x)\big) = f'\big(g(x)\big)\cdot g'(x)`);
export const SIN_X2 = tex(String.raw`\frac{d}{dx}\sin(x^2) = 2x\cos(x^2)`);
export const SIN_X2_INLINE = tex(String.raw`\sin(x^2)`, false);

/** `twice` in C++, by hand into spans: k keyword, t type, f function, n number, c comment */
export const CODE: [string, string][][] = [
	[['t', 'void'], ['', ' '], ['f', 'twice'], ['', '('], ['t', 'int'], ['', '& n) { n *= '], ['n', '2'], ['', '; }']],
	[],
	[['t', 'int'], ['', ' x = '], ['n', '4'], ['', ';']],
	[['f', 'twice'], ['', '(x);   '], ['c', '// x is now 8']]
];

export const QUESTION = {
	prompt: 'What is the derivative of sin(x²)?',
	choices: ['2x · cos(x²)', 'cos(x²)', '2x · sin(x²)', 'cos(2x)']
};

export const LESSON = {
	title: 'The chain rule',
	body: 'When a function sits inside another, differentiate the outside, keep the inside, then multiply by the inside’s derivative.',
	step: 3,
	of: 6
};

export const QUIZ = { title: 'Diagnostic: limits', count: 20, minutes: 15, topics: 'Limits, one-sided limits, limits at infinity +8 more' };
