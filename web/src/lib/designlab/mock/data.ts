/* Static content every mock draws, so options differ only in look. Mirrors the fixture's MATH 251. */

export type MockCourse = {
	id: string;
	code: string;
	title: string;
	exam: string;
	daysLeft: number | null;
	due: number;
	todayMin: number;
	recall: number;
	units: number;
	mastered: number;
	tile: number;
};

export const COURSES: MockCourse[] = [
	{ id: 'm251', code: 'MATH 251', title: 'Engineering Mathematics III', exam: 'Exam 2 · Dec 20', daysLeft: 12, due: 38, todayMin: 45, recall: 0.71, units: 13, mastered: 5, tile: 2 },
	{ id: 'e214', code: 'ECEN 214', title: 'Electrical Circuit Theory', exam: 'Final · Jan 2', daysLeft: 25, due: 12, todayMin: 20, recall: 0.84, units: 9, mastered: 6, tile: 3 },
	{ id: 'c107', code: 'CHEM 107', title: 'General Chemistry', exam: 'No exam set', daysLeft: null, due: 5, todayMin: 10, recall: 0.62, units: 11, mastered: 3, tile: 5 }
];

export const COURSE = COURSES[0];

export const SECTIONS_NAV = [
	{ id: 'map', label: 'Map', count: 13 },
	{ id: 'plan', label: 'Plan', count: 12 },
	{ id: 'review', label: 'Review', count: 38 },
	{ id: 'quizzes', label: 'Quizzes', count: 3 },
	{ id: 'insights', label: 'Insights', count: null },
	{ id: 'sources', label: 'Sources', count: 7 },
	{ id: 'settings', label: 'Settings', count: null }
] as const;

export type UnitStatus = 'mastered' | 'learning' | 'due' | 'new' | 'locked';

export const UNITS: { id: string; title: string; module: string; status: UnitStatus; col: number; row: number }[] = [
	{ id: 'u1', title: 'Vectors & the dot product', module: 'Geometry of space', status: 'mastered', col: 0, row: 0 },
	{ id: 'u2', title: 'Cross product', module: 'Geometry of space', status: 'mastered', col: 0, row: 1 },
	{ id: 'u3', title: 'Lines & planes', module: 'Geometry of space', status: 'mastered', col: 1, row: 0 },
	{ id: 'u4', title: 'Vector functions', module: 'Curves', status: 'learning', col: 1, row: 1 },
	{ id: 'u5', title: 'Arc length & curvature', module: 'Curves', status: 'due', col: 2, row: 1 },
	{ id: 'u6', title: 'Partial derivatives', module: 'Differentiation', status: 'due', col: 2, row: 0 },
	{ id: 'u7', title: 'Chain rule', module: 'Differentiation', status: 'learning', col: 3, row: 0 },
	{ id: 'u8', title: 'Gradient & directional derivative', module: 'Differentiation', status: 'new', col: 3, row: 1 },
	{ id: 'u9', title: 'Lagrange multipliers', module: 'Optimisation', status: 'locked', col: 4, row: 0 },
	{ id: 'u10', title: 'Double integrals', module: 'Integration', status: 'locked', col: 4, row: 1 }
];

export const EDGES: [string, string][] = [
	['u1', 'u3'], ['u2', 'u3'], ['u1', 'u4'], ['u4', 'u5'], ['u3', 'u6'], ['u6', 'u7'], ['u6', 'u8'], ['u7', 'u9'], ['u8', 'u9'], ['u6', 'u10']
];

export const CHAT = [
	{ who: 'you', text: 'Why does the chain rule for f(x(t), y(t)) have two terms?' },
	{ who: 'tutor', text: 'Because f changes through both x and y. Each path contributes its rate: ∂f/∂x · dx/dt plus ∂f/∂y · dy/dt. Want a quick check question on it?' },
	{ who: 'you', text: 'Yes, one check.' }
];

export const CHATS = [
	{ id: 'c1', title: 'Chain rule, two paths', unit: 'Chain rule', active: true },
	{ id: 'c2', title: 'Curvature formula', unit: 'Arc length & curvature', active: false },
	{ id: 'c3', title: 'Plan for Exam 2', unit: null, active: false }
];

export const CARD = {
	unit: 'Chain rule',
	front: 'If z = f(x, y) with x = x(t) and y = y(t), what is dz/dt?',
	back: 'dz/dt = ∂f/∂x · dx/dt + ∂f/∂y · dy/dt',
	why: 'z depends on t through both x and y; each path adds its own rate.',
	done: 14,
	total: 38
};

/* What the palette lists for PALETTE_QUERY: every row contains it, as a substring match would. */
export const PALETTE_ITEMS = [
	{ kind: 'unit', label: 'Chain rule', hint: 'Learning' },
	{ kind: 'command', label: 'Learn Chain rule with the tutor', hint: '' },
	{ kind: 'command', label: 'Review Chain rule', hint: '6 due' },
	{ kind: 'command', label: 'New quiz on Chain rule', hint: 'practice' },
	{ kind: 'course', label: 'Switch to ECEN 214', hint: 'Circuits' }
] as const;

export const PALETTE_QUERY = 'ch';
