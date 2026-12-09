/* q21's probe content: what each option asks about UNITS and how far each one has got, so the four
   letters show the same moment of the same probe. Math is KaTeX ($…$) for Markdown. */

import { UNITS } from '../../data.ts';

/** What the probe has learned about a unit; absent = not asked yet. */
export type Mark = 'mastered' | 'shaky' | 'new' | 'asking';

export const MARK_WORD: Record<Mark | 'idle', string> = {
	mastered: 'You know this',
	shaky: 'Shaky',
	new: 'New to you',
	asking: 'Checking…',
	idle: 'Not asked yet'
};

export const unit = (id: string) => UNITS.find((u) => u.id === id)!;

export type ProbeQ = { unit: string; prompt: string; choices: string[]; picked?: number };

/** B and C ask these, in this order; the course has 10 units, six questions place them all. */
export const QUESTIONS: ProbeQ[] = [
	{ unit: 'u1', prompt: 'What is $(1, 2, 0) \\cdot (3, -1, 4)$?', choices: ['$1$', '$5$', '$(3, -2, 0)$', '$7$'], picked: 0 },
	{ unit: 'u3', prompt: 'Which vector is normal to the plane $2x - y + 3z = 6$?', choices: ['$(2, -1, 3)$', '$(-1, 2, 3)$', '$(6, 6, 6)$', '$(2, 1, 3)$'], picked: 0 },
	{ unit: 'u6', prompt: 'For $f(x, y) = x^2 y$, what is $f_x$?', choices: ['$2xy$', '$x^2$', '$2x + y$', '$2x$'], picked: 0 },
	{
		unit: 'u7',
		prompt: 'If $z = f(x, y)$, $x = x(t)$, $y = y(t)$, what is $\\dfrac{dz}{dt}$?',
		choices: [
			'$\\dfrac{\\partial f}{\\partial x}\\dfrac{dx}{dt} + \\dfrac{\\partial f}{\\partial y}\\dfrac{dy}{dt}$',
			'$\\dfrac{\\partial f}{\\partial x} + \\dfrac{\\partial f}{\\partial y}$',
			'$\\dfrac{\\partial f}{\\partial x}\\dfrac{\\partial f}{\\partial y}\\dfrac{dx}{dt}$',
			'$\\dfrac{dx}{dt}\\dfrac{dy}{dt}$'
		]
	},
	{ unit: 'u8', prompt: 'In which direction does $f$ increase fastest at a point?', choices: ['Along $\\nabla f$', 'Along $-\\nabla f$', 'Along the level curve', 'Along the $x$-axis'] },
	{ unit: 'u10', prompt: 'What does $\\iint_R 1 \\, dA$ measure?', choices: ['The area of $R$', 'The volume over $R$', 'The perimeter of $R$', 'Zero'] }
];

/** B, after three answers: what the map has lit, with the fourth question open. */
export const B_MARKS: Record<string, Mark> = { u1: 'mastered', u2: 'mastered', u3: 'mastered', u6: 'shaky', u7: 'asking' };

/** C, two questions in, the third open. */
export const C_MARKS: Record<string, Mark> = { u1: 'mastered', u2: 'mastered', u3: 'mastered', u7: 'asking' };

/** A's quick sort, one unit per card in map order: three sorted, the fourth up. */
export const SORT_WORDS = ['I know this', 'Sort of', 'New to me'] as const;
export const A_MARKS: Record<string, Mark> = { u1: 'mastered', u2: 'mastered', u3: 'shaky', u4: 'asking' };
export const A_CARD = {
	unit: 'u4',
	at: 4,
	gist: 'Curves in space written as $\\mathbf r(t) = \\langle x(t), y(t), z(t) \\rangle$: their derivatives, tangents and velocity.',
	example: 'Like the velocity of $\\mathbf r(t) = \\langle \\cos t, \\sin t, t \\rangle$.'
};

/** D: two units tapped and confirmed, a third tapped with its check open. */
export const D_MARKS: Record<string, Mark> = { u1: 'mastered', u2: 'mastered', u3: 'asking' };
export const D_CHECK: ProbeQ = {
	unit: 'u3',
	prompt: 'Which vector is normal to the plane $2x - y + 3z = 6$?',
	choices: ['$(2, -1, 3)$', '$(-1, 2, 3)$', '$(2, 1, 3)$']
};
