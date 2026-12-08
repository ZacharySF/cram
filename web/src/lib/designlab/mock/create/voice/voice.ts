/** q23: what the student says, and what omp lifts out of it. */

export type HeardId = 'course' | 'exam' | 'topics' | 'worry' | 'time';
export type Heard = { id: HeardId; label: string; value: string };

export const HEARD: Heard[] = [
	{ id: 'course', label: 'Course', value: 'MATH 251 · Calc III' },
	{ id: 'exam', label: 'Exam', value: 'Dec 20' },
	{ id: 'topics', label: '', value: 'Topics (4)' },
	{ id: 'worry', label: 'Worried about', value: 'Lagrange multipliers' },
	{ id: 'time', label: '', value: '45 min a day' }
];

export const TOPICS = ['Partial derivatives', 'Chain rule', 'Gradients', 'Lagrange multipliers'];

/** The spoken brain dump in pieces; `id` marks a stretch omp turned into a chip. */
export type Piece = { t: string; id?: HeardId };
export const SPOKEN: Piece[] = [
	{ t: 'so this is ' },
	{ t: 'calc three, MATH 251', id: 'course' },
	{ t: ' with Dr. Ruiz, ' },
	{ t: 'exam two is December 20th', id: 'exam' },
	{ t: ', it covers ' },
	{ t: 'partial derivatives, the chain rule, gradients and Lagrange multipliers', id: 'topics' },
	{ t: ', I’m honestly ' },
	{ t: 'lost on Lagrange', id: 'worry' },
	{ t: ' and I have ' },
	{ t: 'maybe 45 minutes a day', id: 'time' },
	{ t: '…' }
];

/** The same words as phone bubbles (q23 C), one per breath. */
export const BUBBLES: Piece[][] = [
	[{ t: 'so this is ' }, { t: 'calc three, MATH 251', id: 'course' }, { t: ' with Dr. Ruiz, ' }, { t: 'exam two is December 20th', id: 'exam' }],
	[{ t: 'it covers ' }, { t: 'partial derivatives, the chain rule, gradients and Lagrange multipliers', id: 'topics' }],
	[{ t: 'I’m honestly ' }, { t: 'lost on Lagrange', id: 'worry' }, { t: ' and I have ' }, { t: 'maybe 45 minutes a day', id: 'time' }]
];

export const ELAPSED = '0:23';
