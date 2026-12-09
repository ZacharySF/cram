/* Extra data for the studying-together mocks (q38, q39), on top of people.ts. */
import { FRIENDS, ME, REQUESTS, type Person } from '../people/people.ts';
import { MARCUS } from '../people/accounts/accounts.ts';

const [PRIYA, , , JORDAN] = FRIENDS;
const [SAM] = REQUESTS;

export { MARCUS, ME };

/** The unit Marcus is on in MATH 251 right now (UNITS id), and for how long. */
export const MARCUS_ON = { unit: 'u7', for: '12 min' };

/** The shared study room: 25 minutes, both of you working through today's 38 due cards. */
export const ROOM = {
	left: '18:42',
	elapsed: 6.3 / 25,
	total: 38,
	done: { me: 14, marcus: 21 },
	chat: [
		{ who: MARCUS, text: 'the second term always gets me' },
		{ who: ME, text: 'same, it’s ∂f/∂y · dy/dt' },
		{ who: MARCUS, text: 'ok 5 more then break?' }
	]
};

/** A quiz duel on Chain rule: the same five questions, a mark per player. */
export const DUEL = {
	unit: 'Chain rule',
	questions: [
		{ text: 'dz/dt when z = f(x(t), y(t))', me: true, marcus: true },
		{ text: 'The chain rule with three middle variables', me: true, marcus: false },
		{ text: '∂z/∂s when x = s·t and y = s + t', me: true, marcus: true },
		{ text: 'Reading a tree diagram for w(x, y, z)', me: false, marcus: true },
		{ text: 'dy/dx from F(x, y) = 0', me: true, marcus: false }
	]
};

/** A public course someone at your school made. `like` is how close it is to one of yours. */
export type Made = { id: string; code: string; title: string; maker: Person; units: number; takers: number; like?: { to: string; overlap: number } };

export const SCHOOL = 'Texas A&M Galveston';
export const CLASSES = ['MATH 251', 'ECEN 214', 'CHEM 107', 'PHYS 208', 'OCEN 205'];

export const LIBRARY: Made[] = [
	{ id: 'm-marcus', code: 'MATH 251', title: 'Calc III with Dr. Ruiz', maker: MARCUS, units: 14, takers: 34, like: { to: 'MATH 251', overlap: 0.82 } },
	{ id: 'm-sam', code: 'MATH 251', title: 'Exam 2 crash course', maker: SAM, units: 8, takers: 19, like: { to: 'MATH 251', overlap: 0.74 } },
	{ id: 'm-priya', code: 'MATH 251', title: 'Vectors to double integrals', maker: PRIYA, units: 13, takers: 11, like: { to: 'MATH 251', overlap: 0.66 } },
	{ id: 'm-jordan', code: 'MATH 251', title: 'Multivariable, slowly', maker: JORDAN, units: 12, takers: 7, like: { to: 'MATH 251', overlap: 0.58 } },
	{ id: 'e-priya', code: 'ECEN 214', title: 'Circuits from Dr. Patel’s slides', maker: PRIYA, units: 9, takers: 23, like: { to: 'ECEN 214', overlap: 0.77 } },
	{ id: 'c-jordan', code: 'CHEM 107', title: 'General Chemistry, lab by lab', maker: JORDAN, units: 10, takers: 15, like: { to: 'CHEM 107', overlap: 0.69 } },
	{ id: 'p-marcus', code: 'PHYS 208', title: 'Electricity & Magnetism', maker: MARCUS, units: 12, takers: 28, like: { to: 'ECEN 214', overlap: 0.41 } },
	{ id: 'o-sam', code: 'OCEN 205', title: 'Statics for ocean engineers', maker: SAM, units: 10, takers: 16 }
];
