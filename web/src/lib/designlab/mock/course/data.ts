/* Static content for the course mocks (q30–q33): MATH 251's five sources, the Chain rule unit as its drawer shows
   it, and the chain-rule card being edited. Text holds `$…$` math for `#lib/components/Markdown.svelte`. */

export type SourceKind = 'slides' | 'notes' | 'other' | 'syllabus' | 'textbook';
/** `look` is what the thumbnail draws: a slide, a photo of a page, a website, a document page. */
export type MockSource = {
	id: string;
	name: string;
	kind: SourceKind;
	kindLabel: string;
	group: 'Documents' | 'Photos' | 'Links';
	look: 'slide' | 'photo' | 'site' | 'doc';
	size: string;
	added: string;
	units: string[];
};

export const SOURCES: MockSource[] = [
	{ id: 's1', name: 'Lecture 7 slides.pdf', kind: 'slides', kindLabel: 'Slides', group: 'Documents', look: 'slide', size: '2.4 MB', added: 'Thu, Nov 12', units: ['Partial derivatives', 'Chain rule', 'Gradient & directional derivative', 'Lagrange multipliers'] },
	{ id: 's2', name: 'Notes p.12.jpg', kind: 'notes', kindLabel: 'Notes', group: 'Photos', look: 'photo', size: '1.1 MB', added: 'Sat, Nov 14', units: ['Chain rule', 'Partial derivatives'] },
	{ id: 's3', name: 'khanacademy.org — Multivariable chain rule', kind: 'other', kindLabel: 'Other', group: 'Links', look: 'site', size: '318 KB', added: 'Sun, Nov 15', units: ['Chain rule'] },
	{ id: 's4', name: 'Syllabus.docx', kind: 'syllabus', kindLabel: 'Syllabus', group: 'Documents', look: 'doc', size: '86 KB', added: 'Mon, Aug 24', units: ['Every unit'] },
	{ id: 's5', name: 'Textbook ch.14.pdf', kind: 'textbook', kindLabel: 'Textbook', group: 'Documents', look: 'doc', size: '8.7 MB', added: 'Mon, Aug 24', units: ['Partial derivatives', 'Chain rule', 'Gradient & directional derivative', 'Lagrange multipliers', 'Double integrals', 'Arc length & curvature'] }
];

/** How many units a source feeds, in words ("all 13 units" for the syllabus). */
export const feeds = (s: MockSource) => (s.units[0] === 'Every unit' ? 'all 13 units' : `${s.units.length} unit${s.units.length === 1 ? '' : 's'}`);

export type MockCard = { id: string; kind: 'basic' | 'cloze' | 'explain' | 'problem'; front: string; state: string; from: string };

/** Chain rule (u7), as UnitDrawer shows it. */
export const UNIT = {
	id: 'u7',
	title: 'Chain rule',
	module: 'Differentiation',
	minutes: '50 min',
	weight: 'central',
	status: 'Learning',
	summary: 'How a function of several variables changes when its inputs depend on another variable. Each path from $t$ to $z$ adds its own rate.',
	objectives: ['Write $\\frac{dz}{dt}$ for $z = f(x(t), y(t))$', 'Draw the tree diagram for any chain of dependencies', 'Find $\\frac{\\partial z}{\\partial s}$ when $x$ and $y$ depend on $s$ and $t$'],
	mastery: 0.45,
	recall: 0.78,
	recallWords: 'slipping a little',
	atExam: 0.52,
	atExamWords: 'fading',
	due: 6,
	needs: ['Partial derivatives'],
	unlocks: ['Lagrange multipliers'],
	refs: [
		{ source: 'Lecture 7 slides.pdf', where: 'slides 4–11' },
		{ source: 'Textbook ch.14.pdf', where: '§14.5, pp. 912–918' },
		{ source: 'Notes p.12.jpg', where: 'the whole page' },
		{ source: 'khanacademy.org — Multivariable chain rule', where: '“Two paths”' }
	],
	notes: 'Prof. said the tree diagram is on every exam. Practise the $\\partial z / \\partial s$ kind.'
};

export const UNIT_CARDS: MockCard[] = [
	{ id: 'k1', kind: 'basic', front: 'If $z = f(x, y)$ with $x = x(t)$ and $y = y(t)$, what is $\\frac{dz}{dt}$?', state: 'due now', from: 'Textbook ch.14.pdf' },
	{ id: 'k2', kind: 'cloze', front: 'For $x = g(s, t)$: $\\frac{\\partial z}{\\partial s} = \\frac{\\partial z}{\\partial x}\\frac{\\partial x}{\\partial s} +$ [...]', state: 'new', from: 'Textbook ch.14.pdf' },
	{ id: 'k3', kind: 'explain', front: 'Why does the chain rule for $f(x(t), y(t))$ have two terms?', state: 'back in 2 days', from: 'Notes p.12.jpg' },
	{ id: 'k4', kind: 'problem', front: 'Let $z = x^2 y$, $x = \\cos t$, $y = \\sin t$. Find $\\frac{dz}{dt}$ at $t = \\pi/4$.', state: 'due now', from: 'Lecture 7 slides.pdf' },
	{ id: 'k5', kind: 'basic', front: 'Draw the tree diagram for $w = f(x, y, z)$ with $x, y, z$ functions of $t$.', state: 'keeps slipping', from: 'Lecture 7 slides.pdf' },
	{ id: 'k6', kind: 'basic', front: 'If $F(x, y) = 0$ defines $y(x)$, what is $\\frac{dy}{dx}$?', state: 'back in 9 days', from: 'Textbook ch.14.pdf' }
];

/** The card being edited (q33): the chain-rule card, its source text with math. */
export const EDIT = {
	unit: 'Chain rule',
	kind: 'basic' as const,
	front: 'If $z = f(x, y)$ with $x = x(t)$ and $y = y(t)$, what is $\\dfrac{dz}{dt}$?',
	back: '$\\dfrac{dz}{dt} = \\dfrac{\\partial f}{\\partial x}\\dfrac{dx}{dt} + \\dfrac{\\partial f}{\\partial y}\\dfrac{dy}{dt}$',
	why: '$z$ depends on $t$ through both $x$ and $y$; each path adds its own rate.',
	hint: 'Draw the tree: $z$ branches to $x$ and $y$, and each of those to $t$.',
	/** omp's rewrite for “add a worked example” (q33 C). */
	after: {
		back: '$\\dfrac{dz}{dt} = \\dfrac{\\partial f}{\\partial x}\\dfrac{dx}{dt} + \\dfrac{\\partial f}{\\partial y}\\dfrac{dy}{dt}$\n\n**Example.** $z = x^2 y$, $x = t$, $y = t^2$: $\\;\\dfrac{dz}{dt} = 2xy \\cdot 1 + x^2 \\cdot 2t = 4t^3$.',
		why: '$z$ depends on $t$ through both $x$ and $y$; each path adds its own rate. In the example, the $x$ path gives $2t^3$ and the $y$ path gives $2t^3$.'
	}
};
